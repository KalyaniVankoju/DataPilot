import json
import time

from app.services.groq_service import (
    generate_quality_recommendations,
    GroqServiceError,
)


def run_test(name, dataset_context, quality_report):
    print("\n" + "=" * 60)
    print(f"TEST: {name}")
    print("=" * 60)

    start = time.perf_counter()

    try:
        response = generate_quality_recommendations(
            dataset_context=dataset_context,
            quality_report=quality_report
        )

        print(json.dumps(
            response.model_dump(),
            indent=2,
            ensure_ascii=False
        ))

        print("\nStatus: SUCCESS")

    except GroqServiceError as exc:
        print("Status: FAILED")
        print(f"Error: {exc.message}")

    finally:
        elapsed = time.perf_counter() - start
        print(f"Response time: {elapsed:.2f} seconds")


# Test 1: Dataset with quality issues
run_test(
    name="Dataset With Quality Issues",
    dataset_context={
        "dataset_name": "Sales Dataset",
        "row_count": 100,
        "column_count": 3,
        "columns": ["region", "revenue", "marketing_spend"]
    },
    quality_report={
        "missing_values": [
            {
                "column": "marketing_spend",
                "count": 8,
                "percentage": 8.0
            }
        ],
        "duplicate_rows": 5,
        "outliers": [
            {
                "column": "revenue",
                "method": "IQR",
                "potential_outlier_count": 3
            }
        ]
    }
)


# Test 2: Clean dataset
run_test(
    name="Clean Dataset",
    dataset_context={
        "dataset_name": "Clean Sales Dataset",
        "row_count": 100,
        "column_count": 3,
        "columns": ["region", "revenue", "marketing_spend"]
    },
    quality_report={
        "missing_values": [],
        "duplicate_rows": 0,
        "outliers": []
    }
)