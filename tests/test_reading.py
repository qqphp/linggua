import io
import json
import sqlite3
import tempfile
import unittest
import wave
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from linggua.app import create_app
from linggua.db import cache, cached, media_dir, storage_context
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
        self.translation = {"title": "中文标题", "summary": "中文摘要", "paragraphs": ["完整的中文正文。"]}
        prefs = patch.multiple(reading, text_model_settings=lambda: ({"text_url": "https://model.example/v1", "model": "test"}, "test-token"),
                               secret=lambda name: "test-token",
                               settings_public=lambda: {"tts_ready": True, "tts_voice": "Abby_v3.1", "workspace": "test"})
        prefs.start()
        self.addCleanup(prefs.stop)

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
                    self.assertEqual(result["paragraphs"], ["Full English paragraph."])
                    self.assertEqual(result["paragraphs"], story["levels"][level-1]["paragraphs"])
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

    def prepare_study(self):
        with patch.object(reading.httpx, "get", side_effect=self.upstream):
            self.import_all()
        return "/api/reading/article/first/level/1"

    def audio_fixture(self):
        buffer = io.BytesIO()
        with wave.open(buffer, "wb") as audio:
            audio.setnchannels(1)
            audio.setsampwidth(2)
            audio.setframerate(8000)
            audio.writeframes(b"\0\0" * 800)
        return buffer.getvalue()

    def test_study_assets_survive_restart_and_are_separate_for_every_article_and_level(self):
        path = self.prepare_study()
        audio = self.audio_fixture()
        with patch.object(reading.text_model, "explain", return_value=json.dumps(self.translation)) as translate, \
                patch.object(reading.speech, "synthesize", return_value=audio) as synthesize:
            self.assertEqual(self.client.post(path + "/translation", json={}).json(), self.translation)
            url = self.client.post(path + "/speech", json={}).json()["audio_url"]
            material = json.loads(translate.call_args.args[1])
            self.assertEqual(material["paragraphs"], ["Full English paragraph."])
            self.assertNotIn("Source:", synthesize.call_args.args[0])
            self.assertNotIn("https://", synthesize.call_args.args[0])
            self.assertIn("Level 1", synthesize.call_args.args[0])
            self.assertEqual(synthesize.call_args.args[1]["tts_voice"], "Abby_v3.1")
            self.client.post(path + "/translation", json={})
            self.client.post(path + "/speech", json={})
            self.assertEqual(translate.call_count, 1)
            self.assertEqual(synthesize.call_count, 1)
        with TestClient(create_app(self.directory.name, start_worker=False)) as reopened, \
                patch.object(reading.text_model, "explain", side_effect=AssertionError("No model call")), \
                patch.object(reading.speech, "synthesize", side_effect=AssertionError("No speech call")), \
                patch.object(reading, "secret", side_effect=AssertionError("Saved assets need no credentials")):
            versions = reopened.get("/api/reading/article/first").json()["data"]["levels"]
            self.assertEqual(versions[0]["translation"], self.translation)
            self.assertEqual(versions[0]["audio_url"], url)
            self.assertIsNone(versions[1]["translation"])
            self.assertEqual(versions[1]["audio_url"], "")
            self.assertIsNone(reopened.get("/api/reading/article/second").json()["data"]["levels"][0]["translation"])
            self.assertEqual(reopened.get(url).content, audio)
            self.assertEqual(reopened.get(url).headers["content-type"], "audio/wav")
            self.assertEqual(reopened.post(path + "/translation", json={}).json(), self.translation)
            self.assertEqual(reopened.post(path + "/speech", json={}).json()["audio_url"], url)
            self.assertEqual(reopened.get(path.replace("/1", "/2") + "/audio").status_code, 404)

    def test_incomplete_translation_and_bad_audio_are_not_saved_and_can_retry(self):
        path = self.prepare_study()
        for result in ["not json", json.dumps({**self.translation, "paragraphs": []}),
                       json.dumps({**self.translation, "paragraphs": ["一段", "多余的一段"]}),
                       json.dumps({**self.translation, "paragraphs": [" "]})]:
            with patch.object(reading.text_model, "explain", return_value=result):
                self.assertEqual(self.client.post(path + "/translation", json={}).status_code, 502)
                self.assertIsNone(self.client.get(path).json()["data"]["translation"])
        for audio in [b"invalid audio", self.audio_fixture()[:-30]]:
            with patch.object(reading.speech, "synthesize", return_value=audio):
                self.assertEqual(self.client.post(path + "/speech", json={}).status_code, 502)
                self.assertEqual(self.client.get(path + "/audio").status_code, 404)
        with patch.object(reading.text_model, "explain", return_value=json.dumps(self.translation)), \
                patch.object(reading.speech, "synthesize", return_value=self.audio_fixture()):
            self.assertEqual(self.client.post(path + "/translation", json={}).status_code, 200)
            self.assertEqual(self.client.post(path + "/speech", json={}).status_code, 200)

    def test_audio_save_failure_removes_temporary_file_and_translation_save_failure_is_reported(self):
        path = self.prepare_study()
        with patch.object(reading.speech, "synthesize", return_value=self.audio_fixture()), \
                patch.object(reading.os, "replace", side_effect=OSError("disk full")):
            self.assertEqual(self.client.post(path + "/speech", json={}).status_code, 500)
            self.assertEqual(self.client.get(path + "/audio").status_code, 404)
        with storage_context(self.directory.name):
            self.assertEqual(list(media_dir().glob("*.wav")), [])
        with patch.object(reading.text_model, "explain", return_value=json.dumps(self.translation)), \
                patch.object(reading, "cache", side_effect=sqlite3.OperationalError("disk full")):
            self.assertEqual(self.client.post(path + "/translation", json={}).status_code, 500)
            self.assertIsNone(self.client.get(path).json()["data"]["translation"])

    def test_content_change_does_not_reuse_a_translation_or_audio_for_old_text(self):
        path = self.prepare_study()
        with patch.object(reading.text_model, "explain", return_value=json.dumps(self.translation)), \
                patch.object(reading.speech, "synthesize", return_value=self.audio_fixture()):
            self.client.post(path + "/translation", json={})
            self.client.post(path + "/speech", json={})
        with storage_context(self.directory.name):
            data = cached(reading.ARTICLE + "first")["data"]
            data["levels"][0]["content"] = "Changed English paragraph."
            cache(reading.ARTICLE + "first", data)
        version = self.client.get(path).json()["data"]
        self.assertIsNone(version["translation"])
        self.assertEqual(version["audio_url"], "")

    def test_missing_configuration_and_invalid_routes_do_not_generate(self):
        path = self.prepare_study()
        with patch.object(reading, "text_model_settings", return_value=({}, "")), \
                patch.object(reading, "secret", return_value=""), \
                patch.object(reading.text_model, "explain") as translate, \
                patch.object(reading.speech, "synthesize") as synthesize:
            self.assertEqual(self.client.post(path + "/translation", json={}).status_code, 400)
            self.assertEqual(self.client.post(path + "/speech", json={}).status_code, 400)
            for suffix in ("translation", "speech", "audio"):
                method = self.client.get if suffix == "audio" else self.client.post
                self.assertEqual(method(path.replace("/1", "/4") + "/" + suffix).status_code, 422)
                self.assertEqual(method(path.replace("first", "unknown") + "/" + suffix).status_code, 404)
            translate.assert_not_called()
            synthesize.assert_not_called()

    def test_model_truncation_is_rejected_even_if_the_json_is_valid(self):
        path = self.prepare_study()
        response = httpx.Response(200, json={"choices": [{"finish_reason": "length",
                                  "message": {"content": json.dumps(self.translation)}}]},
                                  request=httpx.Request("POST", "https://model.example/v1/chat/completions"))
        with patch.object(reading.text_model.httpx, "post", return_value=response):
            self.assertEqual(self.client.post(path + "/translation", json={}).status_code, 502)
            self.assertIsNone(self.client.get(path).json()["data"]["translation"])
