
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
