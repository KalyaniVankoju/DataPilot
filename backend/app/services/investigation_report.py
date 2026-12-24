from app.services.groq_service import GroqServiceError

from app.services.investigation_interpreter import (
    interpret_investigation
)


def generate_investigation_report(evidence_data: dict) -> dict:
    """
    Generate a structured investigation report and
    interpret completed evidence using Groq.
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
                "results": step.get("results"),

                # AI interpretation fields
                "title": None,
                "interpretation": None,
                "significance": None,
                "limitations": []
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
    not_attempted = evidence_data.get(
        "steps_not_attempted", 0
    )

    executive_summary = None
    interpretation_status = "not_attempted"

    limitations = [
        "Findings are based only on the available dataset.",
        (
            "Statistical relationships do not independently "
            "establish causation."
        )
    ]

    # Interpret only successfully completed steps.
    if findings:
        try:
            ai_report = interpret_investigation(
                evidence_data
            )

            executive_summary = ai_report.executive_summary

            interpreted_findings = {
                finding.step_id: finding
                for finding in ai_report.findings
            }

            for finding in findings:
                interpretation = interpreted_findings.get(
                    finding["step_id"]
                )

                if interpretation is None:
                    continue

                finding["title"] = interpretation.title
                finding["interpretation"] = (
                    interpretation.interpretation
                )
                finding["significance"] = (
                    interpretation.significance
                )
                finding["limitations"] = (
                    interpretation.limitations
                )

            limitations.extend(ai_report.limitations)

            interpretation_status = "completed"

        except GroqServiceError as exc:
            interpretation_status = "failed"

            print(
                "Investigation interpretation failed: "
                f"{exc.message}"
            )

            limitations.append(
                "AI interpretation is currently unavailable. "
                "Executed query results remain available."
            )

    return {
        "investigation_title": (
            evidence_data["investigation_title"]
        ),
        "status": evidence_data["status"],
        "summary": (
            f"Investigation finished: "
            f"{completed} successful, "
            f"{failed} failed, "
            f"{not_attempted} not attempted."
        ),
        "executive_summary": executive_summary,
        "interpretation_status": interpretation_status,
        "steps_completed": completed,
        "steps_failed": failed,
        "steps_not_attempted": not_attempted,
        "findings": findings,
        "incomplete_steps": incomplete_steps,
        "limitations": limitations,
        "reason": evidence_data.get("reason"),
        "generated_at": evidence_data.get("generated_at")
    }