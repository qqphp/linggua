import hashlib
import io
import json
import os
import re
import tempfile
import wave

import httpx
from fastapi import APIRouter, Path
from fastapi.responses import FileResponse
from typing import Annotated

from ..contracts import DiscoverArticle, DiscoverTranslation
from ..db import cache, cached, media_dir, secret, settings
from ..integrations import speech, text_model
from ..text import safe_url
from .common import error, settings_public

router = APIRouter(prefix="/api/discover/articles")
ArticleId = Annotated[str, Path(pattern=r"^[a-f0-9]{64}$")]


def original(article_id):
    found = cached("discover:article:"+article_id)
    if not found:
        error("找不到这篇热榜文章，请返回热榜重新打开。",404)
    return found["data"]


def audio_path(article_id):
    return media_dir()/("discover-"+article_id+".wav")


def article_state(article_id):
    item = original(article_id).copy()
    source = item.pop("source")
    translation = cached("discover:translation:"+article_id)
    return {"id":article_id,"item":item,"source":source,
            "translation":translation["data"] if translation else None,
            "audio_url":f"/api/discover/articles/{article_id}/audio" if audio_path(article_id).is_file() else ""}


@router.post("")
def open_article(data: DiscoverArticle):
    if not safe_url(data.url):
        error("请输入有效的原文链接。")
    identity = json.dumps([data.url,data.title,data.author,data.summary],ensure_ascii=False)
    article_id = hashlib.sha256(identity.encode()).hexdigest()
    if not cached("discover:article:"+article_id):
        cache("discover:article:"+article_id,data.model_dump())
    return article_state(article_id)


@router.get("/{article_id}")
def get_article(article_id: ArticleId):
    return article_state(article_id)


@router.post("/{article_id}/translation")
def translate_article(article_id: ArticleId):
    item = original(article_id)
    key = "discover:translation:"+article_id
    saved = cached(key)
    if saved:
        return saved["data"]
    prefs = settings()
    if not prefs.get("text_url") or not prefs.get("model") or not (token := secret("text_key")):
        error("请先在设置中填写文字模型接口、模型名称和 API Key。")
    try:
        material = json.dumps({"title":item["title"],"author":item["author"],"text":item["summary"]},ensure_ascii=False)
        result = text_model.explain("article_translation",material,"","英译中",prefs,token,use_cache=False)
        cleaned = re.sub(r"^\s*```(?:json)?\s*|\s*```\s*$","",result)
        translation = DiscoverTranslation.model_validate_json(cleaned)
        if item["author"] and not translation.author.strip():
            raise ValueError("缺少作者译文")
    except (httpx.HTTPError,ValueError,KeyError,TypeError,IndexError,AttributeError):
        error("全文翻译失败或返回不完整，请检查模型配置后重试。",502)
    cache(key,translation.model_dump())
    return translation.model_dump()


@router.post("/{article_id}/speech")
def generate_audio(article_id: ArticleId):
    item = original(article_id)
    target = audio_path(article_id)
    if target.is_file():
        return {"audio_url":f"/api/discover/articles/{article_id}/audio"}
    prefs = settings_public()
    if not prefs["tts_ready"] or not (token := secret("asr_key")):
        error("请先保存百炼地域、Workspace ID 和 API Key。")
    try:
        text = "\n".join(part for part in (item["title"],item["author"],item["summary"]) if part)
        audio = speech.synthesize(text,prefs,token)
        with wave.open(io.BytesIO(audio),"rb") as clip:
            if not clip.getnframes():
                raise ValueError("音频为空")
    except (httpx.HTTPError,ValueError,KeyError,TypeError,EOFError,wave.Error):
        error("全文配音生成失败，请检查百炼配置和余额后重试。",502)
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=media_dir(),suffix=".wav",delete=False) as output:
            temporary = output.name
            output.write(audio)
        os.replace(temporary,target)
    except OSError:
        error("配音已生成，但本地文件保存失败，请检查磁盘空间后重试。",502)
    finally:
        if temporary and os.path.exists(temporary):
            os.unlink(temporary)
    return {"audio_url":f"/api/discover/articles/{article_id}/audio"}


@router.get("/{article_id}/audio")
def get_audio(article_id: ArticleId):
    original(article_id)
    target = audio_path(article_id)
    if not target.is_file():
        error("尚未生成全文配音。",404)
    return FileResponse(target,media_type="audio/wav")
