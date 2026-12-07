import httpx
from ..integrations import text_model
from fastapi import APIRouter
from ..contracts import ModelTest, Preferences
from .common import error, settings_public, validate_text_url
from ..db import save_settings, secret, settings
from ..tts_voices import TTS_VOICES

router = APIRouter()

@router.get("/api/settings/tts-voices")
def tts_voices():
    return TTS_VOICES

@router.get("/api/settings")
def get_settings():
    return settings_public()

@router.put("/api/settings")
def put_settings(data: Preferences):
    validate_text_url(data.text_url)
    save_settings(data.model_dump(exclude={"text_key","asr_key"}),{"text_key":data.text_key,"asr_key":data.asr_key})
    return settings_public()

@router.post("/api/settings/test-model")
def test_model(data: ModelTest):
    validate_text_url(data.text_url)
    prefs={"text_url":data.text_url,"model":data.model}
    key=data.text_key
    if key is None and settings().get("text_url","").rstrip("/")==data.text_url.rstrip("/"):
        key=secret("text_key")
    if not key:
        error("请填写当前接口的 API Key。更换接口地址时需重新填写密钥。")
    try:
        return {"text":text_model.explain("paragraph",data.text,"","英译中",prefs,key,use_cache=False)}
    except (httpx.HTTPError,ValueError,KeyError,TypeError,IndexError,AttributeError):
        error("连接测试失败，请检查接口地址、模型名称、密钥和余额。",502)
