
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

from uuid import UUID, uuid4

import pandas as pd
from sqlalchemy import MetaData, Table, select
from sqlalchemy.orm import Session

from backend.app.database import engine
from backend.app.models import Dataset
from backend.app.repositories.dataset_repository import (
    create_dataset,
    get_dataset
)


def list_datasets(
    db: Session,
    limit: int = 10,
    offset: int = 0
) -> list[Dataset]:

    return (
        db.query(Dataset)
        .order_by(Dataset.created_at.desc())
        .offset(offset)
        .limit(limit)
        .all()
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

    # 1. Prevent collision with our internal column
    if "__datapilot_row_id" in df.columns:
        raise ValueError(
            "Dataset contains a reserved column name"
        )

    # 2. Generate a unique dataset ID and table name
    dataset_id = uuid4()
    table_name = f"dataset_{dataset_id.hex}"

    # 3. Create a copy and add an internal row identifier
    stored_df = df.copy()

    stored_df.insert(
        0,
        "__datapilot_row_id",
        range(1, len(stored_df) + 1)
    )

    # 4. Store data and metadata in one transaction
    with engine.begin() as connection:

        stored_df.to_sql(
            name=table_name,
            con=connection,
            schema="public",
            if_exists="fail",
            index=False,
            chunksize=1000
        )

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

    # 5. Return dataset information
    return {
        "dataset_id": str(dataset_id),
        "table_name": table_name,
        "row_count": len(df),
        "column_count": len(df.columns)
    }


def preview_dataset(
    db: Session,
    dataset_id: UUID,
    limit: int = 10,
    offset: int = 0
) -> dict | None:

    # 1. Find dataset metadata
    dataset = fetch_dataset(db, dataset_id)

    if dataset is None:
        return None

    # 2. Reflect the dynamically created PostgreSQL table
    metadata = MetaData()

    table = Table(
        dataset.table_name,
        metadata,
        schema="public",
        autoload_with=engine
    )

    # 3. Exclude internal columns from the preview
    visible_columns = [
        column for column in table.c
        if column.name != "__datapilot_row_id"
    ]

    # 4. Select only user-visible columns
    query = select(*visible_columns)

    # 5. Preserve original row order for new datasets
    if "__datapilot_row_id" in table.c:
        query = query.order_by(
            table.c["__datapilot_row_id"]
        )

    # 6. Apply pagination
    query = query.limit(limit).offset(offset)

    # 7. Execute query
    with engine.connect() as connection:
        result = connection.execute(query)

        rows = [
            dict(row._mapping)
            for row in result
        ]

    # 8. Return preview without internal identifiers
    return {
        "dataset_id": str(dataset.dataset_id),
        "columns": [
            column.name for column in visible_columns
        ],
        "limit": limit,
        "offset": offset,
        "rows": rows
    }

def delete_dataset(
    db: Session,
    dataset: Dataset
) -> None:

    db.delete(dataset)
