import sqlite3
import tempfile
import unittest
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from linggua.app import create_app
from linggua.db import cached, storage_context
from linggua.features import reading


class ReadingTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.client = TestClient(create_app(self.directory.name, start_worker=False))
        self.client.__enter__()
        self.sleep = patch.object(reading, "sleep")
        self.sleep.start()
        self.items = [{"slug": slug, "title": "Space " + slug, "topic": "Science", "excerpt": "A space story"}
                      for slug in ("first", "second")]
        self.calls = []

    def tearDown(self):
        self.sleep.stop()
        self.client.__exit__(None, None, None)
        self.directory.cleanup()

    def upstream(self, url, **kwargs):
        self.calls.append((url, kwargs["params"]))
        data = self.items
        if url.endswith("article.php"):
            slug = kwargs["params"]["slug"]
            item = next(item for item in self.items if item["slug"] == slug)
            data = {**item, "levels": [{"level": n, "title": "Level " + str(n), "summary": "A summary",
                      "content": "Full English paragraph.\n\nSource: Original reporting.\nhttps://example.com/source",
                      "stored_content_sha256": "original-hash"} for n in (1, 2, 3)]}
        return httpx.Response(200, json={"data": data}, request=httpx.Request("GET", url))

    def import_all(self):
        state = self.client.get("/api/reading/sync").json()
        while not state["complete"]:
            response = self.client.post("/api/reading/sync", json={})
            self.assertEqual(response.status_code, 200, response.text)
            state = response.json()
        return state

    def test_entire_catalogue_and_all_levels_survive_restart_without_network(self):
        with patch.object(reading.httpx, "get", side_effect=self.upstream):
            self.assertEqual(self.import_all(), {"saved": 2, "total": 2, "complete": True})
        self.assertEqual(len(self.calls), 3)
        with TestClient(create_app(self.directory.name, start_worker=False)) as reopened, \
                patch.object(reading.httpx, "get", side_effect=AssertionError("No external requests allowed")):
            self.assertEqual(len(reopened.get("/api/reading/articles").json()["data"]), 2)
            for item in self.items:
                story = reopened.get("/api/reading/article/" + item["slug"]).json()["data"]
                self.assertEqual(len(story["levels"]), 3)
                self.assertEqual(story["levels"][0]["stored_content_sha256"], "original-hash")
                self.assertIn("Source:", story["levels"][0]["content"])
                for level in (1, 2, 3):
                    result = reopened.get(f"/api/reading/article/{item['slug']}/level/{level}").json()["data"]
                    self.assertEqual(result["paragraphs"][0], "Full English paragraph.")
            self.assertEqual(len(reopened.get("/api/reading/search?q=SPACE&topic=science&level=2").json()["data"]), 2)
            self.assertEqual(reopened.post("/api/reading/sync", json={}).json()["saved"], 2)
        with storage_context(self.directory.name):
            self.assertIn("Source:", cached(reading.ARTICLE + "second")["data"]["levels"][0]["content"])

    def test_partial_import_resumes_and_never_refetches_saved_articles(self):
        with patch.object(reading.httpx, "get", side_effect=self.upstream):
            self.client.post("/api/reading/sync", json={})
            self.assertEqual(self.client.post("/api/reading/sync", json={}).json()["saved"], 1)
        with patch.object(reading.httpx, "get", side_effect=httpx.ConnectError("offline")):
            self.assertEqual(self.client.post("/api/reading/sync", json={}).status_code, 502)
            self.assertEqual(self.client.get("/api/reading/article/first").status_code, 200)
            self.assertEqual(self.client.get("/api/reading/article/second").status_code, 404)
        with TestClient(create_app(self.directory.name, start_worker=False)) as reopened, \
                patch.object(reading.httpx, "get", side_effect=self.upstream):
            self.assertEqual(reopened.post("/api/reading/sync", json={}).json()["saved"], 2)
        self.assertEqual([params.get("slug") for _, params in self.calls], [None, "first", "second"])

    def test_empty_store_reads_never_start_external_requests(self):
        with patch.object(reading.httpx, "get") as get:
            self.assertEqual(self.client.get("/api/reading/articles").json()["data"], [])
            self.assertEqual(self.client.get("/api/reading/article/first").status_code, 404)
            self.assertFalse(self.client.get("/api/reading/sync").json()["complete"])
            get.assert_not_called()

    def test_invalid_upstream_content_is_not_saved(self):
        request = httpx.Request("GET", "https://newsbylevels.com")
        for data in ["bad", [{"slug": "../private", "title": "Bad", "topic": "Science"}]]:
            with patch.object(reading.httpx, "get", return_value=httpx.Response(200, json={"data": data}, request=request)):
                self.assertEqual(self.client.post("/api/reading/sync", json={}).status_code, 502)
                self.assertEqual(self.client.get("/api/reading/sync").json()["total"], 0)
        with patch.object(reading.httpx, "get", side_effect=self.upstream):
            self.client.post("/api/reading/sync", json={})
        for levels in [[], [{"level": 1, "title": "Title", "summary": "Summary", "content": "Body"}] * 3]:
            with patch.object(reading.httpx, "get", return_value=httpx.Response(200,
                    json={"data": {**self.items[0], "levels": levels}}, request=request)):
                self.assertEqual(self.client.post("/api/reading/sync", json={}).status_code, 502)
                self.assertEqual(self.client.get("/api/reading/sync").json()["saved"], 0)

    def test_rate_limit_preserves_retry_after_and_progress(self):
        response = httpx.Response(429, headers={"Retry-After": "90"}, request=httpx.Request("GET", "https://newsbylevels.com"))
        with patch.object(reading.httpx, "get", return_value=response):
            result = self.client.post("/api/reading/sync", json={})
            self.assertEqual(result.status_code, 429)
            self.assertEqual(result.headers["Retry-After"], "90")
            self.assertFalse(self.client.get("/api/reading/sync").json()["complete"])

    def test_store_is_global_to_database_but_isolated_between_databases(self):
        with patch.object(reading.httpx, "get", side_effect=self.upstream):
            self.import_all()
        with tempfile.TemporaryDirectory() as other, TestClient(create_app(other, start_worker=False)) as isolated:
            self.assertFalse(isolated.get("/api/reading/sync").json()["complete"])
            self.assertEqual(isolated.get("/api/reading/articles").json()["data"], [])

    def test_save_failure_keeps_previous_articles_and_can_resume(self):
        with patch.object(reading.httpx, "get", side_effect=self.upstream):
            self.client.post("/api/reading/sync", json={})
            self.client.post("/api/reading/sync", json={})
            with patch.object(reading, "cache", side_effect=sqlite3.OperationalError("disk full")):
                self.assertEqual(self.client.post("/api/reading/sync", json={}).status_code, 500)
            self.assertEqual(self.client.get("/api/reading/sync").json()["saved"], 1)
            self.assertEqual(self.client.post("/api/reading/sync", json={}).json()["saved"], 2)

    def test_validation(self):
        for url in ["/api/reading/search?level=4", "/api/reading/search?limit=21",
                    "/api/reading/search?q=" + "中" * 41,
                    "/api/reading/article/INVALID", "/api/reading/article/first/level/0"]:
            self.assertEqual(self.client.get(url).status_code, 422, url)
