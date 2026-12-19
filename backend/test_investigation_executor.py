
from types import SimpleNamespace

import pytest

from app.services import investigation_executor as executor
from app.services.gemini_service import GeminiServiceError
from app.services.sql_validator import SQLCorrectionError


TABLE = "dataset_1234567890abcdef1234567890abcdef"

SCHEMA = {
    "table": TABLE,
    "columns": [
        {"name": "Profit", "data_type": "double precision"}
    ]
}


def make_plan(*objectives, answerable=True):
    steps = [
        SimpleNamespace(
            step_id=index,
            objective=objective
        )
        for index, objective in enumerate(objectives, start=1)
    ]

    return SimpleNamespace(
        answerable=answerable,
        investigation_title="Profitability Analysis",
        steps=steps,
        reason=None if answerable else "Dataset cannot answer this question"
    )


def mock_generated(sql=None, answerable=True):
    return SimpleNamespace(
        answerable=answerable,
        sql=sql or f'SELECT AVG("Profit") FROM "{TABLE}"',
        explanation="Calculated average profit",
        reason=None if answerable else "Required information is unavailable"
    )


def test_execute_multiple_successful_steps(monkeypatch):
    plan = make_plan(
        "Calculate average profit",
        "Calculate maximum profit"
    )

    monkeypatch.setattr(
        executor,
        "generate_sql",
        lambda **kwargs: mock_generated()
    )

    monkeypatch.setattr(
        executor,
        "validate_sql",
        lambda **kwargs: kwargs["sql"]
    )

    monkeypatch.setattr(
        executor,
        "execute_read_only_query",
        lambda sql: {
            "columns": ["profit"],
            "rows": [{"profit": 100}],
            "row_count": 1
        }
    )

    result = executor.execute_investigation(
        plan, SCHEMA, TABLE, {"Profit"}
    )

    assert result["status"] == "completed"
    assert result["steps_completed"] == 2
    assert result["steps_failed"] == 0
    assert len(result["evidence"]) == 2


def test_unanswerable_plan_does_not_execute(monkeypatch):
    plan = make_plan(answerable=False)

    monkeypatch.setattr(
        executor,
        "execute_read_only_query",
        lambda sql: pytest.fail("SQL should not execute")
    )

    result = executor.execute_investigation(
        plan, SCHEMA, TABLE, {"Profit"}
    )

    assert result["status"] == "unanswerable"
    assert result["evidence"] == []


def test_unanswerable_step_is_recorded(monkeypatch):
    plan = make_plan("Find employee salaries")

    monkeypatch.setattr(
        executor,
        "generate_sql",
        lambda **kwargs: mock_generated(answerable=False)
    )

    result = executor.execute_investigation(
        plan, SCHEMA, TABLE, {"Profit"}
    )

    assert result["status"] == "failed"
    assert result["steps_failed"] == 1
    assert result["evidence"][0]["status"] == "failed"


def test_invalid_sql_is_not_executed(monkeypatch):
    plan = make_plan("Calculate average profit")

    monkeypatch.setattr(
        executor,
        "generate_sql",
        lambda **kwargs: mock_generated(
            sql="SELECT * FROM unauthorized_table"
        )
    )

    def reject_sql(**kwargs):
        raise ValueError("Query references an unauthorized table")

    monkeypatch.setattr(
        executor,
        "validate_sql",
        reject_sql
    )

    monkeypatch.setattr(
        executor,
        "execute_read_only_query",
        lambda sql: pytest.fail("Unsafe SQL was executed")
    )

    result = executor.execute_investigation(
        plan, SCHEMA, TABLE, {"Profit"}
    )

    assert result["status"] == "failed"
    assert result["steps_failed"] == 1


def test_sql_correction_and_execution(monkeypatch):
    plan = make_plan("Calculate average profit")

    monkeypatch.setattr(
        executor,
        "generate_sql",
        lambda **kwargs: mock_generated(
            sql="SELECT wrong_column FROM dataset"
        )
    )

    validation_calls = []

    def mock_validate(**kwargs):
        validation_calls.append(kwargs["sql"])

        if len(validation_calls) == 1:
            raise SQLCorrectionError("Unknown column")

        return kwargs["sql"]

    monkeypatch.setattr(
        executor,
        "validate_sql",
        mock_validate
    )

    correction_calls = []

    monkeypatch.setattr(
        executor,
        "correct_sql",
        lambda **kwargs: (
            correction_calls.append(kwargs)
            or mock_generated()
        )
    )

    monkeypatch.setattr(
        executor,
        "execute_read_only_query",
        lambda sql: {
            "columns": ["profit"],
            "rows": [{"profit": 100}],
            "row_count": 1
        }
    )

    result = executor.execute_investigation(
        plan, SCHEMA, TABLE, {"Profit"}
    )

    assert result["status"] == "completed"
    assert len(correction_calls) == 1
    assert len(validation_calls) == 2


def test_gemini_failure_stops_remaining_steps(monkeypatch):
    plan = make_plan(
        "Calculate average profit",
        "Calculate maximum profit"
    )

    monkeypatch.setattr(
        executor,
        "generate_sql",
        lambda **kwargs: (_ for _ in ()).throw(
            GeminiServiceError(503, "Gemini unavailable")
        )
    )

    result = executor.execute_investigation(
        plan, SCHEMA, TABLE, {"Profit"}
    )

    assert result["status"] == "failed"
    assert result["steps_failed"] == 1
    assert result["evidence"][0]["status"] == "failed"
    assert result["evidence"][1]["status"] == "not_attempted"


def test_partial_investigation_success(monkeypatch):
    plan = make_plan(
        "Calculate average profit",
        "Calculate employee salaries"
    )

    calls = {"count": 0}

    def mock_generate(**kwargs):
        calls["count"] += 1

        if calls["count"] == 2:
            return mock_generated(answerable=False)

        return mock_generated()

    monkeypatch.setattr(
        executor,
        "generate_sql",
        mock_generate
    )

    monkeypatch.setattr(
        executor,
        "validate_sql",
        lambda **kwargs: kwargs["sql"]
    )

    monkeypatch.setattr(
        executor,
        "execute_read_only_query",
        lambda sql: {
            "columns": ["profit"],
            "rows": [{"profit": 100}],
            "row_count": 1
        }
    )

    result = executor.execute_investigation(
        plan, SCHEMA, TABLE, {"Profit"}
    )

    assert result["status"] == "partially_completed"
    assert result["steps_completed"] == 1
    assert result["steps_failed"] == 1


def test_reject_more_than_five_steps():
    plan = make_plan(
        "Step one",
        "Step two",
        "Step three",
        "Step four",
        "Step five",
        "Step six"
    )

    with pytest.raises(ValueError):
        executor.execute_investigation(
            plan, SCHEMA, TABLE, {"Profit"}
        )


def test_empty_answerable_plan_is_rejected():
    plan = make_plan()

    with pytest.raises(ValueError):
        executor.execute_investigation(
            plan, SCHEMA, TABLE, {"Profit"}
        )
