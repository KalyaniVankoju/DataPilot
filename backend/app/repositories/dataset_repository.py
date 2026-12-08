
from uuid import UUID

from sqlalchemy.orm import Session

from backend.app.models import Dataset


def create_dataset(
    db: Session,
    filename: str,
    table_name: str,
    row_count: int,
    column_count: int,
    profile: dict | None = None
) -> Dataset:

    dataset = Dataset(
        filename=filename,
        table_name=table_name,
        row_count=row_count,
        column_count=column_count,
        profile=profile
    )

    db.add(dataset)

    return dataset


def get_dataset(
    db: Session,
    dataset_id: UUID
) -> Dataset | None:

    return db.get(Dataset, dataset_id)
