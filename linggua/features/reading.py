import hashlib
import io
import json
import os
import re
import sqlite3
import tempfile
import wave
from threading import Lock
from time import monotonic, sleep
from typing import Annotated

import httpx
from fastapi import APIRouter, HTTPException, Path, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field, StringConstraints

from ..db import cache, cached, db, media_dir, secret, settings
from ..integrations import speech, text_model
from .common import settings_public

router = APIRouter(prefix="/api/reading")
Slug = Annotated[str, Path(pattern=r"^[a-z0-9-]{1,240}$")]
Level = Annotated[int, Path(ge=1, le=3)]
ChineseText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=16000)]


class ReadingTranslation(BaseModel):
    title: ChineseText
    summary: ChineseText
    paragraphs: list[ChineseText] = Field(min_length=1, max_length=1000)


CATALOGUE = "reading:catalogue:v1"
ARTICLE = "reading:article:v1:"
_import_lock = Lock()
_last_request = 0.0
_study_lock = Lock()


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


def original(slug):
    saved = cached(ARTICLE + slug)
    if not saved:
        raise HTTPException(404, "这篇文章尚未导入，请返回分级新闻继续导入。")
    return saved["data"]


def study_material(slug, version):
    content = re.split(r"^\s*Sources?\s*:", version["content"], maxsplit=1, flags=re.I | re.M)[0].strip()
    material = {"title": version["title"], "summary": version["summary"],
                "paragraphs": [p.strip() for p in re.split(r"\n\s*\n", content) if p.strip()]}
    identity = json.dumps([slug, version["level"], material], ensure_ascii=False)
    return material, hashlib.sha256(identity.encode()).hexdigest()


def audio_path(identity):
    return media_dir() / ("reading-" + identity + ".wav")


def saved_study(slug, version):
    _, identity = study_material(slug, version)
    translation = cached("reading:translation:v1:" + identity)
    return {"translation": translation["data"] if translation else None,
            "audio_url": f"/api/reading/article/{slug}/level/{version['level']}/audio" if audio_path(identity).is_file() else ""}


@router.get("/article/{slug}")
def article(slug: Slug):
    data = original(slug)
    return {"data": {**data, "levels": [{**item, **saved_study(slug, item)} for item in data["levels"]]}}


@router.get("/article/{slug}/level/{level}")
def reading_level(slug: Slug, level: Level):
    data = article(slug)["data"]
    version = next(item for item in data["levels"] if item["level"] == level)
    return {"data": {**version, "slug": slug, "article_title": data["title"],
                     "paragraphs": re.split(r"\n\s*\n", version["content"])}}


@router.post("/article/{slug}/level/{level}/translation")
def translate(slug: Slug, level: Level):
    version = next(item for item in original(slug)["levels"] if item["level"] == level)
    material, identity = study_material(slug, version)
    key = "reading:translation:v1:" + identity
    with _study_lock:
        saved = cached(key)
        if saved:
            return saved["data"]
        prefs = settings()
        if not prefs.get("text_url") or not prefs.get("model") or not (token := secret("text_key")):
            raise HTTPException(400, "请先在设置中填写文字模型接口、模型名称和 API Key。")
        try:
            result = text_model.explain("reading_translation", json.dumps(material, ensure_ascii=False),
                                        "", "英译中", prefs, token, use_cache=False)
            cleaned = re.sub(r"^\s*```(?:json)?\s*|\s*```\s*$", "", result)
            translated = ReadingTranslation.model_validate_json(cleaned)
            if len(translated.paragraphs) != len(material["paragraphs"]):
                raise ValueError("Incomplete translation")
        except (httpx.HTTPError, ValueError, KeyError, TypeError, IndexError, AttributeError):
            raise HTTPException(502, "中文翻译失败或返回不完整，请检查模型配置后重试。") from None
        try:
            return cache(key, translated.model_dump())["data"]
        except sqlite3.Error:
            raise HTTPException(500, "译文保存失败，请检查磁盘空间和写入权限后重试。") from None


@router.post("/article/{slug}/level/{level}/speech")
def generate_speech(slug: Slug, level: Level):
    version = next(item for item in original(slug)["levels"] if item["level"] == level)
    material, identity = study_material(slug, version)
    target = audio_path(identity)
    url = f"/api/reading/article/{slug}/level/{level}/audio"
    with _study_lock:
        if target.is_file():
            return {"audio_url": url}
        prefs = settings_public()
        if not prefs["tts_ready"] or not (token := secret("asr_key")):
            raise HTTPException(400, "请先保存百炼地域、Workspace ID 和 API Key。")
        try:
            text = "\n\n".join([material["title"], material["summary"], *material["paragraphs"]])
            audio = speech.synthesize(text, prefs, token)
            with wave.open(io.BytesIO(audio), "rb") as clip:
                size = clip.getnframes() * clip.getnchannels() * clip.getsampwidth()
                if size == 0 or len(clip.readframes(clip.getnframes())) != size:
                    raise ValueError("Incomplete audio")
        except (httpx.HTTPError, ValueError, KeyError, TypeError, EOFError, wave.Error):
            raise HTTPException(502, "英文配音生成失败，请检查百炼配置和余额后重试。") from None
        temporary = None
        try:
            with tempfile.NamedTemporaryFile(dir=media_dir(), suffix=".wav", delete=False) as output:
                temporary = output.name
                output.write(audio)
            os.replace(temporary, target)
        except OSError:
            raise HTTPException(500, "配音保存失败，请检查磁盘空间和写入权限后重试。") from None
        finally:
            if temporary and os.path.exists(temporary):
                os.unlink(temporary)
        return {"audio_url": url}


@router.get("/article/{slug}/level/{level}/audio")
def get_audio(slug: Slug, level: Level):
    version = next(item for item in original(slug)["levels"] if item["level"] == level)
    _, identity = study_material(slug, version)
    target = audio_path(identity)
    if not target.is_file():
        raise HTTPException(404, "当前等级尚未生成配音。")
    return FileResponse(target, media_type="audio/wav")


@router.get("/search")
def search(q: str = Query(default="", max_length=120), topic: str = Query(default="", max_length=60),
           level: int = Query(default=1, ge=1, le=3), limit: int = Query(default=20, ge=1, le=20)):
    if len(q.encode("utf-8")) > 120:
        raise HTTPException(422, "搜索词最多 120 字节，请缩短后重试。")
    items = [item for item in catalogue()["data"] if
             (not topic or item["topic"].casefold() == topic.casefold()) and
             q.casefold() in (item["title"] + " " + item.get("excerpt", "")).casefold()]
    return {"data": items[:limit]}
