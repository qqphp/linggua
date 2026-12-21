import httpx
from ..integrations import text_model
from fastapi import APIRouter
from ..contracts import ModelTest, NetworkSettings, Preferences
from .common import error, settings_public, validate_text_url
from ..db import text_model_settings, save_settings, secret, settings
from ..integrations.network import NETWORK_PREFERENCES, PROXY_KEYS, proxy_address
from ..tts_voices import ENGLISH_TTS_VOICES, TTS_VOICES
from pydantic import BaseModel
from ..integrations.youtube_cookies import COOKIE_KEY, parse_cookies

router = APIRouter()


class YouTubeCookies(BaseModel):
    content: str


@router.get("/api/settings/youtube-cookies")
def get_youtube_cookies():
    return {"configured": bool(secret(COOKIE_KEY))}


@router.put("/api/settings/youtube-cookies")
def put_youtube_cookies(data: YouTubeCookies):
    try:
        content, _ = parse_cookies(data.content)
    except ValueError as exc:
        error(str(exc), 422)
    save_settings({}, {COOKIE_KEY: content}, preference_key="youtube_cookie_metadata")
    return get_youtube_cookies()


@router.delete("/api/settings/youtube-cookies")
def delete_youtube_cookies():
    save_settings({}, {COOKIE_KEY: ""}, preference_key="youtube_cookie_metadata")
    return get_youtube_cookies()

@router.get("/api/settings/tts-voices")
def tts_voices():
    return TTS_VOICES

@router.get("/api/settings")
def get_settings():
    return settings_public()

@router.put("/api/settings")
def put_settings(data: Preferences):
    validate_text_url(data.text_url)
    if data.region not in ENGLISH_TTS_VOICES[data.tts_voice]:
        error("所选音色不支持当前百炼地域，请重新选择。", 422)
    try:
        save_settings(data.model_dump(exclude={"text_key","asr_key"}),{"text_key":data.text_key,"asr_key":data.asr_key})
    except ValueError as exc:
        error(str(exc))
    return settings_public()


@router.get("/api/settings/network")
def get_network_settings():
    saved = settings(NETWORK_PREFERENCES)
    result = {}
    for service, key in PROXY_KEYS.items():
        url = secret(key)
        result[service] = {"mode": saved.get(service, "system"), "address": proxy_address(url) if url else ""}
    return result


@router.put("/api/settings/network")
def put_network_settings(data: NetworkSettings):
    modes = {}
    keys = {}
    for service, key in PROXY_KEYS.items():
        config = getattr(data, service)
        modes[service] = config.mode
        if config.mode != "custom":
            continue
        url = (config.url or "").strip()
        if not url and not secret(key):
            error("请填写指定代理的地址及端口。", 422)
        if url:
            try:
                proxy_address(url)
            except (ValueError, httpx.InvalidURL):
                error("请输入有效的 HTTP、HTTPS 或 SOCKS5 代理地址及端口。", 422)
            keys[key] = url
    save_settings(modes, keys, preference_key=NETWORK_PREFERENCES)
    return get_network_settings()


@router.post("/api/settings/test-model")
def test_model(data: ModelTest):
    validate_text_url(data.text_url)
    prefs={"text_url":data.text_url,"model":data.model}
    key=data.text_key
    if key is None:
        _, key = text_model_settings(data.text_url)
    if not key:
        error("请填写当前接口的 API Key。更换接口地址时需重新填写密钥。")
    try:
        return {"text":text_model.explain("paragraph",data.text,"","英译中",prefs,key,use_cache=False)}
    except (httpx.HTTPError,ValueError,KeyError,TypeError,IndexError,AttributeError):
        error("连接测试失败，请检查接口地址、模型名称、密钥和余额。",502)
