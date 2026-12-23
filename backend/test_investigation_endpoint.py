from types import SimpleNamespace
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

import app.main as main_module
from app.dependencies import get_current_user, get_db
from app.services.gemini_service import GeminiServiceError


DATASET_ID = UUID("b3f2d4d8-aa53-423c-b844-5404bf838742")


@pytest.fixture
def client():
    mock_user = SimpleNamespace(
        user_id=UUID("11111111-1111-4111-8111-111111111111"),
        username="test_user",
        email="test@example.com",
        is_active=True,
    )

    def override_get_db():
        yield None

    def override_get_current_user():
        return mock_user

    main_module.app.dependency_overrides[get_db] = override_get_db
    main_module.app.dependency_overrides[get_current_user] = (
        override_get_current_user
    )

    with TestClient(main_module.app) as test_client:
        yield test_client

    main_module.app.dependency_overrides.clear()


def setup_dataset(monkeypatch):
    dataset = SimpleNamespace(
        dataset_id=DATASET_ID,
        table_name=f"dataset_{DATASET_ID.hex}",
    )

    schema = {
        "table": dataset.table_name,
        "columns": [
            {"name": "Profit", "data_type": "double precision"}
        ],
    }

    monkeypatch.setattr(
        main_module,
        "fetch_dataset",
        lambda db, dataset_id, user_id: dataset,
    )

    monkeypatch.setattr(
        main_module,
        "build_schema_context",
        lambda dataset: schema,
    )

    return dataset, schema


def test_investigation_endpoint_success(client, monkeypatch):
    setup_dataset(monkeypatch)

    plan = SimpleNamespace(
        answerable=True,
        investigation_title="Profitability Analysis",
        steps=[
            SimpleNamespace(
                step_id=1,
                objective="Calculate average profit",
            )
        ],
        reason=None,
    )

    monkeypatch.setattr(
        main_module,
        "create_investigation_plan",
        lambda question, schema_context: plan,
    )

    monkeypatch.setattr(
        main_module,
        "execute_investigation",
        lambda **kwargs: {
            "status": "completed",
            "investigation_title": "Profitability Analysis",
            "steps_completed": 1,
            "steps_failed": 0,
            "evidence": [
                {
                    "step_id": 1,
                    "objective": "Calculate average profit",
                    "status": "completed",
                    "generated_sql": "SELECT AVG(Profit)",
                    "sql_explanation": "Calculates average profit",
                    "results": {
                        "columns": ["avg"],
                        "rows": [{"avg": 100}],
                        "row_count": 1,
                    },
                    "error": None,
                }
            ],
            "reason": None,
        },
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/investigate",
        json={"question": "Investigate startup profitability"},
    )

    assert response.status_code == 200

    data = response.json()

    assert data["dataset_id"] == str(DATASET_ID)
    assert data["investigation"]["status"] == "completed"
    assert len(data["investigation"]["findings"]) == 1
    assert (
        data["investigation"]["findings"][0]["results"]["rows"][0]["avg"]
        == 100
    )


def test_investigation_endpoint_dataset_not_found(client, monkeypatch):
    monkeypatch.setattr(
        main_module,
        "fetch_dataset",
        lambda db, dataset_id, user_id: None,
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/investigate",
        json={"question": "Investigate profitability"},
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Dataset not found"


@pytest.mark.parametrize(
    ("status_code", "message"),
    [
        (429, "Gemini quota exceeded"),
        (503, "Gemini temporarily unavailable"),
    ],
)
def test_investigation_endpoint_gemini_errors(
    client,
    monkeypatch,
    status_code,
    message,
):
    setup_dataset(monkeypatch)

    def mock_create_plan(question, schema_context):
        raise GeminiServiceError(status_code, message)

    monkeypatch.setattr(
        main_module,
        "create_investigation_plan",
        mock_create_plan,
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/investigate",
        json={"question": "Investigate profitability"},
    )

    assert response.status_code == status_code
    assert response.json()["detail"] == message


def test_investigation_endpoint_unanswerable(client, monkeypatch):
    setup_dataset(monkeypatch)

    plan = SimpleNamespace(
        answerable=False,
        investigation_title="Unavailable Analysis",
        steps=[],
        reason="The dataset cannot answer this question.",
    )

    monkeypatch.setattr(
        main_module,
        "create_investigation_plan",
        lambda question, schema_context: plan,
    )

    monkeypatch.setattr(
        main_module,
        "execute_investigation",
        lambda **kwargs: {
            "status": "unanswerable",
            "investigation_title": "Unavailable Analysis",
            "steps_completed": 0,
            "steps_failed": 0,
            "evidence": [],
            "reason": plan.reason,
        },
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/investigate",
        json={"question": "Find weather information"},
    )

    assert response.status_code == 200

    report = response.json()["investigation"]

    assert report["status"] == "unanswerable"
    assert report["findings"] == []
    assert report["reason"] == plan.reason
