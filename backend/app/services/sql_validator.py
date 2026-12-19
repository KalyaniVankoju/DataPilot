
import re

import sqlglot
from sqlglot import exp


DATASET_TABLE_PATTERN = re.compile(r"^dataset_[0-9a-f]{32}$")

MAX_ROWS = 500
MAX_OFFSET = 10000
class SQLCorrectionError(ValueError):
    """A SQL validation error that may be corrected by the AI."""
BLOCKED_FUNCTIONS = {
    "PG_SLEEP",
    "PG_READ_FILE",
    "PG_READ_BINARY_FILE",
    "PG_LS_DIR",
    "PG_STAT_FILE",
    "PG_ADVISORY_LOCK",
    "PG_TRY_ADVISORY_LOCK",
    "NEXTVAL",
    "SETVAL",
    "LO_IMPORT",
    "LO_EXPORT",
    "DBLINK",
}


def validate_sql(
    sql: str,
    expected_table: str,
    allowed_columns: set[str]
) -> str:

    if not DATASET_TABLE_PATTERN.fullmatch(expected_table):
        raise ValueError("Invalid dataset table name")

    if not sql or not sql.strip():
        raise ValueError("SQL query is empty")

    try:
        statements = sqlglot.parse(sql, read="postgres")
    except sqlglot.errors.ParseError as exc:
        raise SQLCorrectionError(
        "Generated SQL could not be parsed"
    ) from exc
    if len(statements) != 1 or statements[0] is None:
        raise ValueError("Only one SQL statement is allowed")

    query = statements[0]

    if not isinstance(query, exp.Select):
        raise ValueError("Only SELECT queries are permitted")

    if query.args.get("with_") is not None:
        raise ValueError("CTEs are not supported yet")

    if query.args.get("into") is not None:
        raise ValueError("SELECT INTO is not permitted")

    if query.args.get("locks"):
        raise ValueError("Locking queries are not permitted")

    # Validate referenced tables.
    tables = list(query.find_all(exp.Table))

    if not tables:
        raise ValueError("Query must reference the dataset table")

    for table in tables:
        if (
            table.name != expected_table
            or (table.db and table.db.lower() != "public")
            or table.catalog
        ):
            raise ValueError("Query references an unauthorized table")

    # Collect aliases defined in the SELECT projection.
    select_aliases = {
        projection.alias
        for projection in query.expressions
        if isinstance(projection, exp.Alias)
    }
    # Reject wildcard column selection while preserving COUNT(*).
    if any(isinstance(item, exp.Star) for item in query.expressions):
        raise ValueError("Wildcard column selection is not permitted")
    # Reject wildcard column selection while preserving COUNT(*).
    if any(isinstance(item, exp.Star) for item in query.expressions):
        raise ValueError("Wildcard column selection is not permitted")

    # Validate referenced columns.
    for column in query.find_all(exp.Column):

        if isinstance(column.this, exp.Star):
            if column.table and column.table not in {
                table.alias_or_name for table in tables
            }:
                raise ValueError("Unauthorized table alias")

            raise ValueError("Wildcard column selection is not permitted")

        # Allow aliases only in ORDER BY and GROUP BY.
        is_alias_reference = (
            column.name in select_aliases
            and column.find_ancestor(exp.Order, exp.Group) is not None
        )

        if is_alias_reference:
            continue

        if column.name not in allowed_columns:
            raise SQLCorrectionError(
                f"Unknown or unauthorized column: {column.name}"
            )

        if column.table and column.table not in {
            table.alias_or_name for table in tables
        }:
            raise ValueError("Unauthorized table alias")
    # Reject blocked functions.
    for function in query.find_all(exp.Func):
        function_name = function.sql_name().upper()

        # SQLGlot represents some PostgreSQL functions as Anonymous.
        if function_name == "ANONYMOUS":
            function_name = function.name.upper()

        if function_name in BLOCKED_FUNCTIONS:
            raise ValueError(
                f"Function {function_name} is not permitted"
            )
    # Enforce maximum result size.
    limit_node = query.args.get("limit")

    if limit_node is not None:
        limit_expression = limit_node.expression

        if not isinstance(limit_expression, exp.Literal):
            raise ValueError("LIMIT must be a numeric constant")

        if not limit_expression.is_number:
            raise ValueError("LIMIT must be numeric")

        requested_limit = int(limit_expression.this)

        if requested_limit < 1:
            raise ValueError("LIMIT must be positive")

        row_limit = min(requested_limit, MAX_ROWS)

    else:
        row_limit = MAX_ROWS
        # Validate OFFSET.
    offset = query.args.get("offset")

    if offset is not None:
        offset_expression = offset.expression

        if (
            not isinstance(offset_expression, exp.Literal)
            or not offset_expression.is_number
        ):
            raise ValueError(
                "OFFSET must be a non-negative integer"
            )

        try:
            offset_value = int(offset_expression.this)
        except (ValueError, OverflowError):
            raise ValueError(
                "OFFSET must be a non-negative integer"
            )

        if offset_value > MAX_OFFSET:
            raise ValueError(
                f"OFFSET cannot exceed {MAX_OFFSET}"
            )
    # Always enforce a maximum result size.
    query.set(
        "limit",
        exp.Limit(expression=exp.Literal.number(row_limit))
    )

    return query.sql(dialect="postgres")
