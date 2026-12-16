import json
from pathlib import Path

TTS_VOICES = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf-8"))
TTS_MODEL = TTS_VOICES["model"]
DEFAULT_TTS_VOICE = TTS_VOICES["default_voice"]
ENGLISH_TTS_VOICES = {
    voice["voice"]: voice["regions"] for voice in TTS_VOICES["voices"] if "英语" in voice["languages"]
}


def effective_voice(voice, region):
    return voice if region in ENGLISH_TTS_VOICES.get(voice, ()) else DEFAULT_TTS_VOICE
