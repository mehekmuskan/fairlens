"""Storage for uploaded datasets and analysis results.

Uses Vercel Blob over HTTP when `BLOB_READ_WRITE_TOKEN` is configured, and falls
back to local file-based storage under `settings.data_dir` for local development.
"""

from __future__ import annotations

import logging
import os
import re
import threading
import time
import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

import httpx

from app.config import _is_vercel_runtime, settings
from app.schemas import AnalysisSummary, DashboardStats, FairnessAnalysis

logger = logging.getLogger(__name__)

_ID_PATTERN = re.compile(r"^[a-f0-9]{12,32}$")
_lock = threading.Lock()

BLOB_API_BASE = "https://blob.vercel-storage.com"
BLOB_API_VERSION = "13"
_HTTP_TIMEOUT = 30.0
_http_client: httpx.Client | None = None


def _blob_token() -> str | None:
    token = (os.getenv("BLOB_READ_WRITE_TOKEN") or "").strip()
    return token or None


def _client() -> httpx.Client:
    global _http_client
    if _http_client is None or _http_client.is_closed:
        _http_client = httpx.Client(timeout=_HTTP_TIMEOUT)
    return _http_client


def _store_id(token: str) -> str:
    parts = token.split("_")
    return parts[3] if len(parts) > 3 else ""


def _blob_headers(token: str, extra: dict[str, str] | None = None) -> dict[str, str]:
    headers = {
        "Authorization": f"Bearer {token}",
        "x-api-version": BLOB_API_VERSION,
    }
    store_id = _store_id(token)
    if store_id:
        headers["x-vercel-blob-store-id"] = store_id
    if extra:
        headers.update(extra)
    return headers


def _blob_put(token: str, pathname: str, content: bytes, content_type: str) -> None:
    configured_access = (os.getenv("FAIRLENS_BLOB_ACCESS") or "").strip().lower()
    access = configured_access if configured_access in ("public", "private") else "private"

    response = _client().put(
        f"{BLOB_API_BASE}/",
        params={"pathname": pathname},
        content=content,
        headers=_blob_headers(
            token,
            {
                "Content-Type": content_type,
                "x-content-type": content_type,
                "x-vercel-blob-access": access,
                "x-add-random-suffix": "0",
                "x-allow-overwrite": "1",
            },
        ),
    )
    if response.is_error:
        logger.error(
            "Vercel Blob PUT failed for %s (%s): %s",
            pathname,
            response.status_code,
            response.text,
        )
        response.raise_for_status()


def _blob_list(token: str, prefix: str) -> list[dict[str, Any]]:
    blobs: list[dict[str, Any]] = []
    cursor: str | None = None
    while True:
        params: dict[str, str] = {"prefix": prefix, "limit": "1000"}
        if cursor:
            params["cursor"] = cursor
        response = _client().get(
            BLOB_API_BASE,
            params=params,
            headers=_blob_headers(token),
        )
        response.raise_for_status()
        payload = response.json()
        blobs.extend(payload.get("blobs", []))
        if not payload.get("hasMore"):
            break
        cursor = payload.get("cursor")
        if not cursor:
            break
    return blobs


def _blob_find(token: str, pathname: str) -> dict[str, Any] | None:
    for item in _blob_list(token, pathname):
        if item.get("pathname") == pathname:
            return item
    return None


def _blob_get_bytes(token: str, url: str) -> bytes:
    response = _client().get(url, headers={"Authorization": f"Bearer {token}"})
    response.raise_for_status()
    return response.content


def _blob_delete(token: str, urls: list[str]) -> None:
    if not urls:
        return
    for i in range(0, len(urls), 100):
        batch = urls[i : i + 100]
        response = _client().request(
            "DELETE",
            BLOB_API_BASE,
            json={"urls": batch},
            headers=_blob_headers(token, {"Content-Type": "application/json"}),
        )
        response.raise_for_status()


def _dir(name: str) -> Path:
    path = settings.data_dir / name
    path.mkdir(parents=True, exist_ok=True)
    return path


def _valid_id(value: str) -> bool:
    return bool(_ID_PATTERN.fullmatch(value))


def save_upload(content: bytes, dataset_name: str) -> str:
    dataset_id = uuid.uuid4().hex
    token = _blob_token()
    if token:
        _blob_put(token, f"uploads/{dataset_id}.csv", content, "text/csv; charset=utf-8")
        _blob_put(token, f"uploads/{dataset_id}.name", dataset_name.encode("utf-8"), "text/plain; charset=utf-8")
        return dataset_id

    uploads = _dir("uploads")
    (uploads / f"{dataset_id}.csv").write_bytes(content)
    (uploads / f"{dataset_id}.name").write_text(dataset_name, encoding="utf-8")
    return dataset_id


def load_upload(dataset_id: str) -> tuple[bytes, str] | None:
    if not _valid_id(dataset_id):
        return None
    token = _blob_token()
    if token:
        csv_blob = _blob_find(token, f"uploads/{dataset_id}.csv")
        if csv_blob is None:
            return None
        csv_bytes = _blob_get_bytes(token, csv_blob["url"])
        name_blob = _blob_find(token, f"uploads/{dataset_id}.name")
        name = _blob_get_bytes(token, name_blob["url"]).decode("utf-8") if name_blob else "dataset.csv"
        return csv_bytes, name

    uploads = _dir("uploads")
    csv_path = uploads / f"{dataset_id}.csv"
    if not csv_path.exists():
        return None
    name_path = uploads / f"{dataset_id}.name"
    name = name_path.read_text(encoding="utf-8") if name_path.exists() else "dataset.csv"
    return csv_path.read_bytes(), name


def purge_expired_uploads() -> None:
    cutoff = time.time() - settings.upload_ttl_seconds
    token = _blob_token()
    if token:
        try:
            expired_urls: list[str] = []
            for item in _blob_list(token, "uploads/"):
                uploaded_at = item.get("uploadedAt")
                if not uploaded_at:
                    continue
                ts = datetime.fromisoformat(str(uploaded_at).replace("Z", "+00:00")).timestamp()
                if ts < cutoff and item.get("url"):
                    expired_urls.append(str(item["url"]))
            _blob_delete(token, expired_urls)
        except (httpx.HTTPError, ValueError) as exc:
            logger.warning("Could not purge expired Vercel Blob uploads: %s", exc)
        return

    if _is_vercel_runtime():
        logger.warning(
            "BLOB_READ_WRITE_TOKEN is not set; using ephemeral %s fallback. "
            "Uploads and analyses will not persist across serverless invocations.",
            settings.data_dir,
        )

    uploads_dir = settings.data_dir / "uploads"
    if not uploads_dir.exists():
        return
    try:
        for path in uploads_dir.iterdir():
            if path.stat().st_mtime < cutoff:
                path.unlink(missing_ok=True)
    except OSError as exc:
        logger.warning("Could not purge local uploads in %s: %s", uploads_dir, exc)


def save_analysis(analysis: FairnessAnalysis) -> None:
    token = _blob_token()
    if token:
        _blob_put(
            token,
            f"analyses/{analysis.id}.json",
            analysis.model_dump_json(indent=2).encode("utf-8"),
            "application/json; charset=utf-8",
        )
        return

    path = _dir("analyses") / f"{analysis.id}.json"
    with _lock:
        path.write_text(analysis.model_dump_json(indent=2), encoding="utf-8")


def get_analysis(analysis_id: str) -> FairnessAnalysis | None:
    if not _valid_id(analysis_id):
        return None
    token = _blob_token()
    if token:
        blob = _blob_find(token, f"analyses/{analysis_id}.json")
        if blob is None:
            return None
        raw = _blob_get_bytes(token, blob["url"]).decode("utf-8")
        return FairnessAnalysis.model_validate_json(raw)

    path = _dir("analyses") / f"{analysis_id}.json"
    if not path.exists():
        return None
    return FairnessAnalysis.model_validate_json(path.read_text(encoding="utf-8"))


def list_analyses() -> list[FairnessAnalysis]:
    token = _blob_token()
    if token:
        analyses = [
            FairnessAnalysis.model_validate_json(_blob_get_bytes(token, item["url"]).decode("utf-8"))
            for item in _blob_list(token, "analyses/")
            if str(item.get("pathname", "")).endswith(".json") and item.get("url")
        ]
        return sorted(analyses, key=lambda a: a.created_at, reverse=True)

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
