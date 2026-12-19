
import pandas as pd
import pytest

from app.services.quality_analyzer import analyze_data_quality


def test_detects_missing_values():
    df = pd.DataFrame({
        "age": [20, None, 30],
        "city": ["A", "B", "C"],
    })

    result = analyze_data_quality(df)

    assert result["overview"]["total_missing_values"] == 1
    assert result["overview"]["columns_with_missing_values"] == 1
    assert result["missing_values"][0]["column"] == "age"
    assert result["missing_values"][0]["missing_percentage"] == pytest.approx(33.33)


def test_detects_duplicate_rows():
    df = pd.DataFrame({
        "name": ["A", "B", "A"],
        "age": [20, 30, 20],
    })

    result = analyze_data_quality(df)

    assert result["duplicate_rows"] == 1


def test_detects_constant_columns():
    df = pd.DataFrame({
        "status": ["active", "active", "active"],
        "age": [20, 30, 40],
    })

    result = analyze_data_quality(df)

    assert len(result["constant_columns"]) == 1
    assert result["constant_columns"][0]["column"] == "status"


def test_detects_numeric_outliers():
    df = pd.DataFrame({
        "age": [20, 21, 22, 23, 200],
    })

    result = analyze_data_quality(df)

    assert len(result["outliers"]) == 1
    assert result["outliers"][0]["column"] == "age"
    assert result["outliers"][0]["outlier_count"] == 1


def test_does_not_modify_original_dataframe():
    df = pd.DataFrame({
        "age": [20, None, 200],
        "status": ["active", "active", "active"],
    })

    original = df.copy(deep=True)

    analyze_data_quality(df)

    pd.testing.assert_frame_equal(df, original)


def test_handles_empty_dataframe():
    df = pd.DataFrame()

    result = analyze_data_quality(df)

    assert result["overview"]["total_rows"] == 0
    assert result["overview"]["total_columns"] == 0
    assert result["overview"]["total_missing_values"] == 0


def test_handles_non_dataframe_input():
    with pytest.raises(TypeError):
        analyze_data_quality([[1, 2], [3, 4]])
