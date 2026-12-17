
from types import SimpleNamespace
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

import app.main as main_module
from app.dependencies import get_db
from app.services.gemini_service import GeminiServiceError


DATASET_ID = UUID("b3f2d4d8-aa53-423c-b844-5404bf838742")


@pytest.fixture
def client():
    def override_get_db():
        yield None

    main_module.app.dependency_overrides[get_db] = override_get_db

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
    message
):
    # Mock dataset retrieval: no database access.
    def mock_fetch_dataset(db, dataset_id):
        return SimpleNamespace(
            dataset_id=dataset_id,
            table_name=f"dataset_{dataset_id.hex}"
        )

    # Mock schema construction.
    def mock_build_schema_context(dataset):
        return {
            "table": dataset.table_name,
            "columns": [
                {
                    "name": "value",
                    "data_type": "integer"
                }
            ]
        }

    # Simulate a Gemini failure.
    def mock_generate_sql(question, schema_context):
        raise GeminiServiceError(
            status_code=status_code,
            message=message
        )

    monkeypatch.setattr(
        main_module,
        "fetch_dataset",
        mock_fetch_dataset
    )
    monkeypatch.setattr(
        main_module,
        "build_schema_context",
        mock_build_schema_context
    )
    monkeypatch.setattr(
        main_module,
        "generate_sql",
        mock_generate_sql
    )

    response = client.post(
        f"/datasets/{DATASET_ID}/ask",
        json={"question": "How many rows are there?"}
    )

    assert response.status_code == status_code
    assert response.json()["detail"] == message
