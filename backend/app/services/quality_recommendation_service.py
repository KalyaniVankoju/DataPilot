
from uuid import UUID

from sqlalchemy.orm import Session

from app.services.dataset_service import (
    fetch_dataset,
    analyze_dataset_quality,
)

from app.services.gemini_service import (
    generate_quality_recommendations,
    QualityRecommendationReport,
)


def generate_dataset_quality_recommendations(
    db: Session,
    dataset_id: UUID,
    user_id: UUID,
) -> QualityRecommendationReport | None:
    """
    Generate AI-powered recommendations using
    the dataset's structured quality report.
    """

    dataset = fetch_dataset(
        db=db,
        dataset_id=dataset_id,
        user_id=user_id,
    )

    if dataset is None:
        return None

    quality_report = analyze_dataset_quality(
        db=db,
        dataset_id=dataset_id,
        user_id=user_id,
    )

    if quality_report is None:
        return None

    dataset_context = {
        "filename": dataset.filename,
        "row_count": dataset.row_count,
        "column_count": dataset.column_count,
    }

    return generate_quality_recommendations(
        dataset_context=dataset_context,
        quality_report=quality_report,
    )
