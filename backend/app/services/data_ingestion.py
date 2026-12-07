import csv
from io import BytesIO, StringIO

import pandas as pd


def load_csv(contents: bytes, has_header: bool = True) -> pd.DataFrame:

    # 1. Check for an empty upload
    if not contents:
        raise ValueError("Uploaded file is empty")

    try:
        # 2. Validate original column names before Pandas modifies them
        if has_header:
            decoded_contents = contents.decode("utf-8-sig")

            reader = csv.reader(StringIO(decoded_contents))

            original_columns = next(
                (row for row in reader if any(column.strip() for column in row)),
                None
            )

            if original_columns is None:
                raise ValueError("CSV contains no readable header")

            # Normalize names for duplicate detection
            normalized_columns = [
                column.strip().casefold()
                for column in original_columns
            ]

            if len(normalized_columns) != len(set(normalized_columns)):
                raise ValueError(
                    "Dataset contains duplicate column names"
                )

            if any(not column.strip() for column in original_columns):
                raise ValueError(
                    "Dataset contains empty column names"
                )

        # 3. Load CSV into Pandas
        if has_header:
            df = pd.read_csv(BytesIO(contents))
        else:
            df = pd.read_csv(BytesIO(contents), header=None)

            df.columns = [
                f"column_{i+1}" for i in range(len(df.columns))
            ]

        # 4. Validate dataset structure
        if df.empty:
            raise ValueError("CSV contains no data rows")

        if len(df.columns) == 0:
            raise ValueError("CSV contains no columns")

        if not df.columns.is_unique:
            raise ValueError("Dataset contains duplicate column names")

        return df

    except StopIteration:
        raise ValueError("CSV contains no readable data")

    except UnicodeDecodeError:
        raise ValueError("CSV must use UTF-8 encoding")

    except pd.errors.EmptyDataError:
        raise ValueError("CSV file contains no readable data")

    except pd.errors.ParserError:
        raise ValueError("CSV file has an invalid structure")