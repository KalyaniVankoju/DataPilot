
import pandas as pd

from app.services.data_profiler import (
    detect_semantic_type,
    make_json_safe
)
from app.services.schema_analyzer import analyze_relationships


def analyze_numeric_column(
    series: pd.Series,
    column_name: str
) -> dict:
    """Calculate descriptive statistics and distribution metrics."""

    values = pd.to_numeric(
        series,
        errors="coerce"
    ).dropna()

    result = {
        "column": str(column_name),
        "observations": int(len(values)),
        "missing_values": int(series.isna().sum()),
        "statistics": {},
        "distribution": {},
        "outlier_analysis": {}
    }

    if values.empty:
        result["status"] = "insufficient_data"
        return result

    q1 = values.quantile(0.25)
    q3 = values.quantile(0.75)
    iqr = q3 - q1

    lower_bound = q1 - 1.5 * iqr
    upper_bound = q3 + 1.5 * iqr

    outliers = values[
        (values < lower_bound) |
        (values > upper_bound)
    ]

    result["statistics"] = {
        "mean": float(values.mean()),
        "median": float(values.median()),
        "standard_deviation": (
            float(values.std())
            if len(values) > 1 else None
        ),
        "variance": (
            float(values.var())
            if len(values) > 1 else None
        ),
        "minimum": float(values.min()),
        "maximum": float(values.max()),
        "q1": float(q1),
        "q3": float(q3)
    }

    result["distribution"] = {
        "skewness": (
            float(values.skew())
            if len(values) >= 3 else None
        ),
        "unique_values": int(values.nunique()),
        "unique_percentage": round(
            values.nunique() / len(values) * 100,
            2
        ),
        "is_constant": bool(values.nunique() <= 1)
    }

    result["outlier_analysis"] = {
        "method": "IQR",
        "lower_bound": float(lower_bound),
        "upper_bound": float(upper_bound),
        "potential_outliers": int(len(outliers)),
        "outlier_percentage": round(
            len(outliers) / len(values) * 100,
            2
        )
    }

    result["status"] = "completed"

    return result


def analyze_categorical_column(
    series: pd.Series,
    column_name: str
) -> dict:
    """Analyze categorical value distribution."""

    values = series.dropna()

    result = {
        "column": str(column_name),
        "observations": int(len(values)),
        "missing_values": int(series.isna().sum()),
        "unique_values": int(values.nunique()),
        "status": "completed"
    }

    if values.empty:
        result["status"] = "insufficient_data"
        result["value_distribution"] = []
        return result

    counts = values.value_counts()

    result["value_distribution"] = [
        {
            "value": str(value),
            "count": int(count),
            "percentage": round(
                count / len(values) * 100,
                2
            )
        }
        for value, count in counts.head(10).items()
    ]

    result["dominant_value"] = str(counts.index[0])

    result["dominant_value_percentage"] = round(
        counts.iloc[0] / len(values) * 100,
        2
    )

    return result


def analyze_dataset_eda(df: pd.DataFrame) -> dict:
    """Perform exploratory data analysis without modifying the dataset."""

    if not isinstance(df, pd.DataFrame):
        raise ValueError("Input must be a pandas DataFrame")

    if len(df.columns) == 0:
        raise ValueError("Dataset contains no columns")

    column_analysis = {}

    numeric_columns = []
    categorical_columns = []
    datetime_columns = []
    identifier_columns = []
    text_columns = []

    for column in df.columns:

        semantic_type, _ = detect_semantic_type(
            df[column],
            str(column)
        )

        if semantic_type == "numeric":
            numeric_columns.append(str(column))

            column_analysis[str(column)] = (
                analyze_numeric_column(
                    df[column],
                    str(column)
                )
            )

        elif semantic_type == "categorical":
            categorical_columns.append(str(column))

            column_analysis[str(column)] = (
                analyze_categorical_column(
                    df[column],
                    str(column)
                )
            )

        elif semantic_type == "datetime":
            datetime_columns.append(str(column))

        elif semantic_type == "identifier":
            identifier_columns.append(str(column))

        elif semantic_type == "text":
            text_columns.append(str(column))

    relationships = analyze_relationships(df)

    report = {
        "dataset_overview": {
            "total_rows": int(len(df)),
            "total_columns": int(len(df.columns)),
            "numeric_columns": len(numeric_columns),
            "categorical_columns": len(categorical_columns),
            "datetime_columns": len(datetime_columns),
            "identifier_columns": len(identifier_columns),
            "text_columns": len(text_columns)
        },
        "column_analysis": column_analysis,
        "relationships": relationships
    }

    return make_json_safe(report)
