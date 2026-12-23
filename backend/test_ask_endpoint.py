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


@pytest.mark.parametrize(
    ("status_code", "message"),
    [
        (429, "Gemini API quota exceeded."),
        (503, "Gemini is temporarily unavailable."),
    ],
)
def test_ask_endpoint_gemini_errors(
    client,
    monkeypatch,
    status_code,
    message,
):
    def mock_fetch_dataset(db, dataset_id, user_id):
        return SimpleNamespace(
            dataset_id=dataset_id,
            table_name=f"dataset_{dataset_id.hex}",
        )

    def mock_build_schema_context(dataset):
        return {
            "table": dataset.table_name,
            "columns": [
                {
                    "name": "value",
                    "data_type": "integer",
                }
            ],
        }

    def mock_generate_sql(question, schema_context):
        raise GeminiServiceError(
            status_code=status_code,
            message=message,
        )

    monkeypatch.setattr(
        main_module,
        "fetch_dataset",
        mock_fetch_dataset,
    )

    monkeypatch.setattr(
        main_module,
        "build_schema_context",
        mock_build_schema_context,
    )

    monkeypatch.setattr(
        main_module,
        "generate_sql",
        mock_generate_sql,
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/ask",
        json={"question": "How many rows are there?"},
    )

    assert response.status_code == status_code
    assert response.json()["detail"] == message


def test_ask_endpoint_successful_sql_correction(client, monkeypatch):
    dataset = SimpleNamespace(
        dataset_id=DATASET_ID,
        table_name=f"dataset_{DATASET_ID.hex}",
    )

    schema = {
        "table": dataset.table_name,
        "columns": [
            {"name": "value", "data_type": "integer"}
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

    monkeypatch.setattr(
        main_module,
        "generate_sql",
        lambda question, schema_context: SimpleNamespace(
            answerable=True,
            reason=None,
            sql=f"SELECT wrong_column FROM {dataset.table_name}",
            explanation="Initial query",
        ),
    )

    correction_calls = []

    def mock_correct_sql(**kwargs):
        correction_calls.append(kwargs)

        return SimpleNamespace(
            answerable=True,
            reason=None,
            sql=f"SELECT value FROM {dataset.table_name}",
            explanation="Corrected query",
        )

    monkeypatch.setattr(
        main_module,
        "correct_sql",
        mock_correct_sql,
    )

    monkeypatch.setattr(
        main_module,
        "execute_read_only_query",
        lambda sql: {
            "columns": ["value"],
            "rows": [{"value": 10}],
            "row_count": 1,
        },
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/ask",
        json={"question": "Show the values"},
    )

    assert response.status_code == 200
    assert len(correction_calls) == 1
    assert response.json()["sql_explanation"] == "Corrected query"
    assert response.json()["results"]["rows"] == [{"value": 10}]
    assert response.json()["answerable"] is True
    assert response.json()["reason"] is None


def test_ask_endpoint_rejects_invalid_corrected_sql(client, monkeypatch):
    dataset = SimpleNamespace(
        dataset_id=DATASET_ID,
        table_name=f"dataset_{DATASET_ID.hex}",
    )

    schema = {
        "table": dataset.table_name,
        "columns": [
            {"name": "value", "data_type": "integer"}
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

    monkeypatch.setattr(
        main_module,
        "generate_sql",
        lambda question, schema_context: SimpleNamespace(
            answerable=True,
            reason=None,
            sql=f"SELECT wrong_column FROM {dataset.table_name}",
            explanation="Initial query",
        ),
    )

    monkeypatch.setattr(
        main_module,
        "correct_sql",
        lambda **kwargs: SimpleNamespace(
            answerable=True,
            reason=None,
            sql=f"SELECT another_wrong_column FROM {dataset.table_name}",
            explanation="Correction",
        ),
    )

    execution_calls = []

    monkeypatch.setattr(
        main_module,
        "execute_read_only_query",
        lambda sql: execution_calls.append(sql),
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/ask",
        json={"question": "Show the values"},
    )

    assert response.status_code == 422
    assert response.json()["detail"] == (
        "The corrected SQL failed validation"
    )
    assert execution_calls == []


def test_ask_endpoint_does_not_correct_unauthorized_table(
    client,
    monkeypatch,
):
    dataset = SimpleNamespace(
        dataset_id=DATASET_ID,
        table_name=f"dataset_{DATASET_ID.hex}",
    )

    schema = {
        "table": dataset.table_name,
        "columns": [
            {"name": "value", "data_type": "integer"}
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

    monkeypatch.setattr(
        main_module,
        "generate_sql",
        lambda question, schema_context: SimpleNamespace(
            answerable=True,
            reason=None,
            sql="SELECT value FROM unauthorized_table",
            explanation="Unauthorized query",
        ),
    )

    correction_calls = []

    monkeypatch.setattr(
        main_module,
        "correct_sql",
        lambda **kwargs: correction_calls.append(kwargs),
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/ask",
        json={"question": "Show the values"},
    )

    assert response.status_code == 422
    assert correction_calls == []


def test_ask_endpoint_returns_unanswerable_question(client, monkeypatch):
    dataset = SimpleNamespace(
        dataset_id=DATASET_ID,
        table_name=f"dataset_{DATASET_ID.hex}",
    )

    schema = {
        "table": dataset.table_name,
        "columns": [
            {"name": "value", "data_type": "integer"}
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

    monkeypatch.setattr(
        main_module,
        "generate_sql",
        lambda question, schema_context: SimpleNamespace(
            answerable=False,
            reason=(
                "The dataset does not contain information about weather."
            ),
            sql="",
            explanation="",
        ),
    )

    execution_calls = []

    monkeypatch.setattr(
        main_module,
        "execute_read_only_query",
        lambda sql: execution_calls.append(sql),
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/ask",
        json={"question": "What is the weather today?"},
    )

    assert response.status_code == 200
    assert response.json()["answerable"] is False
    assert "weather" in response.json()["reason"]
    assert response.json()["generated_sql"] is None
    assert response.json()["results"] is None
    assert execution_calls == []


def test_ask_endpoint_returns_unanswerable_after_correction(
    client,
    monkeypatch,
):
    dataset = SimpleNamespace(
        dataset_id=DATASET_ID,
        table_name=f"dataset_{DATASET_ID.hex}",
    )

    schema = {
        "table": dataset.table_name,
        "columns": [
            {"name": "value", "data_type": "integer"}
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

    monkeypatch.setattr(
        main_module,
        "generate_sql",
        lambda question, schema_context: SimpleNamespace(
            answerable=True,
            reason=None,
            sql=f"SELECT wrong_column FROM {dataset.table_name}",
            explanation="Initial query",
        ),
    )

    monkeypatch.setattr(
        main_module,
        "correct_sql",
        lambda **kwargs: SimpleNamespace(
            answerable=False,
            reason=(
                "The requested information is not available "
                "in this dataset."
            ),
            sql="",
            explanation="",
        ),
    )

    execution_calls = []

    monkeypatch.setattr(
        main_module,
        "execute_read_only_query",
        lambda sql: execution_calls.append(sql),
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/ask",
        json={
            "question": "Find information not present in the dataset"
        },
    )

    assert response.status_code == 200
    assert response.json()["answerable"] is False
    assert response.json()["generated_sql"] is None
    assert response.json()["results"] is None
    assert execution_calls == []