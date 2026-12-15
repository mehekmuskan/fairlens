"""FairLens API entrypoint. Run with: uvicorn app.main:app --reload --port 8000"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app import storage
from app.config import settings
from app.routers import analyses, health, upload

logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        storage.purge_expired_uploads()
    except Exception as exc:  # pragma: no cover - defensive startup guard
        logger.warning("Skipping startup upload purge: %s", exc)
    yield


app = FastAPI(
    title="FairLens API",
    description="Algorithmic bias and fairness inspection for automated decisions.",
    version=settings.version,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=settings.cors_origin_regex,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Accept", "Content-Type"],
    expose_headers=["Content-Disposition"],
    allow_credentials=False,
    max_age=600,
)

app.include_router(health.router)
app.include_router(upload.router)
app.include_router(analyses.router)
