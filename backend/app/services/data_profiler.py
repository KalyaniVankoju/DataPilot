
import math
import re

import numpy as np
import pandas as pd
from app.services.schema_analyzer import analyze_relationships

IDENTIFIER_PATTERN = re.compile(
    r"(^id$|_id$|^id_|identifier|customer.?number|account.?number)",
    re.IGNORECASE
)

DATE_PATTERN = re.compile(
    r"(date|time|timestamp|_at$|_on$)",
    re.IGNORECASE
)


def make_json_safe(value):
    """Convert Pandas/NumPy values into JSON-compatible Python values."""

    if isinstance(value, dict):
        return {
            str(key): make_json_safe(item)
            for key, item in value.items()
        }

    if isinstance(value, (list, tuple)):
        return [make_json_safe(item) for item in value]

    if isinstance(value, np.integer):
        return int(value)

    if isinstance(value, np.floating):
        value = float(value)

    if isinstance(value, float):
        return value if math.isfinite(value) else None

    if isinstance(value, np.bool_):
        return bool(value)

    if pd.isna(value):
        return None

    return value


def detect_semantic_type(series: pd.Series, column_name: str):
    """Infer the semantic meaning of a column."""

    name = str(column_name)
    non_null = series.dropna()
    total = len(non_null)

    if total == 0:
        return "unknown", 0.0

    # Identifier detection takes priority over numeric detection.
    if IDENTIFIER_PATTERN.search(name):
        return "identifier", 0.95

    # Detect datetime columns.
    if DATE_PATTERN.search(name):
        converted = pd.to_datetime(non_null, errors="coerce")
        confidence = float(converted.notna().mean())
        if confidence >= 0.8:
            return "datetime", confidence

    # Detect actual datetime dtypes.
    if pd.api.types.is_datetime64_any_dtype(series):
        return "datetime", 1.0

    # Numeric columns.
    if pd.api.types.is_numeric_dtype(series):
        unique_ratio = non_null.nunique() / total

        if non_null.nunique() <= 10 and unique_ratio <= 0.2:
            return "categorical", 0.85

        return "numeric", 0.95

    # Attempt datetime inference for object/string columns.
    if pd.api.types.is_string_dtype(series) or series.dtype == object:
        converted = pd.to_datetime(
            non_null,
            errors="coerce",
            format="mixed"
        )

        date_confidence = float(converted.notna().mean())

        if date_confidence >= 0.8 and DATE_PATTERN.search(name):
            return "datetime", date_confidence

        unique_ratio = non_null.nunique() / total

        # Small number of repeated values usually indicates categories.
        if non_null.nunique() <= 20 and (
    unique_ratio <= 0.8 or total >= 20
):
            return "categorical", 0.9
        # High-cardinality strings are likely descriptive text.
        return "text", 0.85

    return "unknown", 0.5


def analyze_column(series: pd.Series, column_name: str):
    """Generate intelligence for one dataset column."""

    total_rows = len(series)
    missing_count = int(series.isna().sum())
    unique_count = int(series.nunique())

    missing_percentage = (
        (missing_count / total_rows) * 100
        if total_rows else 0.0
    )

    semantic_type, confidence = detect_semantic_type(
        series,
        column_name
    )

    if semantic_type == "identifier":
        role = "identifier"
    elif semantic_type == "numeric":
        role = "measure"
    elif semantic_type == "datetime":
        role = "temporal_dimension"
    elif semantic_type == "categorical":
        role = "dimension"
    elif semantic_type == "text":
        role = "descriptive"
    else:
        role = "unknown"

    quality_issues = []

    if missing_percentage > 50:
        quality_issues.append("high_missing_values")

    if unique_count <= 1 and total_rows > 0:
        quality_issues.append("constant_column")

    if missing_count == total_rows and total_rows > 0:
        quality_issues.append("entirely_missing")

    return {
        "name": str(column_name),
        "original_dtype": str(series.dtype),
        "semantic_type": semantic_type,
        "role": role,
        "unique_values": unique_count,
        "missing_values": missing_count,
        "missing_percentage": round(missing_percentage, 2),
        "confidence": round(confidence, 2),
        "quality_issues": quality_issues
    }


def profile_dataset(df: pd.DataFrame):
    """Generate statistical and semantic intelligence for a dataset."""

    columns = {
        str(column): analyze_column(df[column], str(column))
        for column in df.columns
    }

    profile = {
        "rows": len(df),
        "columns": len(df.columns),
        "column_names": df.columns.tolist(),
        "data_types": df.dtypes.astype(str).to_dict(),
        "missing_values": df.isnull().sum().to_dict(),
        "duplicate_rows": int(df.duplicated().sum()),
        "statistics": df.describe().to_dict(),
        "schema_intelligence": {
            "columns": columns,
            "summary": {
                "numeric_columns": sum(
                    item["semantic_type"] == "numeric"
                    for item in columns.values()
                ),
                "categorical_columns": sum(
                    item["semantic_type"] == "categorical"
                    for item in columns.values()
                ),
                "datetime_columns": sum(
                    item["semantic_type"] == "datetime"
                    for item in columns.values()
                ),
                "identifier_columns": sum(
                    item["semantic_type"] == "identifier"
                    for item in columns.values()
                ),
                "text_columns": sum(
                    item["semantic_type"] == "text"
                    for item in columns.values()
                )
            },
            
            "relationships": analyze_relationships(df),
        }
    }

    return make_json_safe(profile)
