from unittest.mock import MagicMock, patch

from google.genai.errors import ServerError

from app.services.gemini_service import (
    generate_sql,
    GeminiServiceError
)
import pytest


def test_gemini_504_becomes_503():
    mock_client = MagicMock()

    mock_client.models.generate_content.side_effect = ServerError(
        504,
        {"error": {"message": "Deadline expired"}}
    )

    with patch(
        "app.services.gemini_service.get_client",
        return_value=mock_client
    ), patch("app.services.gemini_service.time.sleep"):

        with pytest.raises(GeminiServiceError) as exc_info:
            generate_sql(
                question="How many rows?",
                schema_context={
                    "table": "dataset_12345678901234567890123456789012",
                    "columns": []
                }
            )

    assert exc_info.value.status_code == 503