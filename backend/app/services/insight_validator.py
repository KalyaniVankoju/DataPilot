
from typing import Any


def validate_eda_report(eda_report: dict) -> dict:
    """
    Deterministically validate important statistical properties
    before the EDA report is passed to Gemini.
    """

    issues = []
    checks = []

    overview = eda_report.get("dataset_overview", {})
    columns = eda_report.get("column_analysis", {})
    relationships = eda_report.get("relationships", {})

    total_rows = overview.get("total_rows", 0)

    checks.append({
        "check": "dataset_dimensions",
        "passed": total_rows >= 0
    })

    for column_name, analysis in columns.items():

        observations = analysis.get("observations", 0)
        missing = analysis.get("missing_values", 0)

        if observations < 0 or missing < 0:
            issues.append(
                f"{column_name}: negative observation or missing count."
            )

        if observations + missing > total_rows:
            issues.append(
                f"{column_name}: observation and missing counts "
                "exceed dataset row count."
            )

        statistics = analysis.get("statistics", {})
        distribution = analysis.get("distribution", {})
        outliers = analysis.get("outlier_analysis", {})

        if statistics:
            minimum = statistics.get("minimum")
            maximum = statistics.get("maximum")
            mean = statistics.get("mean")
            median = statistics.get("median")

            if minimum is not None and maximum is not None:
                if minimum > maximum:
                    issues.append(
                        f"{column_name}: minimum exceeds maximum."
                    )

            if mean is not None and minimum is not None:
                if mean < minimum:
                    issues.append(
                        f"{column_name}: mean is below minimum."
                    )

            if mean is not None and maximum is not None:
                if mean > maximum:
                    issues.append(
                        f"{column_name}: mean exceeds maximum."
                    )

            if median is not None and minimum is not None:
                if median < minimum:
                    issues.append(
                        f"{column_name}: median is below minimum."
                    )

            if median is not None and maximum is not None:
                if median > maximum:
                    issues.append(
                        f"{column_name}: median exceeds maximum."
                    )

        if distribution:
            skewness = distribution.get("skewness")

            if skewness is not None and not isinstance(
                skewness, (int, float)
            ):
                issues.append(
                    f"{column_name}: invalid skewness value."
                )

        if outliers:
            count = outliers.get("potential_outliers", 0)
            percentage = outliers.get("outlier_percentage", 0)

            if count < 0 or count > observations:
                issues.append(
                    f"{column_name}: invalid outlier count."
                )

            if not 0 <= percentage <= 100:
                issues.append(
                    f"{column_name}: invalid outlier percentage."
                )

    for correlation in relationships.get(
        "numeric_correlations", []
    ):
        coefficient = correlation.get("correlation")

        if coefficient is None:
            coefficient = correlation.get("correlation_coefficient")

        if coefficient is not None:
            if not -1 <= coefficient <= 1:
                issues.append(
                    "Numeric correlation coefficient outside [-1, 1]."
                )

    checks.append({
        "check": "statistical_value_ranges",
        "passed": len(issues) == 0
    })

    return {
        "valid": len(issues) == 0,
        "checks": checks,
        "issues": issues
    }
