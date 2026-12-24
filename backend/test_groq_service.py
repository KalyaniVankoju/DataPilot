from app.services.groq_service import generate_sql

schema = {
    "table": "sales",
    "columns": [
        {
            "name": "product",
            "data_type": "text",
            "semantic_type": "categorical"
        },
        {
            "name": "revenue",
            "data_type": "numeric",
            "semantic_type": "continuous"
        }
    ]
}

result = generate_sql(
    question="What are the top 5 products by total revenue?",
    schema_context=schema
)

print(result.model_dump_json(indent=2))