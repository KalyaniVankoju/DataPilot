
import pytest
from types import SimpleNamespace
from unittest.mock import MagicMock

from google.genai.errors import APIError, ServerError

from app.services import gemini_service
from app.services.gemini_service import (
    GeminiServiceError,
    ResultInterpretation,
    interpret_results
)


@pytest.fixture
def mock_client(monkeypatch):
    client = MagicMock()
    monkeypatch.setattr(
        gemini_service,
        "get_client",
        lambda: client
    )
    return client


@pytest.fixture
def sample_results():
    return {
        "columns": ["department", "employee_count"],
        "rows": [
            {"department": "Engineering", "employee_count": 12},
            {"department": "HR", "employee_count": 5}
        ],
        "row_count": 2
    }


def test_interpret_results_success(
    mock_client,
    sample_results
):
    expected = ResultInterpretation(
        answer="Engineering has 12 employees.",
        key_insights=["Engineering has more employees than HR."]
    )

    mock_client.models.generate_content.return_value = SimpleNamespace(
        parsed=expected
    )

    result = interpret_results(
        question="Which department has more employees?",
        sql_explanation="Counts employees by department.",
        results=sample_results
    )

    assert result == expected
    mock_client.models.generate_content.assert_called_once()


def test_interpret_results_empty_results(
    mock_client
):
    results = {
        "columns": ["department"],
        "rows": [],
        "row_count": 0
    }

    expected = ResultInterpretation(
        answer="The query returned no matching rows.",
        key_insights=[]
    )

    mock_client.models.generate_content.return_value = SimpleNamespace(
        parsed=expected
    )

    result = interpret_results(
        question="Find employees in an unknown department.",
        sql_explanation="Filters employees by department.",
        results=results
    )

    assert result == expected


def test_interpret_results_limits_rows_to_100(
    mock_client
):
    rows = [
        {"employee_id": index}
        for index in range(150)
    ]

    results = {
        "columns": ["employee_id"],
        "rows": rows,
        "row_count": 150
    }

    expected = ResultInterpretation(
        answer="The query returned 150 rows.",
        key_insights=[]
    )

    mock_client.models.generate_content.return_value = SimpleNamespace(
        parsed=expected
    )

    interpret_results(
        question="Show employee IDs.",
        sql_explanation="Returns employee IDs.",
        results=results
    )

    call_args = (
        mock_client.models.generate_content.call_args
    )

    prompt = call_args.kwargs["contents"]

    assert '"rows_included": 100' in prompt
    assert '"truncated": true' in prompt
    assert '"row_count": 150' in prompt


def test_interpret_results_quota_error(
    mock_client,
    sample_results
):
    mock_client.models.generate_content.side_effect = APIError(
        429,
        {"error": {"message": "Quota exceeded"}}
    )

    with pytest.raises(GeminiServiceError) as exc:
        interpret_results(
            "Count employees.",
            "Counts employees.",
            sample_results
        )

    assert exc.value.status_code == 429


def test_interpret_results_server_error(
    mock_client,
    sample_results
):
    mock_client.models.generate_content.side_effect = ServerError(
        503,
        {"error": {"message": "Service unavailable"}}
    )

    with pytest.raises(GeminiServiceError) as exc:
        interpret_results(
            "Count employees.",
            "Counts employees.",
            sample_results
        )

    assert exc.value.status_code == 503


def test_interpret_results_missing_parsed_response(
    mock_client,
    sample_results
):
    mock_client.models.generate_content.return_value = SimpleNamespace(
        parsed=None
    )

    with pytest.raises(GeminiServiceError) as exc:
        interpret_results(
            "Count employees.",
            "Counts employees.",
            sample_results
        )

    assert exc.value.status_code == 502
