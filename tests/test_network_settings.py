import json
import os
import tempfile
import unittest
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Event, Thread
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from linggua.app import create_app
from linggua.db import db, storage_context
from linggua.media import transcribe
from linggua.integrations.network import youtube_proxy_args, proxy_options


@contextmanager
def local_endpoint(name):
    requests = []

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_POST(self):
            self.rfile.read(int(self.headers["Content-Length"]))
            requests.append(self.path)
            body = json.dumps({"choices": [{"message": {"content": name}}]}).encode()
            self.send_response(200)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_CONNECT(self):
            requests.append(self.path)
            self.send_error(502)

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        thread = Thread(target=server.serve_forever, kwargs={"poll_interval": .05})
        thread.start()
        try:
            yield f"http://127.0.0.1:{server.server_port}", requests
        finally:
            server.shutdown()
            thread.join()


class NetworkSettingsTests(unittest.TestCase):
    def test_youtube_proxy_is_persistent_and_used_by_extractor(self):
        with tempfile.TemporaryDirectory() as directory:
            with TestClient(create_app(directory, start_worker=False)) as app:
                body = {"text_model": {"mode": "direct"}, "bailian": {"mode": "system"},
                        "youtube": {"mode": "custom", "url": "http://user:private@localhost:7890"}}
                response = app.put("/api/settings/network", json=body)
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["youtube"]["address"], "http://localhost:7890")
                self.assertNotIn("private", response.text)
            with storage_context(directory):
                self.assertEqual(youtube_proxy_args(), ["--proxy", body["youtube"]["url"]])
                self.assertEqual(proxy_options("youtube"), {"proxy": body["youtube"]["url"]})
                from linggua.media import preview
                import subprocess
                with patch("linggua.media.run", side_effect=subprocess.CalledProcessError(1, "yt-dlp")) as run:
                    with self.assertRaises(subprocess.CalledProcessError):
                        preview("wOHrMYlkk10")
                self.assertIn(body["youtube"]["url"], run.call_args.args[0])
            with TestClient(create_app(directory, start_worker=False)) as app:
                body["youtube"] = {"mode": "direct"}
                self.assertEqual(app.put("/api/settings/network", json=body).status_code, 200)
                with storage_context(directory):
                    self.assertEqual(youtube_proxy_args(), ["--proxy", ""])
                body["youtube"] = {"mode": "system"}
                app.put("/api/settings/network", json=body)
                with storage_context(directory):
                    self.assertEqual(youtube_proxy_args(), [])

    def test_preview_reports_youtube_login_requirement_without_raw_errors(self):
        import subprocess
        with tempfile.TemporaryDirectory() as directory, TestClient(create_app(directory, start_worker=False)) as app:
            with patch("linggua.media.preview", side_effect=subprocess.CalledProcessError(
                    1, "yt-dlp", stderr="Sign in to confirm you're not a bot. secret")):
                response = app.post("/api/preview", json={"url": "https://youtu.be/wOHrMYlkk10"})
            self.assertEqual(response.status_code, 502)
            self.assertIn("不是机器人", response.json()["detail"])
            self.assertNotIn("secret", response.text)

    def test_service_requests_use_their_own_proxy_modes(self):
        with (tempfile.TemporaryDirectory() as directory,
              TestClient(create_app(directory, start_worker=False)) as app,
              local_endpoint("direct") as (origin, origin_calls),
              local_endpoint("system") as (system_proxy, system_calls),
              local_endpoint("custom") as (custom_proxy, custom_calls),
              patch.dict(os.environ, {"HTTP_PROXY": system_proxy, "HTTPS_PROXY": system_proxy, "NO_PROXY": ""})):
            settings_url = "/api/settings/network"
            defaults = {service: {"mode": "system", "address": ""} for service in ("text_model", "bailian", "youtube")}
            self.assertEqual(app.get(settings_url).json(), defaults)
            self.assertEqual(app.put("/api/settings", json={
                "text_url": origin, "model": "mock", "workspace": "mock", "asr_key": "fake-asr-key"
            }).status_code, 200)

            def model_test():
                response = app.post("/api/settings/test-model", json={
                    "text_url": origin, "model": "mock", "text_key": "fake-model-key", "text": "Hello"
                })
                self.assertEqual(response.status_code, 200)
                return response.json()["text"]

            self.assertEqual(model_test(), "system")
            self.assertEqual(len(system_calls), 1)
            self.assertEqual(origin_calls, [])
            response = app.put(settings_url, json={
                "text_model": {"mode": "direct"},
                "bailian": {"mode": "custom", "url": custom_proxy.replace("://", "://proxy:fake-proxy-password@")},
            })
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response.json()["bailian"], {"mode": "custom", "address": custom_proxy})
            self.assertEqual(model_test(), "direct")
            self.assertEqual(origin_calls, ["/chat/completions"])
            self.assertEqual(app.post("/api/speech", json={"text": "Hello"}).status_code, 502)
            self.assertEqual(custom_calls, ["mock.cn-beijing.maas.aliyuncs.com:443"])
            self.assertEqual(len(system_calls), 1)
            with storage_context(directory), patch("linggua.media.update"):
                with self.assertRaises(httpx.ProxyError):
                    transcribe({
                        "id": 1, "video_id": "demo", "cloud_id": "test-task",
                        "payload": json.dumps({"region": "cn-beijing", "workspace": "mock"}),
                    }, Event())
            self.assertEqual(custom_calls, ["mock.cn-beijing.maas.aliyuncs.com:443"] * 2)

            response = app.put(settings_url, json={
                "text_model": {"mode": "custom", "url": custom_proxy}, "bailian": {"mode": "system"}
            })
            self.assertEqual(response.status_code, 200)
            self.assertEqual(model_test(), "custom")
            self.assertEqual(custom_calls[-1], origin + "/chat/completions")
            self.assertEqual(app.post("/api/speech", json={"text": "Hello"}).status_code, 502)
            self.assertEqual(system_calls[-1], "mock.cn-beijing.maas.aliyuncs.com:443")
            with storage_context(directory), db() as connection:
                row = connection.execute("SELECT value FROM setting WHERE key='bailian_proxy_url'").fetchone()
                self.assertNotIn(b"fake-proxy-password", row["value"])
            self.assertNotIn("fake-proxy-password", app.get("/api/settings/request-logs").text)

    def test_failed_validation_leaves_both_groups_unchanged_and_saved_address_can_be_reused(self):
        with tempfile.TemporaryDirectory() as directory:
            route = "/api/settings/network"
            with TestClient(create_app(directory, start_worker=False)) as app:
                for invalid in ["", "ftp://localhost:54", "http://localhost", "http://localhost:65536",
                                "http://user:private@localhost:80/path"]:
                    response = app.put(route, json={
                        "text_model": {"mode": "custom", "url": invalid}, "bailian": {"mode": "direct"}
                    })
                    self.assertEqual(response.status_code, 422)
                    self.assertNotIn("private", response.text)
                    self.assertEqual(app.get(route).json()["bailian"]["mode"], "system")
                response = app.put(route, json={
                    "text_model": {"mode": "custom", "url": "socks5h://[::1]:1080"},
                    "bailian": {"mode": "direct"}
                })
                self.assertEqual(response.status_code, 200)
                self.assertEqual(app.put("/api/settings", json={"rate": .9}).status_code, 200)
            with TestClient(create_app(directory, start_worker=False)) as reopened:
                self.assertEqual(reopened.get(route).json(), {
                    "text_model": {"mode": "custom", "address": "socks5h://[::1]:1080"},
                    "bailian": {"mode": "direct", "address": ""},
                    "youtube": {"mode": "system", "address": ""},
                })
                for mode in ("system", "custom"):
                    response = reopened.put(route, json={
                        "text_model": {"mode": mode}, "bailian": {"mode": "direct"}
                    })
                    self.assertEqual(response.status_code, 200)
                    self.assertEqual(response.json()["text_model"]["address"], "socks5h://[::1]:1080")
