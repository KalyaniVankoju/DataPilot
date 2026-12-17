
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


class SQLGeneration(BaseModel):
    sql: str = Field(
        description="One PostgreSQL SELECT query"
    )
    explanation: str = Field(
        description="Brief explanation of what the query calculates"
    )


def generate_sql(
    question: str,
    schema_context: dict
) -> SQLGeneration:

    client = get_client()

    compact_schema = {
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

    prompt = f"""
You are the SQL generation engine for DataPilot.

Generate exactly one PostgreSQL SELECT query that answers
the user's question using the supplied dataset.

Rules:
1. Use only the supplied dataset table.
2. Use only columns present in the supplied schema.
3. Never invent table names or column names.
4. Generate only read-only SELECT statements.
5. Do not access system tables or external databases.
6. Do not use __datapilot_row_id.
7. Use PostgreSQL syntax.
8. If the question cannot be answered from the schema,
   explain the limitation instead of inventing columns.
9. Do not include Markdown code fences.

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
                raise ValueError(
                    "Gemini did not return valid structured SQL"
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

def correct_sql(
    question: str,
    schema_context: dict,
    previous_sql: str,
    validation_error: str
) -> SQLGeneration:
    """Ask Gemini for one corrected SQL query."""

    client = get_client()

    compact_schema = {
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

    prompt = f"""
You are correcting a PostgreSQL query for DataPilot.

The previous SQL query failed validation.

Generate a corrected query that answers the original question.

STRICT RULES:
1. Generate exactly one SELECT statement.
2. Use only the supplied dataset table.
3. Use only columns in the supplied schema.
4. Never access system tables or external databases.
5. Never use __datapilot_row_id.
6. Do not use dangerous or modifying functions.
7. Use PostgreSQL syntax.
8. Do not use Markdown code fences.
9. If the question cannot be answered using the schema,
   explain the limitation.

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
