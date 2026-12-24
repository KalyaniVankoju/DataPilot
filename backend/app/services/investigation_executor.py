import logging
from app.services.groq_service import (
    generate_sql,
    correct_sql,
    GroqServiceError,
)
from app.services.sql_validator import (
    validate_sql,
    SQLCorrectionError,
)
from app.services.query_executor import execute_read_only_query

MAX_INVESTIGATION_STEPS = 5


def execute_investigation(
    plan, schema_context: dict, expected_table: str, allowed_columns: set[str]
) -> dict:
    """
    Execute the analytical objectives in an investigation plan.

    Every generated SQL query passes through validation before read-only execution.
    """
    if not plan.answerable:
        return {
            "status": "unanswerable",
            "investigation_title": plan.investigation_title,
            "steps_completed": 0,
            "steps_failed": 0,
            "steps_not_attempted": 0,
            "evidence": [],
            "reason": plan.reason,
        }

    steps = plan.steps
    if not steps or len(steps) > MAX_INVESTIGATION_STEPS:
        raise ValueError("Invalid investigation plan")

    evidence = []
    steps_failed = 0
    steps_not_attempted = 0

    for index, step in enumerate(steps):
        step_result = {
            "step_id": step.step_id,
            "objective": step.objective,
            "status": "failed",
            "generated_sql": None,
            "sql_explanation": None,
            "results": None,
            "error": None,
        }

        try:
            # 1. Generate SQL for this analytical objective.
            generated = generate_sql(
                question=step.objective,
                schema_context=schema_context,
            )

            if not generated.answerable:
                step_result["error"] = generated.reason
                steps_failed += 1
                evidence.append(step_result)
                continue

            # 2. Validate the generated SQL.
            try:
                safe_sql = validate_sql(
                    sql=generated.sql,
                    expected_table=expected_table,
                    allowed_columns=allowed_columns,
                )
            except SQLCorrectionError as validation_error:
                # Allow exactly one correction attempt.
                corrected = correct_sql(
                    question=step.objective,
                    schema_context=schema_context,
                    previous_sql=generated.sql,
                    validation_error=str(validation_error),
                )

                if not corrected.answerable:
                    raise ValueError(
                        corrected.reason or "The corrected question is unanswerable."
                    )

                safe_sql = validate_sql(
                    sql=corrected.sql,
                    expected_table=expected_table,
                    allowed_columns=allowed_columns,
                )
                generated = corrected

            # 3. Execute only validated SQL.
            results = execute_read_only_query(safe_sql)

            # 4. Preserve the evidence.
            step_result.update(
                {
                    "status": "completed",
                    "generated_sql": safe_sql,
                    "sql_explanation": generated.explanation,
                    "results": results,
                }
            )
            evidence.append(step_result)

        except GroqServiceError as exc:
            step_result["error"] = exc.message
            steps_failed += 1
            evidence.append(step_result)
            logging.warning(
                "Investigation stopped at step %s due to Groq failure",
                step.step_id,
            )

            remaining_steps = steps[index + 1 :]
            for remaining_step in remaining_steps:
                evidence.append(
                    {
                        "step_id": remaining_step.step_id,
                        "objective": remaining_step.objective,
                        "status": "not_attempted",
                        "generated_sql": None,
                        "sql_explanation": None,
                        "results": None,
                        "error": "Previous Groq service failure",
                    }
                )
            steps_not_attempted += len(remaining_steps)
            break

        except Exception as exc:
            logging.warning(
                "Investigation step %s failed: %s",
                step.step_id,
                exc,
            )
            step_result["error"] = str(exc)
            steps_failed += 1
            evidence.append(step_result)

    steps_completed = sum(
        item["status"] == "completed" for item in evidence
    )

    if steps_failed == 0 and steps_not_attempted == 0:
        status = "completed"
    elif steps_completed > 0:
        status = "partially_completed"
    else:
        status = "failed"

    return {
        "status": status,
        "investigation_title": plan.investigation_title,
        "steps_completed": steps_completed,
        "steps_failed": steps_failed,
        "steps_not_attempted": steps_not_attempted,
        "evidence": evidence,
        "reason": None,
    }
