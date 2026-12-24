
from uuid import UUID
import logging
import os
from fastapi.middleware.cors import CORSMiddleware
from fastapi import (
    Depends,
    FastAPI,
    UploadFile,
    File,
    HTTPException,
    Query,
)
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field

from app.dependencies import get_db, get_current_user
from app.models import User
from app.routers.auth_router import router as auth_router

from app.services.insights_service import generate_dataset_insights
from app.services.data_profiler import profile_dataset
from app.services.data_ingestion import load_csv

from app.services.dataset_service import (
    store_dataset,
    fetch_dataset,
    fetch_datasets,
    preview_dataset,
    remove_dataset,
    analyze_dataset_quality,
    run_dataset_eda,
)

from app.services.schema_context import build_schema_context

from app.services.gemini_service import GeminiServiceError

from app.services.groq_service import (
    generate_sql,
    correct_sql,
    interpret_results,
    generate_dataset_suggestions,
    GroqServiceError,
)
from app.services.sql_validator import (
    validate_sql,
    SQLCorrectionError,
)

from app.services.query_executor import execute_read_only_query

from app.services.investigation_planner import (
    create_investigation_plan,
)

from app.services.investigation_executor import (
    execute_investigation,
)

from app.services.quality_recommendation_service import (
    generate_dataset_quality_recommendations,
)

from app.services.evidence_collector import collect_evidence

from app.services.investigation_report import (
    generate_investigation_report,
)


logger = logging.getLogger(__name__)

MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB

# Temporary in-memory cache for AI-generated suggestions.
suggestions_cache: dict[tuple[str, str], dict] = {}
app = FastAPI(
    title="DataPilot",
    description="Autonomous AI Data Analyst",
    version="1.0.0",
)
frontend_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

production_origins = os.getenv("FRONTEND_URL", "")

frontend_origins.extend(
    origin.strip().rstrip("/")
    for origin in production_origins.split(",")
    if origin.strip()
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=frontend_origins,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Authentication routes: register, login, and current user.
app.include_router(auth_router)


class AskRequest(BaseModel):
    question: str = Field(min_length=3, max_length=2000)


@app.get("/")
def home():
    return {"message": "Welcome to DataPilot!"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


# --------------------------------------------------
# DATASET UPLOAD
# --------------------------------------------------

@app.post("/upload")
async def upload_dataset(
    file: UploadFile = File(...),
    has_header: bool = True,
    current_user: User = Depends(get_current_user),
):
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Only CSV files are supported",
        )

    try:
        contents = await file.read(MAX_FILE_SIZE + 1)

        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File size exceeds the 50 MB limit",
            )

        df = load_csv(
            contents=contents,
            has_header=has_header,
        )

        profile = profile_dataset(df)

        dataset_info = store_dataset(
            filename=file.filename,
            df=df,
            profile=profile,
            user_id=current_user.user_id,
        )

        return {
            **dataset_info,
            "filename": file.filename,
            "profile": profile,
        }

    except HTTPException:
        raise

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )

    except Exception:
        logger.exception("Dataset upload failed")

        raise HTTPException(
            status_code=500,
            detail="An internal error occurred while processing the dataset",
        )


# --------------------------------------------------
# LIST DATASETS
# --------------------------------------------------

@app.get("/datasets")
def get_datasets(
    limit: int = Query(default=10, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    datasets = fetch_datasets(
        db=db,
        user_id=current_user.user_id,
        limit=limit,
        offset=offset,
    )

    return {
        "limit": limit,
        "offset": offset,
        "datasets": [
            {
                "dataset_id": str(dataset.dataset_id),
                "filename": dataset.filename,
                "row_count": dataset.row_count,
                "column_count": dataset.column_count,
                "created_at": dataset.created_at,
            }
            for dataset in datasets
        ],
    }


# --------------------------------------------------
# RETRIEVE DATASET
# --------------------------------------------------

@app.get("/datasets/{dataset_id}")
def retrieve_dataset(
    dataset_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    dataset = fetch_dataset(
        db=db,
        dataset_id=dataset_id,
        user_id=current_user.user_id,
    )

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found",
        )

    return {
        "dataset_id": str(dataset.dataset_id),
        "filename": dataset.filename,
        "table_name": dataset.table_name,
        "row_count": dataset.row_count,
        "column_count": dataset.column_count,
        "profile": dataset.profile,
        "created_at": dataset.created_at,
    }


# --------------------------------------------------
# DATASET PREVIEW
# --------------------------------------------------
# --------------------------------------------------
# AI-GENERATED DATASET SUGGESTIONS
# --------------------------------------------------

@app.post("/datasets/{dataset_id}/suggestions")
def get_dataset_suggestions(
    dataset_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Retrieve only the authenticated user's dataset.
    dataset = fetch_dataset(
        db=db,
        dataset_id=dataset_id,
        user_id=current_user.user_id,
    )

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found",
        )

    # 2. Check the cache.
    cache_key = (
        str(current_user.user_id),
        str(dataset_id),
    )

    if cache_key in suggestions_cache:
        return suggestions_cache[cache_key]

    # 3. Build context from the dataset schema.
    try:
        schema_context = build_schema_context(dataset)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )

    # 4. Generate dataset-specific suggestions.
    try:
        result = generate_dataset_suggestions(
            schema_context=schema_context,
        )

        response = {
            "dataset_id": str(dataset.dataset_id),
            **result.model_dump(),
        }

        # 5. Cache successful responses.
        suggestions_cache[cache_key] = response

        return response

    except GroqServiceError as exc:
        logger.warning(
            "Dataset suggestions failed: HTTP %s - %s",
            exc.status_code,
            exc.message,
        )

        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message,
        )

    except Exception:
        logger.exception(
            "Dataset suggestion generation failed"
        )

        raise HTTPException(
            status_code=500,
            detail="Failed to generate dataset suggestions",
        )
@app.get("/datasets/{dataset_id}/preview")
def get_dataset_preview(
    dataset_id: UUID,
    limit: int = 10,
    offset: int = 0,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=400,
            detail="Limit must be between 1 and 100",
        )

    if offset < 0:
        raise HTTPException(
            status_code=400,
            detail="Offset cannot be negative",
        )

    result = preview_dataset(
        db=db,
        dataset_id=dataset_id,
        user_id=current_user.user_id,
        limit=limit,
        offset=offset,
    )

    if result is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found",
        )

    return result


# --------------------------------------------------
# DATA QUALITY ANALYSIS
# --------------------------------------------------

@app.get("/datasets/{dataset_id}/quality")
def get_dataset_quality(
    dataset_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        result = analyze_dataset_quality(
            db=db,
            dataset_id=dataset_id,
            user_id=current_user.user_id,
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found",
            )

        return {
            "dataset_id": str(dataset_id),
            "quality_report": result,
        }

    except HTTPException:
        raise

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )

    except Exception:
        logger.exception("Dataset quality analysis failed")

        raise HTTPException(
            status_code=500,
            detail="An internal error occurred during quality analysis",
        )


# --------------------------------------------------
# AI QUALITY RECOMMENDATIONS
# --------------------------------------------------

@app.post("/datasets/{dataset_id}/quality/recommendations")
def get_quality_recommendations(
    dataset_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        result = generate_dataset_quality_recommendations(
            db=db,
            dataset_id=dataset_id,
            user_id=current_user.user_id,
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found",
            )

        return {
            "dataset_id": str(dataset_id),
            "ai_quality_recommendations": result.model_dump(),
        }

    except HTTPException:
        raise

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )

    except GroqServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message,
        )

    except Exception:
        logger.exception(
            "AI quality recommendation generation failed"
        )

        raise HTTPException(
            status_code=500,
            detail="An internal error occurred while generating quality recommendations",
        )


# --------------------------------------------------
# DELETE DATASET
# --------------------------------------------------

@app.delete("/datasets/{dataset_id}")
def delete_dataset_endpoint(
    dataset_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    deleted = remove_dataset(
        db=db,
        dataset_id=dataset_id,
        user_id=current_user.user_id,
    )

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found",
        )
        suggestions_cache.pop(
        (
            str(current_user.user_id),
            str(dataset_id),
        ),
        None,
    )
    return {
        "message": "Dataset deleted successfully",
        "dataset_id": str(dataset_id),
    }


# --------------------------------------------------
# AI DATA ANALYST
# --------------------------------------------------
def validate_visualization(
    visualization,
    results: dict,
) -> dict | None:
    if visualization is None:
        return None

    columns = results.get("columns", [])
    rows = results.get("rows", [])

    if not rows:
        return None

    chart = visualization.model_dump()

    chart_type = chart["type"]
    x_column = chart["x_column"]
    y_column = chart.get("y_column")
    group_by = chart.get("group_by")

    # Validate X-axis.
    if x_column not in columns:
        return None

    def is_numeric_column(column: str) -> bool:
        values = [
            row.get(column)
            for row in rows
            if row.get(column) is not None
        ]

        return bool(values) and all(
            isinstance(value, (int, float))
            and not isinstance(value, bool)
            for value in values
        )

    # Histogram uses only one numeric column.
    if chart_type == "histogram":
        if not is_numeric_column(x_column):
            return None

        chart["y_column"] = None
        chart["group_by"] = None

        return chart

    # Validate Y-axis.
    if not y_column or y_column not in columns:
        return None

    if x_column == y_column:
        return None

    if not is_numeric_column(y_column):
        return None

    # Scatter charts require two numeric axes.
    if chart_type == "scatter":
        if not is_numeric_column(x_column):
            return None

    # Validate grouping column.
    if group_by is not None:
        if group_by not in columns:
            return None

        if group_by in (x_column, y_column):
            return None

        if chart_type not in ("bar", "line"):
            return None

    chart["group_by"] = group_by

    return chart
@app.post("/datasets/{dataset_id}/ask")
def ask_dataset(
    dataset_id: UUID,
    request: AskRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Retrieve only the authenticated user's dataset.
    dataset = fetch_dataset(
        db=db,
        dataset_id=dataset_id,
        user_id=current_user.user_id,
    )

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found",
        )

    # 2. Build context from the actual database schema.
    try:
        schema_context = build_schema_context(dataset)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )

    # 3. Generate SQL using Groq.
    try:
        generated = generate_sql(
            question=request.question,
            schema_context=schema_context,
        )

    except GroqServiceError as exc:
        logger.warning(
            "Gemini request failed: HTTP %s - %s",
            exc.status_code,
            exc.message,
        )

        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message,
        )

    except Exception:
        logger.exception(
            "Unexpected Gemini SQL generation failure"
        )

        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred during AI SQL generation",
        )

    # 4. Return if the question is unanswerable.
    if not generated.answerable:
        return {
            "dataset_id": str(dataset.dataset_id),
            "question": request.question,
            "answerable": False,
            "reason": generated.reason,
            "generated_sql": None,
            "sql_explanation": None,
            "results": None,
        }

    # 5. Prepare validation context.
    allowed_columns = {
        column["name"]
        for column in schema_context["columns"]
    }

    # 6. Validate generated SQL.
    try:
        safe_sql = validate_sql(
            sql=generated.sql,
            expected_table=dataset.table_name,
            allowed_columns=allowed_columns,
        )

    except SQLCorrectionError as validation_exc:
        logger.warning(
            "Generated SQL needs correction: %s",
            validation_exc,
        )

        # 7. Allow exactly one correction attempt.
        try:
            corrected = correct_sql(
                question=request.question,
                schema_context=schema_context,
                previous_sql=generated.sql,
                validation_error=str(validation_exc),
            )

        except GroqServiceError as exc:
            logger.warning(
                "Gemini SQL correction failed: HTTP %s - %s",
                exc.status_code,
                exc.message,
            )

            raise HTTPException(
                status_code=exc.status_code,
                detail=exc.message,
            )

        except Exception:
            logger.exception("Unexpected SQL correction failure")

            raise HTTPException(
                status_code=500,
                detail="An unexpected error occurred during SQL correction",
            )

        # 8. Check corrected answerability.
        if not corrected.answerable:
            return {
                "dataset_id": str(dataset.dataset_id),
                "question": request.question,
                "answerable": False,
                "reason": corrected.reason,
                "generated_sql": None,
                "sql_explanation": None,
                "results": None,
            }

        # 9. Validate corrected SQL.
        try:
            safe_sql = validate_sql(
                sql=corrected.sql,
                expected_table=dataset.table_name,
                allowed_columns=allowed_columns,
            )

            generated = corrected

        except ValueError:
            logger.warning(
                "Corrected SQL failed validation"
            )

            raise HTTPException(
                status_code=422,
                detail="The corrected SQL failed validation",
            )

    except ValueError as exc:
        raise HTTPException(
            status_code=422,
            detail=f"Generated SQL failed validation: {exc}",
        )

    # 10. Execute validated SQL.
    try:
        results = execute_read_only_query(safe_sql)

    except Exception:
        logger.exception("Dataset query execution failed")

        raise HTTPException(
            status_code=422,
            detail="The generated SQL could not be executed",
        )

    # 11. Interpret results using Groq.
       # 11. Interpret results using Groq.
    interpretation = None
    interpretation_error = None

    try:
        interpretation = interpret_results(
            question=request.question,
            sql_explanation=generated.explanation,
            results=results,
        )

    except GroqServiceError as exc:
        logger.warning(
            "Groq result interpretation failed: HTTP %s - %s",
            exc.status_code,
            exc.message,
        )

        interpretation_error = exc.message

    except Exception:
        logger.exception(
            "Unexpected result interpretation failure"
        )

        interpretation_error = (
            "An unexpected error occurred during result interpretation"
        )

    # 12. Validate the AI-recommended visualization.
    visualization = validate_visualization(
        visualization=(
            interpretation.visualization
            if interpretation else None
        ),
        results=results,
    )

    # 13. Return interpretation and actual SQL results.
    return {
        "dataset_id": str(dataset.dataset_id),
        "question": request.question,
        "answerable": True,
        "reason": None,
        "generated_sql": safe_sql,
        "sql_explanation": generated.explanation,
        "answer": (
            interpretation.answer
            if interpretation else None
        ),
        "key_insights": (
            interpretation.key_insights
            if interpretation else []
        ),
        "visualization": visualization,
        "interpretation_status": (
            "completed" if interpretation else "failed"
        ),
        "interpretation_error": interpretation_error,
        "results": results,
    }


# --------------------------------------------------
# AUTONOMOUS INVESTIGATION
# --------------------------------------------------
        
# --------------------------------------------------
# AUTONOMOUS INVESTIGATION
# --------------------------------------------------

@app.post("/datasets/{dataset_id}/investigate")
def investigate_dataset(
    dataset_id: UUID,
    request: AskRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    # 1. Retrieve only the authenticated user's dataset.
    dataset = fetch_dataset(
        db=db,
        dataset_id=dataset_id,
        user_id=current_user.user_id,
    )

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found",
        )

    # 2. Build schema context.
    try:
        schema_context = build_schema_context(dataset)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc),
        )

    # 3. Create investigation plan.
    try:
        plan = create_investigation_plan(
            question=request.question,
            schema_context=schema_context,
        )

    except GroqServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message,
        )

    except Exception:
        logger.exception("Investigation planning failed")

        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred during investigation planning",
        )

    # 4. Determine allowed columns.
    allowed_columns = {
        column["name"]
        for column in schema_context["columns"]
    }

    # 5. Execute investigation.
    try:
        investigation_result = execute_investigation(
            plan=plan,
            schema_context=schema_context,
            expected_table=dataset.table_name,
            allowed_columns=allowed_columns,
        )

    except Exception:
        logger.exception("Investigation execution failed")

        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred during investigation execution",
        )

    # 6. Collect evidence.
    try:
        evidence_data = collect_evidence(
            investigation_result
        )

    except Exception:
        logger.exception("Evidence collection failed")

        raise HTTPException(
            status_code=500,
            detail="An error occurred while collecting investigation evidence",
        )

    # 7. Generate final report.
    report = generate_investigation_report(
        evidence_data
    )

    # 8. Return structured response.
    return {
        "dataset_id": str(dataset.dataset_id),
        "question": request.question,
        "investigation": report,
    }


# --------------------------------------------------
# EXPLORATORY DATA ANALYSIS
# --------------------------------------------------

@app.get("/datasets/{dataset_id}/eda")
def get_dataset_eda(
    dataset_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        result = run_dataset_eda(
            db=db,
            dataset_id=dataset_id,
            user_id=current_user.user_id,
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found",
            )

        return result

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

    except Exception:
        logger.exception("EDA analysis failed")

        raise HTTPException(
            status_code=500,
            detail="Failed to analyze dataset",
        )


# --------------------------------------------------
# AI INSIGHTS
# --------------------------------------------------

@app.post("/datasets/{dataset_id}/insights")
def get_dataset_insights(
    dataset_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    try:
        result = generate_dataset_insights(
            db=db,
            dataset_id=dataset_id,
            user_id=current_user.user_id,
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found",
            )

        return result

    except HTTPException:
        raise

    except GroqServiceError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=error.message,
        )

    except Exception:
        logger.exception("AI Insights generation failed")

        raise HTTPException(
            status_code=500,
            detail="Failed to generate AI insights",
        )
