from types import SimpleNamespace
from uuid import UUID

import pytest
from fastapi.testclient import TestClient

import app.main as main_module
from app.dependencies import get_current_user, get_db


DATASET_ID = UUID("4137c492-f07f-4e35-b79c-84a4082492d0")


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


def test_quality_endpoint_success(client, monkeypatch):
    expected_report = {
        "overview": {
            "total_rows": 150,
            "total_columns": 5,
            "total_missing_values": 0,
            "duplicate_rows": 3,
            "columns_with_missing_values": 0,
            "constant_columns": 0,
            "columns_with_outliers": 1,
        },
        "missing_values": [],
        "duplicate_rows": 3,
        "constant_columns": [],
        "outliers": [
            {
                "column": "column_2",
                "outlier_count": 4,
                "lower_bound": 2.05,
                "upper_bound": 4.05,
            }
        ],
    }

    monkeypatch.setattr(
        main_module,
        "analyze_dataset_quality",
        lambda db, dataset_id, user_id: expected_report,
    )

    response = client.get(
        f"/datasets/{DATASET_ID}/quality"
    )

    assert response.status_code == 200
    assert response.json()["dataset_id"] == str(DATASET_ID)
    assert response.json()["quality_report"] == expected_report


def test_quality_endpoint_dataset_not_found(client, monkeypatch):
    monkeypatch.setattr(
        main_module,
        "analyze_dataset_quality",
        lambda db, dataset_id, user_id: None,
    )

    response = client.get(
        f"/datasets/{DATASET_ID}/quality"
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Dataset not found"


def test_quality_endpoint_handles_invalid_table(client, monkeypatch):
    def mock_analyze_dataset_quality(db, dataset_id, user_id):
        raise ValueError("Invalid dataset table name")

    monkeypatch.setattr(
        main_module,
        "analyze_dataset_quality",
        mock_analyze_dataset_quality,
    )

    response = client.get(
        f"/datasets/{DATASET_ID}/quality"
    )

    assert response.status_code == 400
    assert response.json()["detail"] == "Invalid dataset table name"


def test_quality_endpoint_handles_internal_error(client, monkeypatch):
    def mock_analyze_dataset_quality(db, dataset_id, user_id):
        raise RuntimeError("Database failure")

    monkeypatch.setattr(
        main_module,
        "analyze_dataset_quality",
        mock_analyze_dataset_quality,
    )

    response = client.get(
        f"/datasets/{DATASET_ID}/quality"
    )

    assert response.status_code == 500
    assert response.json()["detail"] == (
        "An internal error occurred during quality analysis"
    )