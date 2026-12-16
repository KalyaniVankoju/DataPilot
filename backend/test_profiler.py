
import json
import sys
from pathlib import Path

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.services.data_profiler import profile_dataset


def test_profile_dataset_basic_information():
    df = pd.DataFrame({
        "Name": ["Ravi", "Priya", "Arjun"],
        "Age": [22, None, 21],
        "Salary": [30000, 45000, None]
    })

    result = profile_dataset(df)

    assert result["rows"] == 3
    assert result["columns"] == 3
    assert result["column_names"] == ["Name", "Age", "Salary"]


def test_profile_dataset_missing_values():
    df = pd.DataFrame({
        "Age": [22, None, 21],
        "Salary": [30000, 45000, None]
    })

    result = profile_dataset(df)

    assert result["missing_values"]["Age"] == 1
    assert result["missing_values"]["Salary"] == 1


def test_profile_dataset_duplicate_rows():
    df = pd.DataFrame({
        "Name": ["Ravi", "Priya", "Ravi"],
        "Age": [22, 23, 22]
    })

    result = profile_dataset(df)

    assert result["duplicate_rows"] == 1


def test_profile_dataset_data_types():
    df = pd.DataFrame({
        "Name": ["Ravi", "Priya"],
        "Age": [22, 23]
    })

    result = profile_dataset(df)

    assert result["data_types"]["Name"] == "str"
    assert result["data_types"]["Age"] == "int64"


def test_profile_dataset_json_serializable():
    df = pd.DataFrame({
        "Age": [22, None, 21],
        "Salary": [30000, 45000, None]
    })

    result = profile_dataset(df)

    # Should not raise an exception
    json.dumps(result)

def test_identifier_detection():
    df = pd.DataFrame({
        "Customer_ID": [1001, 1002, 1003],
        "Revenue": [5000, 7000, 9000]
    })

    result = profile_dataset(df)
    columns = result["schema_intelligence"]["columns"]

    assert columns["Customer_ID"]["semantic_type"] == "identifier"
    assert columns["Customer_ID"]["role"] == "identifier"
    assert columns["Revenue"]["semantic_type"] == "numeric"


def test_categorical_detection():
    df = pd.DataFrame({
        "Department": ["IT", "HR", "IT", "Finance"]
    })

    result = profile_dataset(df)

    assert (
        result["schema_intelligence"]["columns"]
        ["Department"]["semantic_type"] == "categorical"
    )


def test_quality_issue_detection():
    df = pd.DataFrame({
        "Score": [None, None, None, 10],
        "Constant": [5, 5, 5, 5]
    })

    result = profile_dataset(df)
    columns = result["schema_intelligence"]["columns"]

    assert "high_missing_values" in columns["Score"]["quality_issues"]
    assert "constant_column" in columns["Constant"]["quality_issues"]

def test_candidate_key_detection():
    from app.services.schema_analyzer import find_candidate_keys

    df = pd.DataFrame({
        "Customer_ID": [101, 102, 103],
        "Department": ["IT", "HR", "IT"]
    })

    result = find_candidate_keys(df)

    assert any(
        item["column"] == "Customer_ID"
        for item in result
    )

def test_potential_foreign_key_detection():
    from app.services.schema_analyzer import analyze_relationships

    df = pd.DataFrame({
        "Customer_ID": [101, 102, 103],
        "Order_Customer_ID": [101, 101, 102]
    })

    result = analyze_relationships(df)

    relationships = result["potential_foreign_keys"]

    assert any(
        item["source_column"] == "Order_Customer_ID"
        and item["target_column"] == "Customer_ID"
        for item in relationships
    )

def test_numeric_correlation_detection():
    from app.services.schema_analyzer import find_numeric_correlations

    df = pd.DataFrame({
        "Revenue": [10, 20, 30, 40, 50],
        "Profit": [2, 4, 6, 8, 10],
        "Customer_ID": [101, 102, 103, 104, 105]
    })

    result = find_numeric_correlations(df)

    assert any(
        item["column_1"] == "Revenue"
        and item["column_2"] == "Profit"
        for item in result
    )


def test_categorical_association_detection():
    from app.services.schema_analyzer import find_categorical_associations

    df = pd.DataFrame({
        "Department": [
            "IT", "IT", "IT", "IT", "IT",
            "HR", "HR", "HR", "HR", "HR"
        ],
        "Region": [
            "East", "East", "East", "East", "East",
            "West", "West", "West", "West", "West"
        ]
    })

    result = find_categorical_associations(df)

    assert any(
        item["column_1"] == "Department"
        and item["column_2"] == "Region"
        for item in result
    )
def test_invalid_foreign_key_not_detected():
    from app.services.schema_analyzer import analyze_relationships

    df = pd.DataFrame({
        "Customer_ID": [101, 102, 103],
        "Order_Customer_ID": [101, 102, 999]
    })

    result = analyze_relationships(df)

    assert result["potential_foreign_keys"] == []

def test_candidate_keys_exclude_unique_non_identifier_columns():
    from app.services.schema_analyzer import find_candidate_keys

    df = pd.DataFrame({
        "Customer_ID": [101, 102, 103],
        "Revenue": [100, 200, 300],
        "Order_Date": [
            "2026-01-01",
            "2026-01-02",
            "2026-01-03"
        ]
    })

    result = find_candidate_keys(df)

    assert [item["column"] for item in result] == ["Customer_ID"]


def test_datetime_columns_excluded_from_categorical_associations():
    from app.services.schema_analyzer import find_categorical_associations

    df = pd.DataFrame({
        "Region": ["North", "South", "East", "West", "North", "South"],
        "Order_Date": [
            "2026-01-01",
            "2026-01-02",
            "2026-01-03",
            "2026-01-04",
            "2026-01-05",
            "2026-01-06"
        ]
    })

    result = find_categorical_associations(df)

    assert all(
        "Order_Date" not in (
            item["column_1"],
            item["column_2"]
        )
        for item in result
    )
