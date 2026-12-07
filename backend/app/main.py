
from fastapi import FastAPI, UploadFile, File, HTTPException

from app.services.data_ingestion import load_csv
from app.services.data_profiler import profile_dataset


MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB


app = FastAPI(
    title="DataPilot",
    description="Autonomous AI Data Analyst",
    version="1.0.0"
)


@app.get("/")
def home():
    return {"message": "Welcome to DataPilot!"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}


@app.post("/upload")
async def upload_dataset(
    file: UploadFile = File(...),
    has_header: bool = True
):

    # 1. Validate file format
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(
            status_code=400,
            detail="Only CSV files are supported"
        )

    try:
        # 2. Read file with size limit
        contents = await file.read(MAX_FILE_SIZE + 1)
        print("DEBUG: Uploaded filename:", file.filename)
        print("DEBUG: Raw CSV header:", repr(contents.splitlines()[0]))
        print("DEBUG: Imported function from:", load_csv.__code__.co_filename)
        if len(contents) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File size exceeds the 50 MB limit"
            )

        # 3. Ingest and validate dataset
        df = load_csv(
            contents=contents,
            has_header=has_header
        )
        print("DEBUG: NEW MAIN.PY IS RUNNING")
        print("DEBUG: has_header =", has_header)

        # 4. Generate dataset profile
        profile = profile_dataset(df)

        # 5. Return response
        return {
            "filename": file.filename,
            "profile": profile
        }

    except HTTPException:
        raise

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Could not process CSV: {str(e)}"
        )
