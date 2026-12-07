import json
from pathlib import Path

TTS_VOICES = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf-8"))
TTS_VOICE_NAMES = frozenset(voice["voice"] for voice in TTS_VOICES["voices"])
