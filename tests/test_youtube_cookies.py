import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

from linggua.app import create_app
from linggua.db import db, secret, storage_context
from linggua.integrations.youtube_cookies import COOKIE_KEY, parse_cookies, request_cookies
from linggua.media import YTDLP, run


COOKIES = ("# Netscape HTTP Cookie File\n"
           ".youtube.com\tTRUE\t/\tTRUE\t0\tSID\tfake-youtube-session\n"
           ".example.com\tTRUE\t/\tTRUE\t0\tSID\tunrelated-secret\n"
           ".youtube.com\tTRUE\t/\tTRUE\t1\tOLD\texpired-secret\n")


class YouTubeCookieTests(unittest.TestCase):
    def test_import_persistence_encryption_filtering_and_clear(self):
        with tempfile.TemporaryDirectory() as directory:
            route = "/api/settings/youtube-cookies"
            with TestClient(create_app(directory, start_worker=False)) as app:
                self.assertEqual(app.get(route).json(), {"configured": False})
                response = app.put(route, json={"content": COOKIES})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json(), {"configured": True})
                self.assertNotIn("fake-youtube-session", response.text)
                with storage_context(directory), db() as c:
                    encrypted = c.execute("SELECT value FROM setting WHERE key=?", (COOKIE_KEY,)).fetchone()[0]
                    self.assertNotIn(b"fake-youtube-session", encrypted)
                    saved = secret(COOKIE_KEY)
                    self.assertNotIn("unrelated-secret", saved)
                    self.assertNotIn("expired-secret", saved)
                for invalid in ["", "not cookies: private-secret", "# Netscape HTTP Cookie File\n", COOKIES.replace('youtube.com', 'example.com'), 'x' * (1024 * 1024 + 1)]:
                    result = app.put(route, json={"content": invalid})
                    self.assertEqual(result.status_code, 422)
                    self.assertNotIn("private-secret", result.text)
                    self.assertEqual(app.get(route).json(), {"configured": True})
            with TestClient(create_app(directory, start_worker=False)) as app:
                self.assertEqual(app.get(route).json(), {"configured": True})
                with storage_context(directory):
                    self.assertEqual([(c.name, c.value) for c in request_cookies()], [("SID", "fake-youtube-session")])
                self.assertEqual(app.delete(route).json(), {"configured": False})
                with storage_context(directory):
                    self.assertIsNone(request_cookies())
                    self.assertEqual(secret(COOKIE_KEY), "")

    def test_extractor_cookie_file_exists_during_process_and_is_removed_after_failure(self):
        content, _ = parse_cookies(COOKIES)
        paths = []

        def extract(command, **kwargs):
            path = Path(command[command.index("--cookies") + 1])
            paths.append(path)
            self.assertIn("fake-youtube-session", path.read_text(encoding="utf-8"))
            raise subprocess.CalledProcessError(1, command)

        with patch("linggua.integrations.youtube_cookies.secret", return_value=content), patch("linggua.media.subprocess.run", side_effect=extract):
            with self.assertRaises(subprocess.CalledProcessError):
                run(YTDLP + ["--skip-download", "https://youtu.be/wOHrMYlkk10"], 5)
        self.assertEqual(len(paths), 1)
        self.assertFalse(paths[0].exists())
