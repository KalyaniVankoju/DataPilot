
from datetime import datetime, timezone


def collect_evidence(investigation_result: dict) -> dict:
    """
    Organize investigation execution results into
    a structured evidence record.
    """

    evidence_records = []

    for step in investigation_result.get("evidence", []):
        evidence_records.append({
            "step_id": step["step_id"],
            "objective": step["objective"],
            "status": step["status"],
            "generated_sql": step.get("generated_sql"),
            "sql_explanation": step.get("sql_explanation"),
            "results": step.get("results"),
            "error": step.get("error")
        })

    return {
        "investigation_title": investigation_result["investigation_title"],
        "status": investigation_result["status"],
        "steps_completed": investigation_result["steps_completed"],
        "steps_failed": investigation_result["steps_failed"],
        "steps_not_attempted": investigation_result.get(
            "steps_not_attempted", 0
        ),
        "evidence": evidence_records,
        "reason": investigation_result.get("reason"),
        "generated_at": datetime.now(timezone.utc).isoformat()
    }
