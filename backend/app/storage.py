"""File-based storage for uploaded datasets and analysis results.

Analyses are stored as JSON and uploads as CSV under `settings.data_dir`, so
results survive restarts without needing a database. Swap this module for a
database-backed implementation in production.
"""

from __future__ import annotations

import re
import threading
import time
import uuid
from pathlib import Path

from app.config import settings
from app.schemas import AnalysisSummary, DashboardStats, FairnessAnalysis

_ID_PATTERN = re.compile(r"^[a-f0-9]{12,32}$")
_lock = threading.Lock()


def _dir(name: str) -> Path:
    path = settings.data_dir / name
    path.mkdir(parents=True, exist_ok=True)
    return path


def _valid_id(value: str) -> bool:
    return bool(_ID_PATTERN.fullmatch(value))


def save_upload(content: bytes, dataset_name: str) -> str:
    dataset_id = uuid.uuid4().hex
    uploads = _dir("uploads")
    (uploads / f"{dataset_id}.csv").write_bytes(content)
    (uploads / f"{dataset_id}.name").write_text(dataset_name, encoding="utf-8")
    return dataset_id


def load_upload(dataset_id: str) -> tuple[bytes, str] | None:
    if not _valid_id(dataset_id):
        return None
    uploads = _dir("uploads")
    csv_path = uploads / f"{dataset_id}.csv"
    if not csv_path.exists():
        return None
    name_path = uploads / f"{dataset_id}.name"
    name = name_path.read_text(encoding="utf-8") if name_path.exists() else "dataset.csv"
    return csv_path.read_bytes(), name


def purge_expired_uploads() -> None:
    cutoff = time.time() - settings.upload_ttl_seconds
    for path in _dir("uploads").iterdir():
        if path.stat().st_mtime < cutoff:
            path.unlink(missing_ok=True)


def save_analysis(analysis: FairnessAnalysis) -> None:
    path = _dir("analyses") / f"{analysis.id}.json"
    with _lock:
        path.write_text(analysis.model_dump_json(indent=2), encoding="utf-8")


def get_analysis(analysis_id: str) -> FairnessAnalysis | None:
    if not _valid_id(analysis_id):
        return None
    path = _dir("analyses") / f"{analysis_id}.json"
    if not path.exists():
        return None
    return FairnessAnalysis.model_validate_json(path.read_text(encoding="utf-8"))


def list_analyses() -> list[FairnessAnalysis]:
    analyses = [
        FairnessAnalysis.model_validate_json(path.read_text(encoding="utf-8"))
        for path in _dir("analyses").glob("*.json")
    ]
    return sorted(analyses, key=lambda a: a.created_at, reverse=True)


def list_summaries() -> list[AnalysisSummary]:
    fields = AnalysisSummary.model_fields.keys()
    return [AnalysisSummary(**a.model_dump(include=set(fields))) for a in list_analyses()]


def stats() -> DashboardStats:
    analyses = list_analyses()
    return DashboardStats(
        total_analyses=len(analyses),
        datasets_uploaded=len({a.dataset_name for a in analyses}),
        flagged_analyses=sum(a.verdict == "potential_bias" for a in analyses),
        rows_analyzed=sum(a.row_count for a in analyses),
    )
