from contextlib import contextmanager
from http.cookiejar import MozillaCookieJar, LoadError
from pathlib import Path
import tempfile
import warnings

from ..db import secret

COOKIE_KEY = "youtube_cookies"
MAX_COOKIE_SIZE = 1024 * 1024


@contextmanager
def cookie_file(content=None):
    content = secret(COOKIE_KEY) if content is None else content
    if not content:
        yield None
        return
    with tempfile.TemporaryDirectory(prefix="linggua-cookies-") as folder:
        path = Path(folder) / "cookies.txt"
        path.write_text(content, encoding="utf-8")
        try:
            yield path
        finally:
            path.unlink(missing_ok=True)


def parse_cookies(content):
    if len(content.encode("utf-8")) > MAX_COOKIE_SIZE:
        raise ValueError("Cookie 文件不能超过 1 MB。")
    content = content.lstrip("\ufeff").replace("\r\n", "\n")
    lines = []
    for line in content.splitlines():
        fields = line.split("\t")
        if len(fields) == 7 and fields[4] == "0":
            fields[4] = ""
            line = "\t".join(fields)
        lines.append(line)
    content = "\n".join(lines) + "\n"
    with cookie_file(content) as path:
        if path is None:
            raise ValueError("请选择 Netscape 格式的 Cookie 文件。")
        jar = MozillaCookieJar(str(path))
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore")
                jar.load(ignore_discard=True, ignore_expires=True)
        except (LoadError, ValueError, OSError):
            raise ValueError("Cookie 文件格式无效，请导出 Netscape cookies.txt 文件。") from None
        for cookie in list(jar):
            domain = cookie.domain.lstrip(".").lower()
            if not (domain == "youtube.com" or domain.endswith(".youtube.com")) or cookie.is_expired():
                jar.clear(cookie.domain, cookie.path, cookie.name)
        if not list(jar):
            raise ValueError("文件中没有未过期的 YouTube Cookie，请重新登录并导出。")
        jar.save(ignore_discard=True, ignore_expires=True)
        return path.read_text(encoding="utf-8"), jar


def request_cookies():
    content = secret(COOKIE_KEY)
    return parse_cookies(content)[1] if content else None
