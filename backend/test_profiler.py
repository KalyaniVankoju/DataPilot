import pandas as pd  # pyright: ignore[reportMissingModuleSource]
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.services.data_profiler import profile_dataset  # pyright: ignore[reportMissingImports]

data = {
    "Name": ["Ravi", "Priya", "Arjun"],
    "Age": [22, None, 21],
    "Salary": [30000, 45000, None]
}

df = pd.DataFrame(data)

result = profile_dataset(df)

print(result)

print("\nStatistical Summary:")
print(df.describe())