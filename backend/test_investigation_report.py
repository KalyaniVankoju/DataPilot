
from app.services.investigation_report import (
    generate_investigation_report
)


def sample_evidence():
    return {
        "investigation_title": "Profitability Analysis",
        "status": "partially_completed",
        "steps_completed": 1,
        "steps_failed": 1,
        "generated_at": "2026-12-18T10:00:00+00:00",
        "reason": None,
        "evidence": [
            {
                "step_id": 1,
                "objective": "Calculate average profit",
                "status": "completed",
                "generated_sql": "SELECT AVG(profit)",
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
                "error": "Salary data unavailable"
            }
        ]
    }


def test_report_contains_investigation_title():
    report = generate_investigation_report(sample_evidence())

    assert report["investigation_title"] == "Profitability Analysis"


def test_report_contains_summary():
    report = generate_investigation_report(sample_evidence())

    assert "1 successful" in report["summary"]
    assert "1 failed" in report["summary"]
    assert "0 not attempted" in report["summary"]


def test_successful_steps_become_findings():
    report = generate_investigation_report(sample_evidence())

    assert len(report["findings"]) == 1
    assert report["findings"][0]["step_id"] == 1
    assert report["findings"][0]["results"]["rows"][0]["avg"] == 100


def test_failed_steps_are_preserved():
    report = generate_investigation_report(sample_evidence())

    assert len(report["incomplete_steps"]) == 1
    assert report["incomplete_steps"][0]["status"] == "failed"
    assert report["incomplete_steps"][0]["reason"] == "Salary data unavailable"


def test_report_includes_limitations():
    report = generate_investigation_report(sample_evidence())

    assert len(report["limitations"]) >= 2
    assert any("causation" in item.lower() for item in report["limitations"])


def test_report_preserves_timestamp():
    report = generate_investigation_report(sample_evidence())

    assert report["generated_at"] == "2026-12-18T10:00:00+00:00"


def test_empty_evidence_produces_empty_findings():
    data = sample_evidence()
    data["evidence"] = []
    data["steps_completed"] = 0
    data["steps_failed"] = 0

    report = generate_investigation_report(data)

    assert report["findings"] == []
    assert report["incomplete_steps"] == []
