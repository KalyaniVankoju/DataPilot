import json
import time
from copy import deepcopy

from app.services.insight_validator import validate_eda_report

from app.services.groq_service import (
    generate_ai_insights,
    AIInsightsAPIReport,
    GroqServiceError,
)


dataset_context = {
    "filename": "sales.csv",
    "row_count": 100,
    "column_count": 2
}

eda_report = {
    "dataset_overview": {
        "total_rows": 100,
        "total_columns": 2
    },
    "column_analysis": {
        "revenue": {
            "observations": 100,
            "missing_values": 0,
            "statistics": {
                "minimum": 1000,
                "maximum": 10000,
                "mean": 5000,
                "median": 4800
            },
            "distribution": {
                "skewness": 0.35
            },
            "outlier_analysis": {
                "potential_outliers": 0,
                "outlier_percentage": 0
            }
        },
        "marketing_spend": {
            "observations": 100,
            "missing_values": 0,
            "statistics": {
                "minimum": 100,
                "maximum": 2000,
                "mean": 800,
                "median": 750
            },
            "distribution": {
                "skewness": 0.2
            },
            "outlier_analysis": {
                "potential_outliers": 0,
                "outlier_percentage": 0
            }
        }
    },
    "relationships": {
        "numeric_correlations": [
            {
                "column_1": "revenue",
                "column_2": "marketing_spend",
                "correlation": 0.82
            }
        ]
    }
}

quality_report = {
    "missing_values": [],
    "duplicate_rows": 0,
    "outliers": []
}


# Test 1: Valid EDA
print("\n" + "=" * 60)
print("TEST 1: VALID EDA REPORT")
print("=" * 60)

validation_report = validate_eda_report(eda_report)

print(json.dumps(validation_report, indent=2))

assert validation_report["valid"] is True

print("Status: SUCCESS")


# Test 2: Invalid EDA
print("\n" + "=" * 60)
print("TEST 2: INVALID EDA REPORT")
print("=" * 60)

invalid_eda = deepcopy(eda_report)

# Mean cannot exceed maximum.
invalid_eda["column_analysis"]["revenue"]["statistics"]["mean"] = 15000

# Correlation must be between -1 and 1.
invalid_eda["relationships"]["numeric_correlations"][0]["correlation"] = 1.5

invalid_report = validate_eda_report(invalid_eda)

print(json.dumps(invalid_report, indent=2))

assert invalid_report["valid"] is False

print("Status: SUCCESS — invalid statistics rejected")


# Test 3: Groq + validated EDA
print("\n" + "=" * 60)
print("TEST 3: GROQ VALIDATED INSIGHTS")
print("=" * 60)

start = time.perf_counter()

try:
    if not validation_report["valid"]:
        raise ValueError("EDA validation failed.")

    validated_context = {
        **dataset_context,
        "statistical_validation": validation_report
    }

    ai_report = generate_ai_insights(
        dataset_context=validated_context,
        eda_report=eda_report,
        quality_report=quality_report
    )

    final_report = AIInsightsAPIReport(
        **ai_report.model_dump(),
        statistical_validation=validation_report
    )

    print(json.dumps(
        final_report.model_dump(),
        indent=2,
        ensure_ascii=False
    ))

    print("\nStatus: SUCCESS")

except GroqServiceError as exc:
    print(f"Status: FAILED — {exc.message}")

finally:
    elapsed = time.perf_counter() - start
    print(f"Response time: {elapsed:.2f} seconds")