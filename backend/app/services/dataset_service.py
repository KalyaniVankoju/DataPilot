
from uuid import UUID

from sqlalchemy.orm import Session

from backend.app.models import Dataset
from backend.app.repositories.dataset_repository import (
    create_dataset,
    get_dataset
)


def save_dataset_metadata(
    db: Session,
    filename: str,
    table_name: str,
    row_count: int,
    column_count: int,
    profile: dict | None = None
) -> Dataset:

    try:
        dataset = create_dataset(
            db=db,
            filename=filename,
            table_name=table_name,
            row_count=row_count,
            column_count=column_count,
            profile=profile
        )

        db.commit()
        db.refresh(dataset)

        return dataset

    except Exception:
        db.rollback()
        raise


def fetch_dataset(
    db: Session,
    dataset_id: UUID
) -> Dataset | None:

    return get_dataset(db, dataset_id)
