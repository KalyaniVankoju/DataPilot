
from uuid import UUID
from uuid import UUID, uuid4

from backend.app.database import engine
import pandas as pd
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


def store_dataset(
    filename: str,
    df: pd.DataFrame,
    profile: dict
) -> dict:

    # 1. Generate a unique dataset ID and database table name
    dataset_id = uuid4()
    table_name = f"dataset_{dataset_id.hex}"

    # 2. Store actual data and metadata in one transaction
    with engine.begin() as connection:

        # Save DataFrame as a PostgreSQL table
        df.to_sql(
            name=table_name,
            con=connection,
            schema="public",
            if_exists="fail",
            index=False,
            chunksize=1000
        )

        # Save metadata in the datasets table
        connection.execute(
            Dataset.__table__.insert().values(
                dataset_id=dataset_id,
                filename=filename,
                table_name=table_name,
                row_count=len(df),
                column_count=len(df.columns),
                profile=profile
            )
        )

    # 3. Return dataset information after successful commit
    return {
        "dataset_id": str(dataset_id),
        "table_name": table_name,
        "row_count": len(df),
        "column_count": len(df.columns)
    }
