
def generate_investigation_report(evidence_data: dict) -> dict:
    """
    Generate a structured report from collected investigation evidence.

    This function organizes existing evidence. It does not
    invent findings or independently interpret query results.
    """

    evidence = evidence_data.get("evidence", [])

    findings = []
    incomplete_steps = []

    for step in evidence:

        if step["status"] == "completed":
            findings.append({
                "step_id": step["step_id"],
                "objective": step["objective"],
                "sql": step.get("generated_sql"),
                "explanation": step.get("sql_explanation"),
                "results": step.get("results")
            })

        else:
            incomplete_steps.append({
                "step_id": step["step_id"],
                "objective": step["objective"],
                "status": step["status"],
                "reason": step.get("error")
            })

    completed = evidence_data["steps_completed"]
    failed = evidence_data["steps_failed"]
    not_attempted = evidence_data.get("steps_not_attempted", 0)

    return {
        "investigation_title": evidence_data["investigation_title"],
        "status": evidence_data["status"],
        "summary": (
            f"Investigation finished: "
            f"{completed} successful, "
            f"{failed} failed, "
            f"{not_attempted} not attempted."
        ),
        "steps_completed": completed,
        "steps_failed": failed,
        "steps_not_attempted": not_attempted,
        "findings": findings,
        "incomplete_steps": incomplete_steps,
        "limitations": [
            "Findings are based only on the available dataset.",
            "Statistical relationships do not independently establish causation."
        ],
        "reason": evidence_data.get("reason"),
        "generated_at": evidence_data.get("generated_at")
    }
