
import pytest

from app.services.sql_validator import validate_sql


TABLE = "dataset_12345678901234567890123456789012"

COLUMNS = {
    "name",
    "age",
    "salary",
    "department"
}


def test_valid_select_query():
    sql = f"SELECT name, age FROM {TABLE}"

    result = validate_sql(sql, TABLE, COLUMNS)

    assert "SELECT" in result.upper()
    assert TABLE in result
    assert "LIMIT 500" in result.upper()


def test_valid_aggregate_query():
    sql = f"SELECT COUNT(*) AS total FROM {TABLE}"

    result = validate_sql(sql, TABLE, COLUMNS)

    assert "COUNT(*)" in result.upper()


def test_valid_table_alias():
    sql = f"SELECT d.name FROM {TABLE} AS d"

    result = validate_sql(sql, TABLE, COLUMNS)

    assert "SELECT" in result.upper()


def test_unknown_column_rejected():
    sql = f"SELECT password FROM {TABLE}"

    with pytest.raises(ValueError, match="Unknown"):
        validate_sql(sql, TABLE, COLUMNS)


def test_unauthorized_table_rejected():
    sql = "SELECT name FROM users"

    with pytest.raises(ValueError, match="unauthorized table"):
        validate_sql(sql, TABLE, COLUMNS)


def test_insert_rejected():
    sql = f"INSERT INTO {TABLE} (name) VALUES ('Test')"

    with pytest.raises(ValueError, match="Only SELECT"):
        validate_sql(sql, TABLE, COLUMNS)


def test_multiple_statements_rejected():
    sql = f"SELECT name FROM {TABLE}; SELECT age FROM {TABLE}"

    with pytest.raises(ValueError, match="Only one"):
        validate_sql(sql, TABLE, COLUMNS)


def test_empty_query_rejected():
    with pytest.raises(ValueError, match="empty"):
        validate_sql("", TABLE, COLUMNS)


def test_invalid_dataset_table_name_rejected():
    with pytest.raises(ValueError, match="Invalid dataset table"):
        validate_sql(
            "SELECT name FROM users",
            "users",
            COLUMNS
        )


def test_blocked_function_rejected():
    sql = f"SELECT PG_SLEEP(5) FROM {TABLE}"

    with pytest.raises(ValueError, match="not permitted"):
        validate_sql(sql, TABLE, COLUMNS)


def test_limit_preserved():
    sql = f"SELECT name FROM {TABLE} LIMIT 100"

    result = validate_sql(sql, TABLE, COLUMNS)

    assert "LIMIT 100" in result.upper()


def test_limit_capped():
    sql = f"SELECT name FROM {TABLE} LIMIT 1000"

    result = validate_sql(sql, TABLE, COLUMNS)

    assert "LIMIT 500" in result.upper()


def test_zero_limit_rejected():
    sql = f"SELECT name FROM {TABLE} LIMIT 0"

    with pytest.raises(ValueError, match="positive"):
        validate_sql(sql, TABLE, COLUMNS)


def test_non_numeric_limit_rejected():
    sql = f"SELECT name FROM {TABLE} LIMIT age"

    with pytest.raises(ValueError, match="numeric constant"):
        validate_sql(sql, TABLE, COLUMNS)

def test_join_with_unauthorized_table_rejected():
    sql = (
        f"SELECT d.name FROM {TABLE} AS d "
        "JOIN users AS u ON d.name = u.name"
    )

    with pytest.raises(ValueError, match="unauthorized table"):
        validate_sql(sql, TABLE, COLUMNS)


def test_for_update_rejected():
    sql = f"SELECT name FROM {TABLE} FOR UPDATE"

    with pytest.raises(ValueError, match="Locking"):
        validate_sql(sql, TABLE, COLUMNS)


def test_select_into_rejected():
    sql = f"SELECT name INTO new_table FROM {TABLE}"

    with pytest.raises(ValueError, match="SELECT INTO"):
        validate_sql(sql, TABLE, COLUMNS)


def test_cte_rejected():
    sql = (
        f"WITH temp AS (SELECT name FROM {TABLE}) "
        "SELECT name FROM temp"
    )

    with pytest.raises(ValueError, match="CTEs"):
        validate_sql(sql, TABLE, COLUMNS)


def test_pg_read_file_rejected():
    sql = f"SELECT PG_READ_FILE('test.txt') FROM {TABLE}"

    with pytest.raises(ValueError, match="not permitted"):
        validate_sql(sql, TABLE, COLUMNS)


def test_unauthorized_column_alias_rejected():
    sql = f"SELECT x.password FROM {TABLE} AS x"

    with pytest.raises(ValueError, match="Unknown"):
        validate_sql(sql, TABLE, COLUMNS)

def test_nested_query_with_unauthorized_table_rejected():
    sql = (
        f"SELECT name FROM {TABLE} "
        "WHERE age IN (SELECT age FROM users)"
    )

    with pytest.raises(ValueError, match="unauthorized table"):
        validate_sql(sql, TABLE, COLUMNS)


def test_nested_query_with_unknown_column_rejected():
    sql = (
        f"SELECT name FROM {TABLE} "
        "WHERE age IN (SELECT password FROM "
        f"{TABLE})"
    )

    with pytest.raises(ValueError, match="Unknown"):
        validate_sql(sql, TABLE, COLUMNS)


def test_nested_query_with_blocked_function_rejected():
    sql = (
        f"SELECT name FROM {TABLE} "
        "WHERE age = (SELECT PG_SLEEP(5))"
    )

    with pytest.raises(ValueError, match="not permitted"):
        validate_sql(sql, TABLE, COLUMNS)


def test_qualified_star_with_unauthorized_alias_rejected():
    sql = f"SELECT x.* FROM {TABLE} AS d"

    with pytest.raises(ValueError, match="Unauthorized table alias"):
        validate_sql(sql, TABLE, COLUMNS)


def test_nested_query_with_valid_table_rejected_or_supported():
    sql = (
        f"SELECT name FROM {TABLE} "
        f"WHERE age IN (SELECT age FROM {TABLE})"
    )

    result = validate_sql(sql, TABLE, COLUMNS)

    assert "SELECT" in result.upper()
    assert "LIMIT 500" in result.upper()

def test_decimal_limit_rejected():
    sql = f"SELECT name FROM {TABLE} LIMIT 10.5"

    with pytest.raises(ValueError):
        validate_sql(sql, TABLE, COLUMNS)


def test_negative_limit_rejected():
    sql = f"SELECT name FROM {TABLE} LIMIT -5"

    with pytest.raises(ValueError):
        validate_sql(sql, TABLE, COLUMNS)


def test_limit_expression_rejected():
    sql = f"SELECT name FROM {TABLE} LIMIT 10 + 5"

    with pytest.raises(ValueError, match="numeric constant"):
        validate_sql(sql, TABLE, COLUMNS)


def test_limit_with_offset():
    sql = f"SELECT name FROM {TABLE} LIMIT 100 OFFSET 20"

    result = validate_sql(sql, TABLE, COLUMNS)

    assert "LIMIT 100" in result.upper()
    assert "OFFSET 20" in result.upper()


def test_very_large_limit_capped():
    sql = f"SELECT name FROM {TABLE} LIMIT 999999999"

    result = validate_sql(sql, TABLE, COLUMNS)

    assert "LIMIT 500" in result.upper()

def test_unqualified_wildcard_rejected():
    sql = f"SELECT * FROM {TABLE}"

    with pytest.raises(ValueError, match="Wildcard"):
        validate_sql(sql, TABLE, COLUMNS)


def test_qualified_wildcard_rejected():
    sql = f"SELECT d.* FROM {TABLE} AS d"

    with pytest.raises(ValueError, match="Wildcard"):
        validate_sql(sql, TABLE, COLUMNS)


def test_count_star_still_allowed():
    sql = f"SELECT COUNT(*) FROM {TABLE}"

    result = validate_sql(sql, TABLE, COLUMNS)

    assert "COUNT(*)" in result.upper()

def test_offset_within_limit_preserved():
    sql = f"SELECT name FROM {TABLE} LIMIT 100 OFFSET 500"

    result = validate_sql(sql, TABLE, COLUMNS)

    assert "OFFSET 500" in result.upper()


def test_offset_above_limit_rejected():
    sql = f"SELECT name FROM {TABLE} LIMIT 100 OFFSET 10001"

    with pytest.raises(ValueError, match="OFFSET"):
        validate_sql(sql, TABLE, COLUMNS)
