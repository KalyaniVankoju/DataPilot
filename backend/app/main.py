
from uuid import UUID
import logging
logger = logging.getLogger(__name__)
from fastapi.middleware.cors import CORSMiddleware
from fastapi import (
    Depends,
    FastAPI,
    UploadFile,
    File,
    HTTPException,
    Query
)
from sqlalchemy.orm import Session
from pydantic import BaseModel, Field
from app.services.insights_service import generate_dataset_insights
from app.dependencies import get_db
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
from app.services.gemini_service import (
    generate_sql,
    correct_sql,
    interpret_results,
    GeminiServiceError
)
from app.services.sql_validator import (
    validate_sql,
    SQLCorrectionError
)
from app.services.query_executor import execute_read_only_query

from app.services.investigation_planner import (
    create_investigation_plan
)

from app.services.investigation_executor import (
    execute_investigation
)
from app.services.quality_recommendation_service import (
    generate_dataset_quality_recommendations
)
from app.services.evidence_collector import (
    collect_evidence
)

from app.services.investigation_report import (
    generate_investigation_report
)


MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


app = FastAPI(
    title="DataPilot",
    description="Autonomous AI Data Analyst",
    version="1.0.0"
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

class AskRequest(BaseModel):
    question: str = Field(min_length=3, max_length=2000)


@app.get("/")
def home():
    return {"message": "Welcome to DataPilot!"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post("/upload")
async def upload_dataset(
    file: UploadFile = File(...),
    has_header: bool = True
):
    # 1. Validate file format.
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Only CSV files are supported"
        )

    try:
        # 2. Read file with size limit.
        contents = await file.read(MAX_FILE_SIZE + 1)

        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File size exceeds the 50 MB limit"
            )

        # 3. Ingest and validate CSV.
        df = load_csv(
            contents=contents,
            has_header=has_header
        )

        # 4. Generate JSON-safe profile.
        profile = profile_dataset(df)

        # 5. Store data and metadata in PostgreSQL.
        dataset_info = store_dataset(
            filename=file.filename,
            df=df,
            profile=profile
        )

        # 6. Return response.
        return {
            **dataset_info,
            "filename": file.filename,
            "profile": profile
        }

    except HTTPException:
        raise

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )

    except Exception:
        logging.exception("Dataset upload failed")
        raise HTTPException(
            status_code=500,
            detail="An internal error occurred while processing the dataset"
        )


@app.get("/datasets")
def get_datasets(
    limit: int = Query(default=10, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db)
):
    datasets = fetch_datasets(
        db=db,
        limit=limit,
        offset=offset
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
                "created_at": dataset.created_at
            }
            for dataset in datasets
        ]
    }


@app.get("/datasets/{dataset_id}")
def retrieve_dataset(
    dataset_id: UUID,
    db: Session = Depends(get_db)
):
    dataset = fetch_dataset(
        db=db,
        dataset_id=dataset_id
    )

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    return {
        "dataset_id": str(dataset.dataset_id),
        "filename": dataset.filename,
        "table_name": dataset.table_name,
        "row_count": dataset.row_count,
        "column_count": dataset.column_count,
        "profile": dataset.profile,
        "created_at": dataset.created_at
    }


@app.get("/datasets/{dataset_id}/preview")
def get_dataset_preview(
    dataset_id: UUID,
    limit: int = 10,
    offset: int = 0,
    db: Session = Depends(get_db)
):
    if limit < 1 or limit > 100:
        raise HTTPException(
            status_code=400,
            detail="Limit must be between 1 and 100"
        )

    if offset < 0:
        raise HTTPException(
            status_code=400,
            detail="Offset cannot be negative"
        )

    result = preview_dataset(
        db=db,
        dataset_id=dataset_id,
        limit=limit,
        offset=offset
    )

    if result is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    return result


@app.get("/datasets/{dataset_id}/quality")
def get_dataset_quality(
    dataset_id: UUID,
    db: Session = Depends(get_db)
):
    try:
        result = analyze_dataset_quality(
            db=db,
            dataset_id=dataset_id
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found"
            )

        return {
            "dataset_id": str(dataset_id),
            "quality_report": result
        }

    except HTTPException:
        raise

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )

    except Exception:
        logging.exception("Dataset quality analysis failed")

        raise HTTPException(
            status_code=500,
            detail="An internal error occurred during quality analysis"
        )

@app.post("/datasets/{dataset_id}/quality/recommendations")
def get_quality_recommendations(
    dataset_id: UUID,
    db: Session = Depends(get_db)
):
    try:
        result = generate_dataset_quality_recommendations(
            db=db,
            dataset_id=dataset_id
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found"
            )

        return {
            "dataset_id": str(dataset_id),
            "ai_quality_recommendations": result.model_dump()
        }

    except HTTPException:
        raise

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )

    except GeminiServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message
        )

    except Exception:
        logging.exception(
            "AI quality recommendation generation failed"
        )

        raise HTTPException(
            status_code=500,
            detail="An internal error occurred while generating quality recommendations"
        )

@app.delete("/datasets/{dataset_id}")
def delete_dataset_endpoint(
    dataset_id: UUID,
    db: Session = Depends(get_db)
):
    deleted = remove_dataset(
        db=db,
        dataset_id=dataset_id
    )

    if not deleted:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    return {
        "message": "Dataset deleted successfully",
        "dataset_id": str(dataset_id)
    }


@app.post("/datasets/{dataset_id}/ask")
def ask_dataset(
    dataset_id: UUID,
    request: AskRequest,
    db: Session = Depends(get_db)
):
    # 1. Retrieve dataset.
    dataset = fetch_dataset(
        db=db,
        dataset_id=dataset_id
    )

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    # 2. Build context from the actual database schema.
    try:
        schema_context = build_schema_context(dataset)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )

    # 3. Ask Gemini to generate SQL and determine answerability.
    try:
        generated = generate_sql(
            question=request.question,
            schema_context=schema_context
        )

    except GeminiServiceError as exc:
        logging.warning(
            "Gemini request failed: HTTP %s - %s",
            exc.status_code,
            exc.message
        )

        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message
        )

    except Exception:
        logging.exception("Unexpected Gemini SQL generation failure")

        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred during AI SQL generation"
        )

    # 4. Return immediately if the question is unanswerable.
    if not generated.answerable:
        return {
            "dataset_id": str(dataset.dataset_id),
            "question": request.question,
            "answerable": False,
            "reason": generated.reason,
            "generated_sql": None,
            "sql_explanation": None,
            "results": None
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
            allowed_columns=allowed_columns
        )

    except SQLCorrectionError as validation_exc:
        logging.warning(
            "Generated SQL needs correction: %s",
            validation_exc
        )

        # 7. Allow exactly one correction attempt.
        try:
            corrected = correct_sql(
                question=request.question,
                schema_context=schema_context,
                previous_sql=generated.sql,
                validation_error=str(validation_exc)
            )

        except GeminiServiceError as exc:
            logging.warning(
                "Gemini SQL correction failed: HTTP %s - %s",
                exc.status_code,
                exc.message
            )

            raise HTTPException(
                status_code=exc.status_code,
                detail=exc.message
            )

        except Exception:
            logging.exception("Unexpected SQL correction failure")

            raise HTTPException(
                status_code=500,
                detail="An unexpected error occurred during SQL correction"
            )

        # 8. Check whether the corrected response is answerable.
        if not corrected.answerable:
            return {
                "dataset_id": str(dataset.dataset_id),
                "question": request.question,
                "answerable": False,
                "reason": corrected.reason,
                "generated_sql": None,
                "sql_explanation": None,
                "results": None
            }

        # 9. Validate corrected SQL again.
        try:
            safe_sql = validate_sql(
                sql=corrected.sql,
                expected_table=dataset.table_name,
                allowed_columns=allowed_columns
            )

            generated = corrected

        except ValueError as exc:
            logging.warning(
                "Corrected SQL failed validation: %s",
                exc
            )

            raise HTTPException(
                status_code=422,
                detail="The corrected SQL failed validation"
            )

    except ValueError as exc:
        # Security and other non-correctable validation failures.
        raise HTTPException(
            status_code=422,
            detail=f"Generated SQL failed validation: {exc}"
        )

    # 10. Execute only validated SQL.
    try:
        results = execute_read_only_query(safe_sql)

    except Exception:
        logging.exception("Dataset query execution failed")

        raise HTTPException(
            status_code=422,
            detail="The generated SQL could not be executed"
        )

    # 11. Interpret the actual SQL results using Gemini.
    interpretation = None
    interpretation_error = None

    try:
        interpretation = interpret_results(
            question=request.question,
            sql_explanation=generated.explanation,
            results=results
        )

    except GeminiServiceError as exc:
        logging.warning(
            "Gemini result interpretation failed: HTTP %s - %s",
            exc.status_code,
            exc.message
        )
        interpretation_error = exc.message

    except Exception:
        logging.exception(
            "Unexpected result interpretation failure"
        )
        interpretation_error = (
            "An unexpected error occurred during result interpretation"
        )

    # 12. Return interpretation and actual SQL results.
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
        "interpretation_status": (
            "completed" if interpretation else "failed"
        ),
        "interpretation_error": interpretation_error,
        "results": results
    }

@app.post("/datasets/{dataset_id}/investigate")
def investigate_dataset(
    dataset_id: UUID,
    request: AskRequest,
    db: Session = Depends(get_db)
):
    # 1. Retrieve dataset.
    dataset = fetch_dataset(
        db=db,
        dataset_id=dataset_id
    )

    if dataset is None:
        raise HTTPException(
            status_code=404,
            detail="Dataset not found"
        )

    # 2. Build schema context.
    try:
        schema_context = build_schema_context(dataset)

    except ValueError as exc:
        raise HTTPException(
            status_code=400,
            detail=str(exc)
        )

    # 3. Create investigation plan.
    try:
        plan = create_investigation_plan(
            question=request.question,
            schema_context=schema_context
        )

    except GeminiServiceError as exc:
        raise HTTPException(
            status_code=exc.status_code,
            detail=exc.message
        )

    except Exception:
        logging.exception("Investigation planning failed")

        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred during investigation planning"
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
            allowed_columns=allowed_columns
        )

    except Exception:
        logging.exception("Investigation execution failed")

        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred during investigation execution"
        )

    # 6. Collect evidence.
    try:
        evidence_data = collect_evidence(
            investigation_result
        )

    except Exception:
        logging.exception("Evidence collection failed")

        raise HTTPException(
            status_code=500,
            detail="An error occurred while collecting investigation evidence"
        )

    # 7. Generate final report.
    report = generate_investigation_report(
        evidence_data
    )

    # 8. Return structured response.
    return {
        "dataset_id": str(dataset.dataset_id),
        "question": request.question,
        "investigation": report
    }
@app.get("/datasets/{dataset_id}/eda")
def get_dataset_eda(
    dataset_id: UUID,
    db: Session = Depends(get_db)
):
    try:
        result = run_dataset_eda(db, dataset_id)

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found"
            )

        return result

    except HTTPException:
        raise

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

    except Exception:
        logger.exception("EDA analysis failed")
        raise HTTPException(
            status_code=500,
            detail="Failed to analyze dataset"
        )
@app.post("/datasets/{dataset_id}/insights")
def get_dataset_insights(
    dataset_id: UUID,
    db: Session = Depends(get_db)
):
    try:
        result = generate_dataset_insights(
            db=db,
            dataset_id=dataset_id
        )

        if result is None:
            raise HTTPException(
                status_code=404,
                detail="Dataset not found"
            )

        return result

    except HTTPException:
        raise

    except GeminiServiceError as error:
        raise HTTPException(
            status_code=error.status_code,
            detail=error.message
        )

    except Exception:
        logging.exception("AI Insights generation failed")

        raise HTTPException(
            status_code=500,
            detail="Failed to generate AI insights"
        )
