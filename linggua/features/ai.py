import httpx
import re
import wave
from ..integrations import text_model, speech as speech_provider
from fastapi import APIRouter
from ..contracts import Dialogue, Help, Speech, Vocabulary, WritingFeedback
from .common import error, settings_public
from ..db import NOW, db, secret, text_model_settings, cache, cached
from fastapi.responses import Response

router = APIRouter()


def writing_lines(draft):
    parts = re.split(r'(?<!\bMr\.)(?<!\bMs\.)(?<!\bMrs\.)(?<!\bDr\.)(?<=[.!?。！？])[ \t]+|[\r\n]+', draft)
    lines = [part.strip() for part in parts if part.strip()]
    if len(lines)>20 or len(draft)>3000 or any(len(line)>900 for line in lines):
        error("请分段批改，每次最多 20 句、3000 个字符，每句最多 900 个字符。")
    return [{"id":i,"original":line} for i,line in enumerate(lines,1)]


@router.post("/api/help")
def help_text(data: Help):
    if data.kind in {"writing","dialogue"} and not data.text.strip():
        error("请先填写练习内容。")
    if data.kind=="dialogue" and len(data.text)>1000:
        error("每次对话最多 1000 个字符。")
    text = writing_lines(data.text) if data.kind=="writing" else data.text
    note_key = "grammar:note:"+data.text
    if data.kind=="grammar" and not data.regenerate:
        if saved:=cached(note_key):
            return {"text":saved["data"]}
    prefs, key = text_model_settings()
    if not prefs.get("text_url") or not prefs.get("model") or not key:
        error("请先在设置中填写文字模型接口、模型名称和 API Key。")
    try:
        result=text_model.explain(data.kind,text,data.context,data.direction,prefs,key,use_cache=data.kind not in {"vocabulary","quiz","grammar_quiz","writing","dialogue"} and not (data.kind=="grammar" and data.regenerate))
        if data.kind=="grammar":
            cache(note_key,result)
        if data.kind=="translation":
            with db() as c:
                c.execute("INSERT INTO translation_log(source,direction,result,created) VALUES(?,?,?,?)",
                          (data.text,data.direction,result,NOW()))
        if data.kind in {"quiz","grammar_quiz"}:
            return {"questions":text_model.parse_quiz(result)}
        if data.kind in {"writing","dialogue","vocabulary"}:
            cleaned=re.sub(r"^\s*```(?:json)?\s*|\s*```\s*$","",result)
            if data.kind=="dialogue":
                return Dialogue.model_validate_json(cleaned).model_dump()
            if data.kind=="writing":
                rows=WritingFeedback.model_validate_json(cleaned).sentences
                if [row.id for row in rows]!=[item["id"] for item in text]:
                    raise ValueError("批改顺序不符")
                return {"sentences":[{**item,**row.model_dump()} for item,row in zip(text,rows)]}
            return Vocabulary.model_validate_json(cleaned).model_dump()
        return {"text":result}
    except (httpx.HTTPError,ValueError,KeyError,TypeError,IndexError,AttributeError) as exc:
        if data.kind in {"writing","dialogue"} and not isinstance(exc,httpx.HTTPError):
            error("模型未返回完整的练习反馈，请重试。",502)
        error("文字模型请求失败，请检查配置和余额。",502)

@router.post("/api/speech")
def speech(data: Speech):
    prefs=settings_public()
    if not prefs["tts_ready"] or not (key:=secret("asr_key")):
        error("请先保存百炼地域、Workspace ID 和 API Key。")
    try:
        audio=speech_provider.synthesize(data.text,prefs,key)
    except httpx.HTTPStatusError as exc:
        try:
            body=exc.response.json()
        except ValueError:
            body={}
        if isinstance(body,dict) and body.get("code")=="AllocationQuota.FreeTierOnly":
            error("百炼语音模型免费额度已耗尽，且开启了“免费额度用完即停”（AllocationQuota.FreeTierOnly）。如需付费继续使用，请在百炼控制台关闭该模型的此开关，并确保账户余额充足。",502)
        error(f"百炼语音合成请求失败（HTTP {exc.response.status_code}），请检查百炼权限和余额。",502)
    except (httpx.HTTPError,ValueError,KeyError,TypeError,EOFError,wave.Error):
        error("百炼语音合成未返回可播放的音频，请检查连接后重试。",502)
    return Response(audio,media_type="audio/wav")
