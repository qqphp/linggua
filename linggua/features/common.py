import shutil
from ..text import safe_url
from datetime import date
from urllib.parse import urlsplit
from fastapi import HTTPException
from ..db import db, settings
from ..contracts import Preferences
from ..tts_voices import TTS_VOICE_NAMES

def error(message,code=400):
    raise HTTPException(code,message)

def current_day():
    return date.today().isoformat()

def folder_add(c,kind,name):
    c.execute("INSERT OR IGNORE INTO folder(kind,name) VALUES(?,?)",(kind,name))

def settings_public():
    with db() as c:
        keys = {row[0] for row in c.execute("SELECT key FROM setting WHERE key IN ('text_key','asr_key')")}
    fields = Preferences().model_dump(exclude={"asr_key","text_key"})
    saved = settings()
    for field in fields.keys() & saved.keys():
        fields[field] = saved[field]
    if fields["tts_voice"] not in TTS_VOICE_NAMES:
        fields["tts_voice"] = "Cherry"
    return {**fields,"text_ready":"text_key" in keys,"asr_ready":"asr_key" in keys,
            "tts_ready":"asr_key" in keys and bool(fields["workspace"]),
            "ffmpeg":bool(shutil.which("ffmpeg") and shutil.which("ffprobe")),"node":bool(shutil.which("node"))}

def validate_text_url(value):
    if value:
        if not safe_url(value):
            error("请输入有效的接口地址。")
        url = urlsplit(value)
        if url.query or url.fragment or (url.scheme!="https" and url.hostname not in {"127.0.0.1","localhost"}):
            error("请输入 HTTPS 接口地址。本机接口可用 HTTP。")
