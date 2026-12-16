
import math
import re

import numpy as np
import pandas as pd


IDENTIFIER_PATTERN = re.compile(
    r"(^id$|_id$|^id_|identifier)",
    re.IGNORECASE
)

DATE_PATTERN = re.compile(
    r"(date|time|timestamp|_at$|_on$)",
    re.IGNORECASE
)


def is_identifier_column(column: str) -> bool:
    """Check whether a column name indicates an identifier."""
    return bool(IDENTIFIER_PATTERN.search(str(column)))


def is_datetime_column(df: pd.DataFrame, column: str) -> bool:
    """Identify datetime columns using dtype and column-name evidence."""

    series = df[column]

    if pd.api.types.is_datetime64_any_dtype(series):
        return True

    return bool(DATE_PATTERN.search(str(column)))


def find_candidate_keys(df: pd.DataFrame) -> list[dict]:
    """Find identifier columns containing unique, non-null values."""

    candidate_keys = []

    for column in df.columns:
        series = df[column]

        # Candidate keys should have identifier-like names.
        if not is_identifier_column(column):
            continue

        if len(series) == 0 or series.isna().any():
            continue

        unique_count = int(series.nunique())

        if unique_count == len(series):
            candidate_keys.append({
                "column": str(column),
                "unique_values": unique_count,
                "row_count": len(series),
                "evidence": (
                    "Identifier-like column with all values "
                    "unique and non-null."
                )
            })

    return candidate_keys


def find_potential_foreign_keys(
    df: pd.DataFrame,
    candidate_keys: list[dict]
) -> list[dict]:
    """Find identifier columns whose values are contained in a candidate key."""

    relationships = []

    for source_column in df.columns:

        if not is_identifier_column(source_column):
            continue

        source_values = set(df[source_column].dropna().unique())

        if len(source_values) < 2:
            continue

        for candidate in candidate_keys:
            target_column = candidate["column"]

            if source_column == target_column:
                continue

            target_values = set(
                df[target_column].dropna().unique()
            )

            if not target_values:
                continue

            matched_values = source_values.intersection(target_values)
            coverage = len(matched_values) / len(source_values)

            if coverage == 1.0:
                relationships.append({
                    "source_column": str(source_column),
                    "target_column": str(target_column),
                    "relationship_type": "potential_foreign_key",
                    "matched_values": len(matched_values),
                    "source_unique_values": len(source_values),
                    "coverage": round(coverage, 3),
                    "confidence": 0.9,
                    "evidence": (
                        "Every distinct source value exists in "
                        "the target candidate key."
                    )
                })

    return relationships


def find_numeric_correlations(
    df: pd.DataFrame,
    threshold: float = 0.7
) -> list[dict]:
    """Find strongly correlated numeric column pairs."""

    numeric_columns = [
        column
        for column in df.select_dtypes(include="number").columns
        if not is_identifier_column(column)
        and df[column].nunique() > 1
    ]

    relationships = []

    for i, first_column in enumerate(numeric_columns):
        for second_column in numeric_columns[i + 1:]:
            pair = df[[first_column, second_column]].dropna()

            if len(pair) < 3:
                continue

            correlation = pair[first_column].corr(
                pair[second_column],
                method="pearson"
            )

            if pd.isna(correlation):
                continue

            if abs(correlation) >= threshold:
                relationships.append({
                    "column_1": str(first_column),
                    "column_2": str(second_column),
                    "relationship_type": "numeric_correlation",
                    "correlation": round(float(correlation), 4),
                    "sample_size": len(pair),
                    "confidence": round(abs(float(correlation)), 4),
                    "evidence": (
                        "Strong Pearson correlation in the observed rows."
                    )
                })

    return relationships


def calculate_cramers_v(
    first: pd.Series,
    second: pd.Series
) -> float | None:
    """Calculate Cramer's V for two categorical columns."""

    pair = pd.DataFrame({
        "first": first,
        "second": second
    }).dropna()

    if len(pair) < 5:
        return None

    table = pd.crosstab(pair["first"], pair["second"])

    rows, columns = table.shape

    if rows < 2 or columns < 2:
        return None

    if rows > 20 or columns > 20:
        return None

    observed = table.to_numpy(dtype=float)
    total = observed.sum()

    if total == 0:
        return None

    row_totals = observed.sum(axis=1)
    column_totals = observed.sum(axis=0)

    expected = np.outer(row_totals, column_totals) / total

    chi_square = np.sum(
        ((observed - expected) ** 2) / expected
    )

    denominator = total * min(rows - 1, columns - 1)

    if denominator <= 0:
        return None

    return math.sqrt(float(chi_square / denominator))


def find_categorical_associations(
    df: pd.DataFrame,
    threshold: float = 0.5
) -> list[dict]:
    """Find associations between categorical, non-datetime columns."""

    categorical_columns = [
        column
        for column in df.select_dtypes(
            include=["object", "str", "category", "bool"]
        ).columns
        if 1 < df[column].nunique() <= 20
        and not is_identifier_column(column)
        and not is_datetime_column(df, column)
    ]

    relationships = []

    for i, first_column in enumerate(categorical_columns):
        for second_column in categorical_columns[i + 1:]:
            pair = df[[first_column, second_column]].dropna()

            if len(pair) < 5:
                continue

            association = calculate_cramers_v(
                pair[first_column],
                pair[second_column]
            )

            if association is None or association < threshold:
                continue

            relationships.append({
                "column_1": str(first_column),
                "column_2": str(second_column),
                "relationship_type": "categorical_association",
                "cramers_v": round(association, 4),
                "sample_size": len(pair),
                "confidence": round(association, 4),
                "evidence": (
                    "Strong categorical association based on Cramer's V."
                )
            })

    return relationships


def analyze_relationships(df: pd.DataFrame) -> dict:
    """Analyze potential relationships within a dataset."""

    candidate_keys = find_candidate_keys(df)

    potential_foreign_keys = find_potential_foreign_keys(
        df,
        candidate_keys
    )

    numeric_correlations = find_numeric_correlations(df)

    categorical_associations = find_categorical_associations(df)

    return {
        "candidate_keys": candidate_keys,
        "potential_foreign_keys": potential_foreign_keys,
        "numeric_correlations": numeric_correlations,
        "categorical_associations": categorical_associations
    }
