import os
from pathlib import Path
from time import perf_counter

from dotenv import load_dotenv
from groq import Groq
from pydantic import BaseModel, ConfigDict
load_dotenv(Path(__file__).resolve().parent / ".env")


class SQLGeneration(BaseModel):
    model_config = ConfigDict(extra="forbid")

    sql: str
    explanation: str

client = Groq(
    api_key=os.environ["GROQ_API_KEY"],
    timeout=60,
    max_retries=1,
)

model = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")

prompt = """
You are DataPilot's PostgreSQL query generator.

Dataset table: sales
Columns:
- product: text
- revenue: numeric
- quantity: integer

Question: What are the top 5 products by total revenue?

Generate one SELECT query using only the supplied table
and columns. If answerable, set answerable to true
and reason to null.
"""

start = perf_counter()

response = client.chat.completions.create(
    model=model,
    messages=[{"role": "user", "content": prompt}],
    temperature=0,
   response_format={
    "type": "json_schema",
    "json_schema": {
        "name": "sql_generation",
        "strict": True,
        "schema": SQLGeneration.model_json_schema()
    }
}
)

content = response.choices[0].message.content

if not content:
    raise RuntimeError("Groq returned an empty response.")

result = SQLGeneration.model_validate_json(content)

print("Model:", model)
print(result.model_dump_json(indent=2))
print(f"Time: {perf_counter() - start:.2f}s")