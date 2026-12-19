
import pandas as pd
import pytest

from app.services.eda_analyzer import (
    analyze_numeric_column,
    analyze_categorical_column,
    analyze_dataset_eda
)


def test_numeric_column_statistics():
    series = pd.Series([10, 20, 30, 40, 50])

    result = analyze_numeric_column(
        series,
        "sales"
    )

    assert result["status"] == "completed"
    assert result["statistics"]["mean"] == 30
    assert result["statistics"]["median"] == 30
    assert result["statistics"]["minimum"] == 10
    assert result["statistics"]["maximum"] == 50


def test_numeric_column_outlier_detection():
    series = pd.Series([
        10, 12, 13, 14, 15, 16, 17, 100
    ])

    result = analyze_numeric_column(
        series,
        "amount"
    )

    assert result["outlier_analysis"]["method"] == "IQR"
    assert result["outlier_analysis"]["potential_outliers"] >= 1


def test_numeric_column_missing_values():
    series = pd.Series([10, 20, None, 40, 50])

    result = analyze_numeric_column(
        series,
        "score"
    )

    assert result["missing_values"] == 1
    assert result["observations"] == 4


def test_numeric_column_constant_values():
    series = pd.Series([5, 5, 5, 5])

    result = analyze_numeric_column(
        series,
        "constant"
    )

    assert result["distribution"]["is_constant"] is True


def test_empty_numeric_column():
    series = pd.Series([None, None, None])

    result = analyze_numeric_column(
        series,
        "empty"
    )

    assert result["status"] == "insufficient_data"


def test_categorical_column_distribution():
    series = pd.Series([
        "Red", "Blue", "Red", "Green", "Red"
    ])

    result = analyze_categorical_column(
        series,
        "color"
    )

    assert result["unique_values"] == 3
    assert result["dominant_value"] == "Red"
    assert result["dominant_value_percentage"] == 60.0


def test_empty_dataset():
    df = pd.DataFrame()

    with pytest.raises(ValueError):
        analyze_dataset_eda(df)


def test_complete_dataset_eda():
    df = pd.DataFrame({
        "age": [20, 25, 30, 35, 40],
        "salary": [20000, 25000, 30000, 35000, 40000],
        "department": [
            "IT", "HR", "IT", "Finance", "IT"
        ]
    })

    result = analyze_dataset_eda(df)

    overview = result["dataset_overview"]

    assert overview["total_rows"] == 5
    assert overview["total_columns"] == 3
    assert overview["numeric_columns"] == 2
    assert overview["categorical_columns"] == 1

    assert "age" in result["column_analysis"]
    assert "salary" in result["column_analysis"]
    assert "department" in result["column_analysis"]


def test_input_dataframe_is_not_modified():
    df = pd.DataFrame({
        "age": [20, 30, 40],
        "city": ["A", "B", "A"]
    })

    original = df.copy(deep=True)

    analyze_dataset_eda(df)

    pd.testing.assert_frame_equal(df, original)


def test_invalid_input():
    with pytest.raises(ValueError):
        analyze_dataset_eda([1, 2, 3])
