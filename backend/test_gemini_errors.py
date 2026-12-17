
from app.services.gemini_service import GeminiServiceError


def test_gemini_503_error():
    error = GeminiServiceError(
        status_code=503,
        message="Gemini temporarily unavailable"
    )

    assert error.status_code == 503


def test_gemini_429_error():
    error = GeminiServiceError(
        status_code=429,
        message="Gemini quota exceeded"
    )

    assert error.status_code == 429
