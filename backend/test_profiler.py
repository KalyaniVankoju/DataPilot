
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
