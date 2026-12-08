import io
import textwrap
import wave
import httpx
from urllib.parse import urlsplit
from ..request_log import request

def synthesize(text, config, token):
    region=config.get("region","cn-beijing")
    workspace=config["workspace"]
    origin=f"https://{workspace}.{region}.maas.aliyuncs.com"
    endpoint=origin+"/api/v1/services/aigc/multimodal-generation/generation"
    result=io.BytesIO()
    audio_format=None
    with httpx.Client(timeout=45) as client, wave.open(result,"wb") as audio:
        for chunk in textwrap.wrap(text,width=600,break_on_hyphens=False):
            response=request("语音配音", "POST", endpoint, client=client,headers={"Authorization":"Bearer "+token},json={
                "model":"qwen3-tts-flash",
                "input":{"text":chunk,"voice":config.get("tts_voice","Cherry"),"language_type":"English"},
            }).raise_for_status().json()
            link=urlsplit(response["output"]["audio"]["url"])
            if (link.scheme not in {"http","https"} or link.username or link.port
                    or not (link.hostname or "").endswith(".aliyuncs.com")):
                raise ValueError("百炼返回的音频地址无效。")
            content=client.get(link._replace(scheme="https").geturl()).raise_for_status().content
            with wave.open(io.BytesIO(content),"rb") as clip:
                params=(clip.getnchannels(),clip.getsampwidth(),clip.getframerate())
                if audio_format is None:
                    audio_format=params
                    channels,width,rate=params
                    audio.setnchannels(channels)
                    audio.setsampwidth(width)
                    audio.setframerate(rate)
                if params!=audio_format or clip.getnframes()==0:
                    raise ValueError("百炼返回的音频格式不一致或为空。")
                audio.writeframes(clip.readframes(clip.getnframes()))
    return result.getvalue()
