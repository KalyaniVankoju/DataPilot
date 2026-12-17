
import json
import os
import time
from pathlib import Path

from dotenv import load_dotenv
from google import genai
from google.genai import types
from google.genai.errors import APIError, ServerError
from pydantic import BaseModel, Field


# Load backend/.env
ENV_PATH = Path(__file__).resolve().parents[2] / ".env"
load_dotenv(ENV_PATH, override=True)

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.7-flash")

_client = None

# Retry only temporary server failures.
RETRYABLE_STATUS_CODES = {500, 502, 503, 504}
MAX_ATTEMPTS = 2
RETRY_DELAY = 2


class GeminiServiceError(Exception):
    def __init__(self, status_code: int, message: str):
        self.status_code = status_code
        self.message = message
        super().__init__(message)


class SQLGeneration(BaseModel):
    answerable: bool = Field(
        description="Whether the question can be answered using the supplied dataset"
    )

    sql: str = Field(
        description="One PostgreSQL SELECT query. Empty when answerable is false."
    )

    explanation: str = Field(
        description="Brief explanation of what the query calculates"
    )

    reason: str | None = Field(
        default=None,
        description="Reason the question cannot be answered, otherwise null"
    )


def get_client():
    """Create the Gemini client once and reuse it."""
    global _client

    if _client is None:
        print(f"DataPilot Gemini model: {MODEL}")

        api_key = os.getenv("GEMINI_API_KEY")

        if not api_key:
            raise RuntimeError(
                f"GEMINI_API_KEY is missing. Checked: {ENV_PATH}"
            )

        _client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(
                timeout=30000,
                retry_options=types.HttpRetryOptions(
                    attempts=1
                )
            )
        )

    return _client


def build_compact_schema(schema_context: dict) -> dict:
    """Keep only the schema information needed by Gemini."""
    return {
        "table": schema_context["table"],
        "columns": [
            {
                "name": column["name"],
                "data_type": column["data_type"],
                "semantic_type": column.get(
                    "semantic_type", "unknown"
                )
            }
            for column in schema_context["columns"]
        ]
    }


def generate_sql(
    question: str,
    schema_context: dict
) -> SQLGeneration:
    """Generate SQL after checking whether the question is answerable."""

    client = get_client()
    compact_schema = build_compact_schema(schema_context)

    prompt = f"""
You are the SQL generation engine for DataPilot, an autonomous AI data analyst.

Your first responsibility is to determine whether the user's question
can be answered using the supplied dataset schema.

ANSWERABILITY RULES:

A question is answerable only when the requested information can be
reasonably derived from the supplied dataset columns.

If the question requires information that is not present in the dataset,
do not invent columns, values, or information.

If answerable:
- Set answerable to true.
- Generate exactly one PostgreSQL SELECT query.
- Use only the supplied dataset table and columns.
- Provide a brief explanation.
- Set reason to null.

If not answerable:
- Set answerable to false.
- Set sql to an empty string.
- Set explanation to an empty string.
- Explain why the dataset cannot answer the question in reason.

STRICT SQL RULES:
1. Generate exactly one read-only SELECT statement when answerable.
2. Use only the supplied dataset table.
3. Use only columns in the supplied schema.
4. Never access system tables or external databases.
5. Never use __datapilot_row_id.
6. Never use dangerous or modifying functions.
7. Use PostgreSQL syntax.
8. Do not include Markdown code fences.

DATASET SCHEMA:
{json.dumps(compact_schema)}

USER QUESTION:
{question}
"""

    for attempt in range(MAX_ATTEMPTS):
        try:
            response = client.models.generate_content(
                model=MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json",
                    response_schema=SQLGeneration,
                    temperature=0
                )
            )

            if response.parsed is None:
                raise GeminiServiceError(
                    status_code=502,
                    message="Gemini did not return valid structured SQL."
                )

            return response.parsed

        except ServerError as exc:
            status = getattr(exc, "code", None)

            if status not in RETRYABLE_STATUS_CODES:
                raise GeminiServiceError(
                    status_code=502,
                    message="Gemini API server error."
                ) from exc

            if attempt == MAX_ATTEMPTS - 1:
                raise GeminiServiceError(
                    status_code=503,
                    message=(
                        f"Gemini is temporarily unavailable "
                        f"(HTTP {status}). Please try again later."
                    )
                ) from exc

            print(
                f"Gemini returned HTTP {status}. "
                f"Retrying in {RETRY_DELAY} seconds..."
            )

            time.sleep(RETRY_DELAY)

        except APIError as exc:
            status = getattr(exc, "code", None)

            if status == 429:
                raise GeminiServiceError(
                    status_code=429,
                    message=(
                        "Gemini API quota exceeded. "
                        "Please wait for the quota to reset."
                    )
                ) from exc

            raise GeminiServiceError(
                status_code=502,
                message="Gemini API request failed."
            ) from exc

    raise GeminiServiceError(
        status_code=503,
        message="Gemini is temporarily unavailable."
    )


def correct_sql(
    question: str,
    schema_context: dict,
    previous_sql: str,
    validation_error: str
) -> SQLGeneration:
    """Ask Gemini for one corrected SQL query."""

    client = get_client()
    compact_schema = build_compact_schema(schema_context)

    prompt = f"""
You are correcting a PostgreSQL query for DataPilot.

The previous SQL query failed validation.

First determine whether the original question can be answered
using the supplied dataset schema.

If answerable:
- Set answerable to true.
- Generate exactly one corrected PostgreSQL SELECT query.
- Use only the supplied dataset table and columns.
- Provide a brief explanation.
- Set reason to null.

If not answerable:
- Set answerable to false.
- Set sql to an empty string.
- Set explanation to an empty string.
- Explain the limitation in reason.

STRICT SQL RULES:
1. Generate exactly one read-only SELECT statement when answerable.
2. Use only the supplied dataset table.
3. Use only columns in the supplied schema.
4. Never access system tables or external databases.
5. Never use __datapilot_row_id.
6. Never use dangerous or modifying functions.
7. Use PostgreSQL syntax.
8. Do not include Markdown code fences.

DATASET SCHEMA:
{json.dumps(compact_schema)}

ORIGINAL QUESTION:
{question}

PREVIOUS SQL:
{previous_sql}

VALIDATION ERROR:
{validation_error}
"""

    try:
        response = client.models.generate_content(
            model=MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=SQLGeneration,
                temperature=0
            )
        )

        if response.parsed is None:
            raise GeminiServiceError(
                status_code=502,
                message="Gemini did not return valid corrected SQL."
            )

        return response.parsed

    except ServerError as exc:
        raise GeminiServiceError(
            status_code=503,
            message="Gemini is temporarily unavailable."
        ) from exc

    except APIError as exc:
        status = getattr(exc, "code", None)

        if status == 429:
            raise GeminiServiceError(
                status_code=429,
                message="Gemini API quota exceeded."
            ) from exc

        raise GeminiServiceError(
            status_code=502,
            message="Gemini SQL correction failed."
        ) from exc
