
from fastapi.encoders import jsonable_encoder
from sqlalchemy import text

from app.database import engine


QUERY_TIMEOUT_MS = 5000


def execute_read_only_query(sql: str) -> dict:
    with engine.connect() as connection:
        with connection.begin():
            # PostgreSQL enforces read-only access for this transaction.
            connection.exec_driver_sql(
                "SET TRANSACTION READ ONLY"
            )

            connection.exec_driver_sql(
                f"SET LOCAL statement_timeout = '{QUERY_TIMEOUT_MS}ms'"
            )

            result = connection.execute(text(sql))

            columns = list(result.keys())
            rows = [
                dict(row._mapping)
                for row in result.fetchall()
            ]

    return {
        "columns": columns,
        "rows": jsonable_encoder(rows),
        "row_count": len(rows)
    }
