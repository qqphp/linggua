import re
import sqlite3
from threading import Lock
from time import monotonic, sleep
from typing import Annotated

import httpx
from fastapi import APIRouter, HTTPException, Path, Query

from ..db import cache, cached, db

router = APIRouter(prefix="/api/reading")
Slug = Annotated[str, Path(pattern=r"^[a-z0-9-]{1,240}$")]
CATALOGUE = "reading:catalogue:v1"
ARTICLE = "reading:article:v1:"
_import_lock = Lock()
_last_request = 0.0


def request(endpoint, **params):
    global _last_request
    sleep(max(0, .6 - (monotonic() - _last_request)))
    _last_request = monotonic()
    try:
        response = httpx.get("https://newsbylevels.com/api/" + endpoint + ".php",
                             params=params, timeout=25,
                             headers={"User-Agent": "Linggua/1.0 (personal English learning)"})
        if response.status_code == 429:
            raise HTTPException(429, "来源请求较多，请稍后重试；已导入的文章会保留。",
                                headers={"Retry-After": response.headers.get("Retry-After", "60")})
        response.raise_for_status()
        result = response.json()
        data = result["data"]
        if endpoint == "articles":
            if not isinstance(data, list) or any(not isinstance(item, dict) or
                    not all(isinstance(item.get(key), str) and item[key] for key in ("slug", "title", "topic")) or
                    not re.fullmatch(r"[a-z0-9-]{1,240}", item["slug"]) for item in data):
                raise ValueError("Invalid catalogue")
            if len({item["slug"] for item in data}) != len(data):
                raise ValueError("Duplicate article")
        else:
            if not isinstance(data, dict) or data.get("slug") != params["slug"] or not all(
                    isinstance(data.get(key), str) and data[key] for key in ("title", "topic")):
                raise ValueError("Wrong article")
            levels = data.get("levels")
            if not isinstance(levels, list) or len(levels) != 3 or any(not isinstance(item, dict) or
                    not all(isinstance(item.get(key), str) for key in ("title", "summary", "content")) or
                    not item["content"].strip() for item in levels):
                raise ValueError("Incomplete article")
            if {item.get("level") for item in levels} != {1, 2, 3}:
                raise ValueError("Missing reading level")
        return data
    except (httpx.HTTPError, ValueError, KeyError, TypeError):
        raise HTTPException(502, "News by Levels 导入失败，请重试；已导入的文章会保留。") from None


def import_state():
    catalogue = cached(CATALOGUE)
    items = catalogue["data"] if catalogue else []
    with db() as c:
        keys = {row[0] for row in c.execute("SELECT key FROM cache WHERE key LIKE ?", (ARTICLE + "%",))}
    missing = [item["slug"] for item in items if ARTICLE + item["slug"] not in keys]
    return items, missing, {"total": len(items), "saved": len(items) - len(missing),
                            "complete": catalogue is not None and not missing}


@router.get("/sync")
def sync_status():
    return import_state()[2]


@router.post("/sync")
def sync_next():
    # Save one whole article per step so leaving the page or restarting never loses earlier work.
    with _import_lock:
        try:
            if not cached(CATALOGUE):
                cache(CATALOGUE, request("articles"))
            else:
                _, missing, _ = import_state()
                if missing:
                    slug = missing[0]
                    cache(ARTICLE + slug, request("article", slug=slug))
            return sync_status()
        except sqlite3.Error:
            raise HTTPException(500, "本地阅读数据保存失败，请检查磁盘空间和写入权限后重试。") from None


@router.get("/articles")
def catalogue():
    saved = cached(CATALOGUE)
    return {"data": saved["data"] if saved else []}


@router.get("/article/{slug}")
def article(slug: Slug):
    saved = cached(ARTICLE + slug)
    if not saved:
        raise HTTPException(404, "这篇文章尚未导入，请返回分级新闻继续导入。")
    return {"data": saved["data"]}


@router.get("/article/{slug}/level/{level}")
def reading_level(slug: Slug, level: Annotated[int, Path(ge=1, le=3)]):
    data = article(slug)["data"]
    version = next(item for item in data["levels"] if item["level"] == level)
    return {"data": {**version, "slug": slug, "article_title": data["title"],
                     "paragraphs": re.split(r"\n\s*\n", version["content"])}}


@router.get("/search")
def search(q: str = Query(default="", max_length=120), topic: str = Query(default="", max_length=60),
           level: int = Query(default=1, ge=1, le=3), limit: int = Query(default=20, ge=1, le=20)):
    if len(q.encode("utf-8")) > 120:
        raise HTTPException(422, "搜索词最多 120 字节，请缩短后重试。")
    items = [item for item in catalogue()["data"] if
             (not topic or item["topic"].casefold() == topic.casefold()) and
             q.casefold() in (item["title"] + " " + item.get("excerpt", "")).casefold()]
    return {"data": items[:limit]}
