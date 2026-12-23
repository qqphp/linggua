import io
import textwrap
import wave
import httpx
from urllib.parse import urlsplit
from ..request_log import request
from ..tts_voices import TTS_MODEL, effective_voice
from .network import proxy_options

def synthesize(text, config, token):
    region=config.get("region","cn-beijing")
    workspace=config["workspace"]
    origin=f"https://{workspace}.{region}.maas.aliyuncs.com"
    endpoint=origin+"/api/v1/services/audio/tts/SpeechSynthesizer"
    voice=effective_voice(config.get("tts_voice"), region)
    result=io.BytesIO()
    audio_format=None
    with httpx.Client(timeout=45,**proxy_options("bailian")) as client, wave.open(result,"wb") as audio:
        # Keep closing an empty WAV from masking a failed provider request.
        audio.setparams((1,2,24000,0,"NONE","not compressed"))
        for chunk in textwrap.wrap(text,width=600,break_on_hyphens=False):
            response=request("语音配音", "POST", endpoint, client=client,headers={"Authorization":"Bearer "+token},json={
                "model":TTS_MODEL,
                "input":{"text":chunk,"voice":voice,"format":"wav","sample_rate":24000,"language_hints":["en"]},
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
