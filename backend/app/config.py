"""Runtime settings, read once from environment variables."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parent.parent


def _float_env(name: str, default: float) -> float:
    raw = os.getenv(name)
    return float(raw) if raw else default


def _int_env(name: str, default: int) -> int:
    raw = os.getenv(name)
    return int(raw) if raw else default


def _list_env(name: str, default: list[str]) -> list[str]:
    raw = os.getenv(name)
    if not raw:
        return default
    return [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]


def _is_vercel_runtime() -> bool:
    return bool(os.getenv("VERCEL") or os.getenv("VERCEL_ENV") or os.getenv("AWS_LAMBDA_FUNCTION_NAME"))


def _default_data_dir() -> Path:
    raw = os.getenv("FAIRLENS_DATA_DIR")
    if raw:
        return Path(raw)
    if _is_vercel_runtime():
        return Path("/tmp/fairlens-data")
    return BACKEND_ROOT / "data"


@dataclass(frozen=True)
class Settings:
    version: str = "1.0.0"
    data_dir: Path = field(default_factory=_default_data_dir)

    cors_origins: list[str] = field(
        default_factory=lambda: _list_env(
            "FAIRLENS_CORS_ORIGINS", ["http://localhost:3000", "http://127.0.0.1:3000"]
        )
    )
    # Matches Vercel and v0 preview deployments. Override with an empty string to disable.
    cors_origin_regex: str | None = field(
        default_factory=lambda: os.getenv(
            "FAIRLENS_CORS_ORIGIN_REGEX", r"https://([a-z0-9-]+\.)*(vercel\.app|vusercontent\.net|v0\.app)"
        )
        or None
    )

    max_upload_bytes: int = field(default_factory=lambda: _int_env("FAIRLENS_MAX_UPLOAD_MB", 4) * 1024 * 1024)
    max_rows: int = field(default_factory=lambda: _int_env("FAIRLENS_MAX_ROWS", 1_000_000))
    max_columns: int = 500
    max_groups: int = 200
    upload_ttl_seconds: int = 24 * 60 * 60

    fairness_threshold: float = field(default_factory=lambda: _float_env("FAIRLENS_FAIRNESS_THRESHOLD", 0.8))
    min_sample_size: int = field(default_factory=lambda: _int_env("FAIRLENS_MIN_SAMPLE_SIZE", 30))
    error_gap_threshold: float = field(default_factory=lambda: _float_env("FAIRLENS_ERROR_GAP_THRESHOLD", 0.1))


settings = Settings()
