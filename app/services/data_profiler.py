import pandas as pd  # type: ignore[reportMissingModuleSource]

def profile_dataset(df: pd.DataFrame):
    return {
        "rows": len(df),
        "columns": len(df.columns),
        "column_names": df.columns.tolist(),
        "data_types": df.dtypes.astype(str).to_dict(),
        "missing_values": df.isnull().sum().to_dict(),
        "duplicate_rows": int(df.duplicated().sum()),
        "statistics": df.describe().to_dict()
    }