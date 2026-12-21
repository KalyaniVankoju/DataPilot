
from uuid import UUID, uuid4
import re

import pandas as pd
from sqlalchemy import MetaData, Table, select
from sqlalchemy.orm import Session

from app.database import engine
from app.models import Dataset
from app.repositories.dataset_repository import (
    create_dataset,
    get_dataset,
    list_datasets,
    delete_dataset,
)
from app.services.eda_analyzer import (
    analyze_dataset_eda as analyze_eda_dataframe,
)
from app.services.quality_analyzer import analyze_data_quality


def save_dataset_metadata(
    db: Session,
    filename: str,
    table_name: str,
    row_count: int,
    column_count: int,
    user_id: UUID,
    profile: dict | None = None,
) -> Dataset:
    try:
        dataset = create_dataset(
            db=db,
            filename=filename,
            table_name=table_name,
            row_count=row_count,
            column_count=column_count,
            user_id=user_id,
            profile=profile,
        )

        db.commit()
        db.refresh(dataset)

        return dataset

    except Exception:
        db.rollback()
        raise


def fetch_dataset(
    db: Session,
    dataset_id: UUID,
    user_id: UUID,
) -> Dataset | None:
    return get_dataset(
        db=db,
        dataset_id=dataset_id,
        user_id=user_id,
    )


def fetch_datasets(
    db: Session,
    user_id: UUID,
    limit: int = 10,
    offset: int = 0,
) -> list[Dataset]:
    return list_datasets(
        db=db,
        user_id=user_id,
        limit=limit,
        offset=offset,
    )


def store_dataset(
    filename: str,
    df: pd.DataFrame,
    profile: dict,
    user_id: UUID,
) -> dict:

    # Prevent collision with DataPilot's internal column.
    if "__datapilot_row_id" in df.columns:
        raise ValueError(
            "Dataset contains a reserved column name"
        )

    # Generate a unique dataset ID and table name.
    dataset_id = uuid4()
    table_name = f"dataset_{dataset_id.hex}"

    # Add an internal row identifier.
    stored_df = df.copy()

    stored_df.insert(
        0,
        "__datapilot_row_id",
        range(1, len(stored_df) + 1),
    )

    # Store data and ownership metadata in one transaction.
    with engine.begin() as connection:

        stored_df.to_sql(
            name=table_name,
            con=connection,
            schema="public",
            if_exists="fail",
            index=False,
            chunksize=1000,
        )

        connection.execute(
            Dataset.__table__.insert().values(
                dataset_id=dataset_id,
                user_id=user_id,
                filename=filename,
                table_name=table_name,
                row_count=len(df),
                column_count=len(df.columns),
                profile=profile,
            )
        )

    return {
        "dataset_id": str(dataset_id),
        "table_name": table_name,
        "row_count": len(df),
        "column_count": len(df.columns),
    }


def preview_dataset(
    db: Session,
    dataset_id: UUID,
    user_id: UUID,
    limit: int = 10,
    offset: int = 0,
) -> dict | None:

    dataset = fetch_dataset(db, dataset_id, user_id)

    if dataset is None:
        return None

    metadata = MetaData()

    table = Table(
        dataset.table_name,
        metadata,
        schema="public",
        autoload_with=engine,
    )

    visible_columns = [
        column for column in table.c
        if column.name != "__datapilot_row_id"
    ]

    query = select(*visible_columns)

    if "__datapilot_row_id" in table.c:
        query = query.order_by(
            table.c["__datapilot_row_id"]
        )

    query = query.limit(limit).offset(offset)

    with engine.connect() as connection:
        result = connection.execute(query)

        rows = [
            dict(row._mapping)
            for row in result
        ]

    return {
        "dataset_id": str(dataset.dataset_id),
        "columns": [
            column.name for column in visible_columns
        ],
        "limit": limit,
        "offset": offset,
        "rows": rows,
    }


def remove_dataset(
    db: Session,
    dataset_id: UUID,
    user_id: UUID,
) -> bool:

    dataset = fetch_dataset(db, dataset_id, user_id)

    if dataset is None:
        return False

    if not re.fullmatch(
        r"dataset_[0-9a-f]{32}",
        dataset.table_name,
    ):
        raise ValueError("Invalid dataset table name")

    try:
        connection = db.connection()

        table = Table(
            dataset.table_name,
            MetaData(),
            schema="public",
            autoload_with=connection,
        )

        table.drop(bind=connection)

        delete_dataset(db, dataset)

        db.commit()
        return True

    except Exception:
        db.rollback()
        raise


def analyze_dataset_quality(
    db: Session,
    dataset_id: UUID,
    user_id: UUID,
) -> dict | None:

    dataset = fetch_dataset(db, dataset_id, user_id)

    if dataset is None:
        return None

    if not re.fullmatch(
        r"dataset_[0-9a-f]{32}",
        dataset.table_name,
    ):
        raise ValueError("Invalid dataset table name")

    metadata = MetaData()

    with engine.connect() as connection:
        table = Table(
            dataset.table_name,
            metadata,
            schema="public",
            autoload_with=connection,
        )

        visible_columns = [
            column for column in table.c
            if column.name != "__datapilot_row_id"
        ]

        query = select(*visible_columns)

        if "__datapilot_row_id" in table.c:
            query = query.order_by(
                table.c["__datapilot_row_id"]
            )

        df = pd.read_sql(query, connection)

    return analyze_data_quality(df)


def run_dataset_eda(
    db: Session,
    dataset_id: UUID,
    user_id: UUID,
):
    dataset = fetch_dataset(db, dataset_id, user_id)

    if dataset is None:
        return None

    if not re.fullmatch(
        r"dataset_[0-9a-f]{32}",
        dataset.table_name,
    ):
        raise ValueError("Invalid dataset table name")

    metadata = MetaData()

    table = Table(
        dataset.table_name,
        metadata,
        schema="public",
        autoload_with=engine,
    )

    visible_columns = [
        column for column in table.columns
        if column.name != "__datapilot_row_id"
    ]

    query = select(*visible_columns)

    if "__datapilot_row_id" in table.c:
        query = query.order_by(
            table.c["__datapilot_row_id"]
        )

    with engine.connect() as connection:
        df = pd.read_sql(query, connection)

    return analyze_eda_dataframe(df)
