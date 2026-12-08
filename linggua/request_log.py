import json
import re
from urllib.parse import parse_qs, parse_qsl, unquote, urlencode, urlsplit, urlunsplit

import httpx

from .db import NOW, db

HIDDEN = "[已隐藏]"
CATEGORIES = ("文本大模型", "语音配音", "YouTube解析")


def sensitive(key):
    name = re.sub(r"[^a-z0-9]", "", str(key).lower())
    return any(part in name for part in ("authorization", "apikey", "token", "password", "secret",
                                        "signature", "credential", "cookie")) or name in {
        "key", "sig", "s", "lsig", "policy", "ossaccesskeyid", "accesskeyid", "pot", "spc", "n"}


def scrub_url(value):
    try:
        parsed = urlsplit(value)
        host = parsed.netloc.rsplit("@", 1)[-1]
        query = [(key, HIDDEN if sensitive(key) else scrub(item)) for key, item in parse_qsl(parsed.query, keep_blank_values=True)]
        parts = parsed.path.split('/')
        for index in range(len(parts)-1):
            if sensitive(unquote(parts[index])):
                parts[index+1] = HIDDEN
        return urlunsplit((parsed.scheme, host, '/'.join(parts), urlencode(query), ""))
    except ValueError:
        return HIDDEN


def scrub(value):
    if isinstance(value, dict):
        return {str(key): HIDDEN if sensitive(key) else scrub(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [scrub(item) for item in value]
    if isinstance(value, str):
        value = re.sub(r"\bBearer\s+[^\s\"']+|\bsk-[A-Za-z0-9_-]+", HIDDEN, value, flags=re.I)
        return re.sub(r"(?:https?|oss)://[^\s<>\"']+", lambda match: scrub_url(match[0]), value)
    return value


def record(category, method, url, parameters=None, headers=None):
    if category not in CATEGORIES:
        return
    query = parse_qs(urlsplit(str(url)).query, keep_blank_values=True)
    payload = {"url": scrub_url(str(url)), "parameters": scrub({**({"query": query} if query else {}), **(parameters or {})})}
    body = json.dumps(payload, ensure_ascii=False)
    for key, value in (headers or {}).items():
        if sensitive(key):
            for secret in (str(value), str(value).split(" ", 1)[-1]):
                if len(secret) >= 6:
                    body = body.replace(json.dumps(secret, ensure_ascii=False)[1:-1], HIDDEN)
    safe = json.loads(body)
    with db() as c:
        c.execute("INSERT INTO request_log(category,created,method,url,parameters) VALUES(?,?,?,?,?)",
                  (category, NOW(), method.upper(), safe["url"], json.dumps(safe["parameters"], ensure_ascii=False)))


def request(category, method, url, *, client=None, **kwargs):
    parameters = {name: kwargs[name] for name in ("params", "json", "data") if name in kwargs}
    record(category, method, url, parameters, kwargs.get("headers"))
    return getattr(client if client is not None else httpx, method.lower())(url, **kwargs)
