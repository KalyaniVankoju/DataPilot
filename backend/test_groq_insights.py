import time

from app.services.groq_service import generate_ai_insights


dataset_context = {
    "name": "Startup Sales",
    "row_count": 50,
    "column_count": 4,
    "columns": [
        "revenue",
        "marketing_spend",
        "profit",
        "region"
    ]
}

eda_report = {
    "numeric_summary": {
        "revenue": {
            "mean": 125000,
            "min": 25000,
            "max": 350000,
            "skewness": 1.42
        },
        "marketing_spend": {
            "mean": 18000,
            "min": 3000,
            "max": 55000
        },
        "profit": {
            "mean": 32000,
            "min": 5000,
            "max": 90000
        }
    },
    "correlations": [
        {
            "column_1": "revenue",
            "column_2": "marketing_spend",
            "pearson": 0.87
        },
        {
            "column_1": "revenue",
            "column_2": "profit",
            "pearson": 0.93
        }
    ],
    "categorical_summary": {
        "region": {
            "North": 20,
            "South": 15,
            "East": 10,
            "West": 5
        }
    },
    "outliers": [
        {
            "column": "revenue",
            "method": "IQR",
            "potential_outlier_count": 3
        }
    ]
}

quality_report = {
    "total_rows": 50,
    "total_columns": 4,
    "missing_values": {
        "revenue": 0,
        "marketing_spend": 2,
        "profit": 0,
        "region": 0
    },
    "duplicate_rows": 0
}

start = time.perf_counter()

result = generate_ai_insights(
    dataset_context=dataset_context,
    eda_report=eda_report,
    quality_report=quality_report
)

elapsed = time.perf_counter() - start

print(result.model_dump_json(indent=2))
print(f"\nResponse time: {elapsed:.2f} seconds")