from typing import Annotated, Literal

from fastapi import APIRouter, File, Form, HTTPException, Query, Response, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from pydantic import ValidationError

from app import storage
from app.routers._files import read_csv_upload
from app.schemas import AnalysisConfig, AnalysisSummary, DashboardStats, FairnessAnalysis
from app.services import reports
from app.services.analyzer import run_analysis
from app.services.dataset import DatasetError, read_csv

router = APIRouter(tags=["analyses"])


def _analyze(content: bytes, name: str, config: AnalysisConfig) -> FairnessAnalysis:
    analysis = run_analysis(read_csv(content), config, name)
    storage.save_analysis(analysis)
    return analysis


@router.post("/api/analyze", response_model=FairnessAnalysis, response_model_exclude_none=False)
@router.post("/api/analyses", response_model=FairnessAnalysis, include_in_schema=False)
async def analyze(
    group_column: Annotated[str, Form()],
    decision_column: Annotated[str, Form()],
    outcome_column: Annotated[str, Form()],
    positive_decision: Annotated[str, Form()],
    positive_outcome: Annotated[str, Form()],
    intersectional_column: Annotated[str | None, Form()] = None,
    dataset_id: Annotated[str | None, Form()] = None,
    file: Annotated[UploadFile | None, File()] = None,
) -> FairnessAnalysis:
    """Runs the fairness analysis on an uploaded `file`, or on a `dataset_id` from `/api/upload`."""
    try:
        config = AnalysisConfig(
            group_column=group_column,
            decision_column=decision_column,
            outcome_column=outcome_column,
            positive_decision=positive_decision,
            positive_outcome=positive_outcome,
            intersectional_column=intersectional_column or None,
        )
    except ValidationError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, exc.errors(include_url=False)) from exc

    if file is not None and file.filename:
        content, name = await read_csv_upload(file)
    elif dataset_id:
        stored = storage.load_upload(dataset_id)
        if stored is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "That upload has expired. Upload the CSV again.")
        content, name = stored
    else:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Send a CSV `file` or a `dataset_id`.")

    try:
        return await run_in_threadpool(_analyze, content, name, config)
    except DatasetError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc


@router.get("/api/analyses", response_model=list[AnalysisSummary])
def list_analyses() -> list[AnalysisSummary]:
    return storage.list_summaries()


@router.get("/api/analyses/{analysis_id}", response_model=FairnessAnalysis)
def get_analysis(analysis_id: str) -> FairnessAnalysis:
    analysis = storage.get_analysis(analysis_id)
    if analysis is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Analysis not found.")
    return analysis


@router.get("/api/stats", response_model=DashboardStats)
def get_stats() -> DashboardStats:
    return storage.stats()


REPORT_FORMATS = {
    "csv": (reports.to_csv, "text/csv; charset=utf-8"),
    "json": (reports.to_json, "application/json"),
    "pdf": (reports.to_pdf, "application/pdf"),
}


@router.get("/api/reports/{analysis_id}")
def download_report(analysis_id: str, format: Literal["csv", "json", "pdf"] = Query("json")) -> Response:
    analysis = storage.get_analysis(analysis_id)
    if analysis is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Analysis not found.")
    render, media_type = REPORT_FORMATS[format]
    stem = analysis.dataset_name.rsplit(".", 1)[0] or "fairlens"
    safe_stem = "".join(c if c.isalnum() or c in "-_" else "_" for c in stem)[:80]
    return Response(
        content=render(analysis),
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{safe_stem}-fairness-report.{format}"'},
    )
