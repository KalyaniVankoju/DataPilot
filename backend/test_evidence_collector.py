
import pytest

from app.services.evidence_collector import collect_evidence


def sample_result():
    return {
        "investigation_title": "Profitability Analysis",
        "status": "partially_completed",
        "steps_completed": 1,
        "steps_failed": 1,
        "reason": None,
        "evidence": [
            {
                "step_id": 1,
                "objective": "Calculate average profit",
                "status": "completed",
                "generated_sql": 'SELECT AVG("Profit") FROM dataset_test',
                "sql_explanation": "Calculates average profit",
                "results": {
                    "columns": ["avg"],
                    "rows": [{"avg": 100}],
                    "row_count": 1
                },
                "error": None
            },
            {
                "step_id": 2,
                "objective": "Calculate employee salaries",
                "status": "failed",
                "generated_sql": None,
                "sql_explanation": None,
                "results": None,
                "error": "Required information is unavailable"
            }
        ]
    }


def test_collects_all_evidence():
    result = collect_evidence(sample_result())

    assert len(result["evidence"]) == 2
    assert result["steps_completed"] == 1
    assert result["steps_failed"] == 1


def test_preserves_successful_query_results():
    result = collect_evidence(sample_result())

    first_step = result["evidence"][0]

    assert first_step["status"] == "completed"
    assert first_step["generated_sql"] is not None
    assert first_step["results"]["rows"][0]["avg"] == 100


def test_preserves_failed_step():
    result = collect_evidence(sample_result())

    second_step = result["evidence"][1]

    assert second_step["status"] == "failed"
    assert second_step["error"] == "Required information is unavailable"
    assert second_step["results"] is None


def test_preserves_not_attempted_steps():
    data = sample_result()

    data["evidence"][1]["status"] = "not_attempted"
    data["evidence"][1]["error"] = "Previous Gemini service failure"

    result = collect_evidence(data)

    assert result["evidence"][1]["status"] == "not_attempted"


def test_includes_generation_timestamp():
    result = collect_evidence(sample_result())

    assert result["generated_at"] is not None
    assert "T" in result["generated_at"]


def test_handles_empty_evidence():
    data = sample_result()
    data["evidence"] = []

    result = collect_evidence(data)

    assert result["evidence"] == []
