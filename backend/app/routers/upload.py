from fastapi import APIRouter, File, HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool

from app import storage
from app.routers._files import read_csv_upload
from app.schemas import UploadResponse
from app.services.dataset import DatasetError, profile_columns, read_csv, suggest_mapping

router = APIRouter(tags=["datasets"])

PREVIEW_ROWS = 50


def _profile(content: bytes, name: str) -> UploadResponse:
    df = read_csv(content)
    profiles = profile_columns(df)
    suggested = suggest_mapping(profiles)
    dataset_id = storage.save_upload(content, name)
    return UploadResponse(
        dataset_id=dataset_id,
        dataset_name=name,
        row_count=len(df),
        column_count=len(df.columns),
        columns=profiles,
        suggested=suggested,
        preview=df.head(PREVIEW_ROWS).to_dict(orient="records"),
    )


@router.post("/api/upload", response_model=UploadResponse)
async def upload_dataset(file: UploadFile = File(...)) -> UploadResponse:
    """Validates a CSV, detects column types and suggests a column mapping.

    The file is kept for 24 hours so `/api/analyze` can reference it by `dataset_id`.
    """
    content, name = await read_csv_upload(file)
    try:
        return await run_in_threadpool(_profile, content, name)
    except DatasetError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
