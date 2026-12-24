from app.services.investigation_planner import (
    create_investigation_plan
)


schema_context = {
    "table": "penguins",
    "columns": [
        {
            "name": "species",
            "data_type": "text",
            "semantic_type": "categorical"
        },
        {
            "name": "island",
            "data_type": "text",
            "semantic_type": "categorical"
        },
        {
            "name": "body_mass_g",
            "data_type": "numeric",
            "semantic_type": "continuous"
        },
        {
            "name": "flipper_length_mm",
            "data_type": "numeric",
            "semantic_type": "continuous"
        }
    ]
}


print("=" * 60)
print("TEST 1: ANSWERABLE INVESTIGATION")
print("=" * 60)

plan = create_investigation_plan(
    question=(
        "Investigate how body mass differs across "
        "penguin species and whether body mass "
        "is associated with flipper length."
    ),
    schema_context=schema_context
)

print(plan.model_dump_json(indent=2))

assert plan.answerable
assert 1 <= len(plan.steps) <= 5

print("Status: SUCCESS")


print("\n" + "=" * 60)
print("TEST 2: UNANSWERABLE INVESTIGATION")
print("=" * 60)

plan = create_investigation_plan(
    question=(
        "Investigate the relationship between "
        "penguin age and lifespan."
    ),
    schema_context=schema_context
)

print(plan.model_dump_json(indent=2))

assert not plan.answerable
assert len(plan.steps) == 0

print("Status: SUCCESS")