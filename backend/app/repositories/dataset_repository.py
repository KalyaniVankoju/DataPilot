
from uuid import UUID

from sqlalchemy.orm import Session

from app.models import Dataset


def create_dataset(
    db: Session,
    filename: str,
    table_name: str,
    row_count: int,
    column_count: int,
    user_id: UUID,
    profile: dict | None = None,
) -> Dataset:
    dataset = Dataset(
        filename=filename,
        table_name=table_name,
        row_count=row_count,
        column_count=column_count,
        user_id=user_id,
        profile=profile,
    )

    db.add(dataset)
    return dataset


def get_dataset(
    db: Session,
    dataset_id: UUID,
    user_id: UUID,
) -> Dataset | None:
    return (
        db.query(Dataset)
        .filter(
            Dataset.dataset_id == dataset_id,
            Dataset.user_id == user_id,
        )
        .first()
    )


def list_datasets(
    db: Session,
    user_id: UUID,
    limit: int = 10,
    offset: int = 0,
) -> list[Dataset]:
    return (
        db.query(Dataset)
        .filter(Dataset.user_id == user_id)
        .order_by(Dataset.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )


def delete_dataset(
    db: Session,
    dataset: Dataset,
) -> None:
    db.delete(dataset)
