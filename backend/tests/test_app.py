from __future__ import annotations

import json
import os
import tempfile
import unittest
from dataclasses import replace
from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from app import storage
from app.config import _default_data_dir, settings
from app.main import app


SAMPLE_CSV = (
    b"gender,region,decision,outcome\n"
    + b"Female,Urban,approved,repaid\n" * 20
    + b"Female,Rural,rejected,repaid\n" * 15
    + b"Male,Urban,approved,repaid\n" * 25
    + b"Male,Rural,approved,defaulted\n" * 15
)


class FairLensBackendTests(unittest.TestCase):
    def setUp(self) -> None:
        self._tmp = tempfile.TemporaryDirectory()
        self.tmp_dir = Path(self._tmp.name)
        self._orig_data_dir = settings.data_dir
        object.__setattr__(settings, "data_dir", self.tmp_dir)
        os.environ.pop("BLOB_READ_WRITE_TOKEN", None)

    def tearDown(self) -> None:
        object.__setattr__(settings, "data_dir", self._orig_data_dir)
        os.environ.pop("BLOB_READ_WRITE_TOKEN", None)
        self._tmp.cleanup()

    def test_local_filesystem_storage_fallback(self) -> None:
        dataset_id = storage.save_upload(SAMPLE_CSV, "sample.csv")
        loaded = storage.load_upload(dataset_id)
        self.assertIsNotNone(loaded)
        assert loaded is not None
        self.assertEqual(loaded[0], SAMPLE_CSV)
        self.assertEqual(loaded[1], "sample.csv")

        client = TestClient(app)
        resp = client.post(
            "/api/analyses",
            data={
                "group_column": "gender",
                "decision_column": "decision",
                "outcome_column": "outcome",
                "positive_decision": "approved",
                "positive_outcome": "repaid",
                "intersectional_column": "region",
                "dataset_id": dataset_id,
            },
        )
        self.assertEqual(resp.status_code, 200, resp.text)
        body = resp.json()
        self.assertIsNotNone(body["intersectional"])
        self.assertEqual(body["intersectional"]["columns"], ["gender", "region"])

        fetched = storage.get_analysis(body["id"])
        self.assertIsNotNone(fetched)
        self.assertEqual(len(storage.list_summaries()), 1)
        self.assertEqual(storage.stats().total_analyses, 1)

    def test_api_endpoints_and_4mb_limit(self) -> None:
        client = TestClient(app)

        health = client.get("/api/health")
        self.assertEqual(health.status_code, 200)
        self.assertEqual(health.json()["status"], "ok")

        upload = client.post("/api/upload", files={"file": ("loan.csv", SAMPLE_CSV, "text/csv")})
        self.assertEqual(upload.status_code, 200, upload.text)
        self.assertEqual(upload.json()["row_count"], 75)

        analyze = client.post(
            "/api/analyses",
            files={"file": ("loan.csv", SAMPLE_CSV, "text/csv")},
            data={
                "group_column": "gender",
                "decision_column": "decision",
                "outcome_column": "outcome",
                "positive_decision": "approved",
                "positive_outcome": "repaid",
                "intersectional_column": "region",
            },
        )
        self.assertEqual(analyze.status_code, 200, analyze.text)
        analysis_id = analyze.json()["id"]

        self.assertEqual(client.get(f"/api/analyses/{analysis_id}").status_code, 200)
        self.assertEqual(client.get("/api/analyses").status_code, 200)
        self.assertEqual(client.get("/api/stats").status_code, 200)

        for fmt, ctype in (("csv", "text/csv"), ("json", "application/json"), ("pdf", "application/pdf")):
            rep = client.get(f"/api/reports/{analysis_id}?format={fmt}")
            self.assertEqual(rep.status_code, 200)
            self.assertIn(ctype, rep.headers["content-type"])

        oversized = b"a,b,c\n" + b"1,2,3\n" * (800 * 1024)  # > 4 MB
        too_big = client.post("/api/upload", files={"file": ("big.csv", oversized, "text/csv")})
        self.assertEqual(too_big.status_code, 413)

    def test_vercel_blob_storage_http_api(self) -> None:
        store: dict[str, tuple[bytes, str]] = {}
        now = datetime.now(timezone.utc)
        old_ts = (now - timedelta(days=3)).isoformat().replace("+00:00", "Z")
        fresh_ts = now.isoformat().replace("+00:00", "Z")
        timestamps: dict[str, str] = {}

        def handler(request: httpx.Request) -> httpx.Response:
            self.assertEqual(request.headers.get("authorization"), "Bearer vercel_blob_rw_store123_secret")
            url_str = str(request.url)

            if request.method == "PUT" and url_str.startswith(f"{storage.BLOB_API_BASE}/?"):
                self.assertEqual(request.headers.get("x-api-version"), storage.BLOB_API_VERSION)
                self.assertEqual(request.headers.get("x-vercel-blob-store-id"), "store123")
                self.assertEqual(request.headers.get("x-vercel-blob-access"), "private")
                self.assertEqual(request.headers.get("x-add-random-suffix"), "0")
                self.assertEqual(request.headers.get("x-allow-overwrite"), "1")
                self.assertTrue(request.headers.get("x-content-type"))
                pathname = request.url.params.get("pathname", "")
                self.assertTrue(pathname)
                store[pathname] = (request.content, request.headers.get("content-type", "application/octet-stream"))
                timestamps.setdefault(pathname, fresh_ts)
                blob_url = f"https://store123.public.blob.vercel-storage.com/{pathname}"
                return httpx.Response(200, json={"url": blob_url, "pathname": pathname})

            if request.method == "GET" and url_str.startswith(storage.BLOB_API_BASE):
                prefix = request.url.params.get("prefix", "")
                blobs = [
                    {
                        "url": f"https://store123.public.blob.vercel-storage.com/{p}",
                        "pathname": p,
                        "size": len(data),
                        "uploadedAt": timestamps.get(p, fresh_ts),
                    }
                    for p, (data, _) in store.items()
                    if p.startswith(prefix)
                ]
                return httpx.Response(200, json={"blobs": blobs, "hasMore": False})

            if request.method == "GET" and url_str.startswith("https://store123.public.blob.vercel-storage.com/"):
                pathname = url_str.split(".com/", 1)[1]
                if pathname not in store:
                    return httpx.Response(404)
                data, ctype = store[pathname]
                return httpx.Response(200, content=data, headers={"content-type": ctype})

            if request.method == "DELETE" and url_str == storage.BLOB_API_BASE:
                payload = json.loads(request.content.decode("utf-8"))
                for del_url in payload.get("urls", []):
                    pathname = del_url.split(".com/", 1)[1]
                    store.pop(pathname, None)
                return httpx.Response(200, json={})

            return httpx.Response(404)

        mock_client = httpx.Client(transport=httpx.MockTransport(handler))
        with patch.dict(os.environ, {"BLOB_READ_WRITE_TOKEN": "vercel_blob_rw_store123_secret"}), patch.object(
            storage, "_client", return_value=mock_client
        ):
            dataset_id = storage.save_upload(SAMPLE_CSV, "blob.csv")
            loaded = storage.load_upload(dataset_id)
            self.assertEqual(loaded, (SAMPLE_CSV, "blob.csv"))

            # Mark upload expired and verify purge deletes it via DELETE API.
            timestamps[f"uploads/{dataset_id}.csv"] = old_ts
            timestamps[f"uploads/{dataset_id}.name"] = old_ts
            storage.purge_expired_uploads()
            self.assertIsNone(storage.load_upload(dataset_id))

            client = TestClient(app)
            resp = client.post(
                "/api/analyses",
                files={"file": ("blob.csv", SAMPLE_CSV, "text/csv")},
                data={
                    "group_column": "gender",
                    "decision_column": "decision",
                    "outcome_column": "outcome",
                    "positive_decision": "approved",
                    "positive_outcome": "repaid",
                },
            )
            self.assertEqual(resp.status_code, 200, resp.text)
            analysis_id = resp.json()["id"]
            self.assertIsNotNone(storage.get_analysis(analysis_id))
            self.assertEqual(len(storage.list_analyses()), 1)
            self.assertEqual(storage.stats().total_analyses, 1)

    def test_vercel_runtime_defaults_to_tmp_and_startup_survives_readonly(self) -> None:
        with patch.dict(os.environ, {"VERCEL": "1"}, clear=False):
            os.environ.pop("FAIRLENS_DATA_DIR", None)
            self.assertEqual(_default_data_dir(), Path("/tmp/fairlens-data"))

        # Even if data_dir points to a read-only/unwritable location, startup purge must not crash.
        with patch.object(Path, "iterdir", side_effect=OSError(30, "Read-only file system")):
            (self.tmp_dir / "uploads").mkdir(parents=True, exist_ok=True)
            storage.purge_expired_uploads()

        # Lifespan startup with missing uploads dir must not create /var/task/data or raise.
        missing_dir = self.tmp_dir / "nonexistent-data-dir"
        object.__setattr__(settings, "data_dir", missing_dir)
        with TestClient(app) as client:
            resp = client.get("/api/health")
            self.assertEqual(resp.status_code, 200)
        self.assertFalse(missing_dir.exists())

    def test_vercel_blob_put_defaults_to_private_and_handles_400(self) -> None:
        calls: list[str] = []

        def handler(request: httpx.Request) -> httpx.Response:
            calls.append(request.headers.get("x-vercel-blob-access", ""))
            return httpx.Response(200, json={"url": "https://store123.private.blob.vercel-storage.com/a.json"})

        os.environ.pop("FAIRLENS_BLOB_ACCESS", None)
        with patch.object(storage, "_client", return_value=httpx.Client(transport=httpx.MockTransport(handler))):
            storage._blob_put("vercel_blob_rw_store123_secret", "analyses/a.json", b"{}", "application/json")
        self.assertEqual(calls, ["private"])

        with patch.dict(os.environ, {"FAIRLENS_BLOB_ACCESS": "public"}):
            with patch.object(storage, "_client", return_value=httpx.Client(transport=httpx.MockTransport(handler))):
                storage._blob_put("vercel_blob_rw_store123_secret", "analyses/a.json", b"{}", "application/json")
        self.assertEqual(calls, ["private", "public"])

        def bad_request_handler(_: httpx.Request) -> httpx.Response:
            return httpx.Response(400, json={"error": {"message": "Invalid pathname"}})

        with patch.object(storage, "_client", return_value=httpx.Client(transport=httpx.MockTransport(bad_request_handler))):
            with self.assertRaises(httpx.HTTPStatusError):
                storage._blob_put("vercel_blob_rw_store123_secret", "bad//path", b"{}", "application/json")


if __name__ == "__main__":
    unittest.main()
