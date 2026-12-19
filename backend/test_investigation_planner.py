
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from app.services import investigation_planner as planner
from app.services.gemini_service import GeminiServiceError


SCHEMA = {
    "table": "dataset_test",
    "columns": [
        {"name": "R&D Spend", "data_type": "double precision"},
        {"name": "Marketing Spend", "data_type": "double precision"},
        {"name": "Profit", "data_type": "double precision"},
        {"name": "State", "data_type": "text"}
    ]
}


def mock_client(parsed):
    return SimpleNamespace(
        models=SimpleNamespace(
            generate_content=lambda **kwargs: SimpleNamespace(
                parsed=parsed
            )
        )
    )


def test_create_valid_investigation_plan(monkeypatch):
    expected_plan = planner.InvestigationPlan(
        answerable=True,
        investigation_title="Startup Profitability Analysis",
        steps=[
            planner.InvestigationStep(
                step_id=1,
                objective="Calculate average startup profit"
            ),
            planner.InvestigationStep(
                step_id=2,
                objective="Analyze R&D spending against profit"
            )
        ],
        reason=None
    )

    monkeypatch.setattr(
        planner,
        "get_client",
        lambda: mock_client(expected_plan)
    )

    result = planner.create_investigation_plan(
        question="What factors are associated with startup profitability?",
        schema_context=SCHEMA
    )

    assert result.answerable is True
    assert len(result.steps) == 2
    assert result.investigation_title == "Startup Profitability Analysis"


def test_create_unanswerable_investigation_plan(monkeypatch):
    expected_plan = planner.InvestigationPlan(
        answerable=False,
        investigation_title="Unanswerable Question",
        steps=[],
        reason="The dataset does not contain employee salary information."
    )

    monkeypatch.setattr(
        planner,
        "get_client",
        lambda: mock_client(expected_plan)
    )

    result = planner.create_investigation_plan(
        question="What is the average employee salary?",
        schema_context=SCHEMA
    )

    assert result.answerable is False
    assert result.steps == []
    assert result.reason is not None


def test_reject_more_than_five_steps():
    with pytest.raises(ValidationError):
        planner.InvestigationPlan.model_validate({
            "answerable": True,
            "investigation_title": "Too Many Steps",
            "steps": [
                {
                    "step_id": i,
                    "objective": f"Analyze objective number {i}"
                }
                for i in range(1, 7)
            ],
            "reason": None
        })


def test_reject_empty_answerable_plan(monkeypatch):
    empty_plan = planner.InvestigationPlan(
        answerable=True,
        investigation_title="Empty Investigation",
        steps=[],
        reason=None
    )

    monkeypatch.setattr(
        planner,
        "get_client",
        lambda: mock_client(empty_plan)
    )

    with pytest.raises(GeminiServiceError):
        planner.create_investigation_plan(
            question="Analyze startup profitability",
            schema_context=SCHEMA
        )


def test_reject_steps_for_unanswerable_question(monkeypatch):
    invalid_plan = planner.InvestigationPlan(
        answerable=False,
        investigation_title="Invalid Investigation",
        steps=[
            planner.InvestigationStep(
                step_id=1,
                objective="Calculate startup profit"
            )
        ],
        reason="Insufficient information"
    )

    monkeypatch.setattr(
        planner,
        "get_client",
        lambda: mock_client(invalid_plan)
    )

    with pytest.raises(GeminiServiceError):
        planner.create_investigation_plan(
            question="Analyze startup profitability",
            schema_context=SCHEMA
        )


def test_reject_invalid_step_id():
    with pytest.raises(ValidationError):
        planner.InvestigationStep(
            step_id=6,
            objective="Analyze startup profitability"
        )


def test_reject_duplicate_step_ids():
    with pytest.raises(ValidationError):
        planner.InvestigationPlan(
            answerable=True,
            investigation_title="Duplicate Steps",
            steps=[
                planner.InvestigationStep(
                    step_id=1,
                    objective="Calculate average startup profit"
                ),
                planner.InvestigationStep(
                    step_id=1,
                    objective="Analyze startup revenue"
                )
            ],
            reason=None
        )


def test_reject_non_sequential_step_ids():
    with pytest.raises(ValidationError):
        planner.InvestigationPlan(
            answerable=True,
            investigation_title="Missing Step ID",
            steps=[
                planner.InvestigationStep(
                    step_id=1,
                    objective="Calculate average startup profit"
                ),
                planner.InvestigationStep(
                    step_id=3,
                    objective="Analyze startup revenue"
                )
            ],
            reason=None
        )


def test_reject_out_of_order_step_ids():
    with pytest.raises(ValidationError):
        planner.InvestigationPlan(
            answerable=True,
            investigation_title="Out Of Order Steps",
            steps=[
                planner.InvestigationStep(
                    step_id=2,
                    objective="Calculate average startup profit"
                ),
                planner.InvestigationStep(
                    step_id=1,
                    objective="Analyze startup revenue"
                )
            ],
            reason=None
        )
