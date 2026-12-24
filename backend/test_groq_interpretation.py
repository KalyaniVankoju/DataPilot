import json
import time

from app.services.groq_service import (
    interpret_results,
    GroqServiceError,
)


def run_test(name, question, explanation, results):
    print("\n" + "=" * 60)
    print(f"TEST: {name}")
    print("=" * 60)

    start = time.perf_counter()

    try:
        response = interpret_results(
            question=question,
            sql_explanation=explanation,
            results=results
        )

        print(json.dumps(
            response.model_dump(),
            indent=2,
            ensure_ascii=False
        ))

        print("\nStatus: SUCCESS")

    except GroqServiceError as exc:
        print(f"Status: FAILED")
        print(f"Error: {exc.message}")

    finally:
        elapsed = time.perf_counter() - start
        print(f"Response time: {elapsed:.2f} seconds")


# Test 1: Normal query results
run_test(
    name="Normal Results",
    question="What is the total revenue by region?",
    explanation="Groups sales by region and sums revenue.",
    results={
        "columns": ["region", "total_revenue"],
        "rows": [
            ["North", 250000],
            ["South", 180000],
            ["East", 120000],
            ["West", 90000]
        ],
        "row_count": 4
    }
)


# Test 2: Empty query results
run_test(
    name="Empty Results",
    question="Show sales from the Central region.",
    explanation="Filters sales records by region.",
    results={
        "columns": ["region", "revenue"],
        "rows": [],
        "row_count": 0
    }
)


# Test 3: Truncated query results
run_test(
    name="Truncated Results",
    question="Which customers have the highest purchases?",
    explanation="Sorts customers by purchase amount descending.",
    results={
        "columns": ["customer", "total_purchases"],
        "rows": [
            ["Customer A", 95000],
            ["Customer B", 87000],
            ["Customer C", 76000]
        ],
        "row_count": 150
    }
)