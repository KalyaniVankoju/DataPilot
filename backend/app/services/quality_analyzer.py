
import pandas as pd


def analyze_data_quality(df: pd.DataFrame) -> dict:
    """
    Analyze dataset quality without modifying the original DataFrame.

    Detects:
    - Missing values
    - Duplicate rows
    - Constant columns
    - Numeric outliers using the IQR method
    """

    if not isinstance(df, pd.DataFrame):
        raise TypeError("Expected a pandas DataFrame.")

    row_count, column_count = df.shape

    # 1. Missing-value analysis
    missing_by_column = df.isnull().sum().to_dict()

    total_missing = int(df.isnull().sum().sum())

    missing_columns = [
        {
            "column": column,
            "missing_count": int(count),
            "missing_percentage": round(
                (count / row_count) * 100, 2
            ) if row_count else 0.0,
        }
        for column, count in missing_by_column.items()
        if count > 0
    ]

    # 2. Duplicate-row analysis
    duplicate_rows = int(df.duplicated().sum())

    # 3. Constant-column analysis
    constant_columns = []

    for column in df.columns:
        unique_count = int(df[column].nunique(dropna=False))

        if unique_count <= 1:
            constant_columns.append({
                "column": column,
                "unique_values": unique_count,
            })

    # 4. Numeric outlier analysis using IQR
    outlier_columns = []

    numeric_columns = df.select_dtypes(include="number").columns

    for column in numeric_columns:
        series = df[column].dropna()

        if len(series) < 4:
            continue

        q1 = float(series.quantile(0.25))
        q3 = float(series.quantile(0.75))

        iqr = q3 - q1

        if iqr == 0:
            continue

        lower_bound = q1 - 1.5 * iqr
        upper_bound = q3 + 1.5 * iqr

        outlier_mask = (
            (series < lower_bound) |
            (series > upper_bound)
        )

        outlier_count = int(outlier_mask.sum())

        if outlier_count > 0:
            outlier_columns.append({
                "column": column,
                "outlier_count": outlier_count,
                "lower_bound": lower_bound,
                "upper_bound": upper_bound,
            })

    return {
        "overview": {
            "total_rows": row_count,
            "total_columns": column_count,
            "total_missing_values": total_missing,
            "duplicate_rows": duplicate_rows,
            "columns_with_missing_values": len(missing_columns),
            "constant_columns": len(constant_columns),
            "columns_with_outliers": len(outlier_columns),
        },
        "missing_values": missing_columns,
        "duplicate_rows": duplicate_rows,
        "constant_columns": constant_columns,
        "outliers": outlier_columns,
    }
