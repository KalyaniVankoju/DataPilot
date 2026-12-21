
from uuid import UUID

from sqlalchemy.orm import Session

from app.services.dataset_service import (
    fetch_dataset,
    analyze_dataset_quality,
    run_dataset_eda,
)

from app.services.insight_validator import validate_eda_report

from app.services.gemini_service import (
    generate_ai_insights,
    AIInsightsAPIReport,
)


def generate_dataset_insights(
    db: Session,
    dataset_id: UUID,
    user_id: UUID,
) -> AIInsightsAPIReport | None:
    """
    Generate AI insights using deterministically validated
    EDA and data quality analysis.
    """

    dataset = fetch_dataset(
        db=db,
        dataset_id=dataset_id,
        user_id=user_id,
    )

    if dataset is None:
        return None

    eda_report = run_dataset_eda(
        db=db,
        dataset_id=dataset_id,
        user_id=user_id,
    )

    if eda_report is None:
        return None

    quality_report = analyze_dataset_quality(
        db=db,
        dataset_id=dataset_id,
        user_id=user_id,
    )

    if quality_report is None:
        return None

    validation_report = validate_eda_report(eda_report)

    if not validation_report["valid"]:
        raise ValueError(
            "EDA statistical validation failed: "
            + "; ".join(validation_report["issues"])
        )

    dataset_context = {
        "filename": dataset.filename,
        "row_count": dataset.row_count,
        "column_count": dataset.column_count,
        "statistical_validation": validation_report,
    }

    ai_report = generate_ai_insights(
        dataset_context=dataset_context,
        eda_report=eda_report,
        quality_report=quality_report,
    )

    return AIInsightsAPIReport(
        **ai_report.model_dump(),
        statistical_validation=validation_report,
    )
