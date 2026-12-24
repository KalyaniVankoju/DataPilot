from app.services.groq_service import AnalystVisualization


def validate_visualization(
    visualization: AnalystVisualization | None,
    results: dict,
) -> dict | None:

    if visualization is None:
        return None

    columns = results.get("columns", [])
    rows = results.get("rows", [])

    # A chart needs meaningful data.
    if len(rows) < 2:
        return None

    x_column = visualization.x_column
    y_column = visualization.y_column
    chart_type = visualization.type

    # Verify that the recommended columns exist.
    if x_column not in columns:
        return None

    def is_numeric(value):
        return (
            isinstance(value, (int, float))
            and not isinstance(value, bool)
        )

    def has_numeric_values(column):
        values = [
            row.get(column)
            for row in rows
            if row.get(column) is not None
        ]

        return (
            len(values) >= 2
            and all(is_numeric(value) for value in values)
        )

    # Histogram requires one numeric column.
    if chart_type == "histogram":
        if not has_numeric_values(x_column):
            return None

        return visualization.model_dump(
            update={"y_column": None}
        )

    # Other supported charts require two columns.
    if not y_column or y_column not in columns:
        return None

    if x_column == y_column:
        return None

    # The Y-axis must contain numeric data.
    if not has_numeric_values(y_column):
        return None

    # Scatter plots require two numeric axes.
    if chart_type == "scatter":
        if not has_numeric_values(x_column):
            return None

    return visualization.model_dump()