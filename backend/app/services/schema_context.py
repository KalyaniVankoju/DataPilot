
import re

from sqlalchemy import inspect

from app.database import engine


DATASET_TABLE_PATTERN = re.compile(r"^dataset_[0-9a-f]{32}$")


def build_schema_context(dataset):
    table_name = dataset.table_name

    if not DATASET_TABLE_PATTERN.fullmatch(table_name):
        raise ValueError("Invalid dataset table name")

    inspector = inspect(engine)

    database_columns = inspector.get_columns(
        table_name,
        schema="public"
    )

    profile = dataset.profile or {}
    intelligence = profile.get("schema_intelligence", {})
    semantic_columns = intelligence.get("columns", {})

    columns = []

    for column in database_columns:
        name = column["name"]

        # This column is internal to DataPilot.
        if name == "__datapilot_row_id":
            continue

        semantic_info = semantic_columns.get(name, {})

        columns.append({
            "name": name,
            "data_type": str(column["type"]),
            "semantic_type": semantic_info.get(
                "semantic_type", "unknown"
            ),
            "role": semantic_info.get("role", "unknown"),
            "description": semantic_info.get("description")
        })

    return {
        "dataset_id": str(dataset.dataset_id),
        "filename": dataset.filename,
        "table": table_name,
        "row_count": dataset.row_count,
        "columns": columns,
        "relationships": intelligence.get("relationships", {})
    }
