from typing import Literal
from pydantic import BaseModel, Field, StringConstraints, field_validator
from .tts_voices import DEFAULT_TTS_VOICE, ENGLISH_TTS_VOICES
from typing_extensions import Annotated

Short = Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=160)]
FolderKind = Literal["video","article","word"]
ActivityKind = Literal["video","article","word","grammar","sound","translate"]

class Folder(BaseModel):
    kind: FolderKind
    name: Short
    previous: str = ""
    description: str = Field(default="",max_length=500)
    sort: int = Field(default=0,ge=0,le=9999)


class FolderRemoval(BaseModel):
    move_to: str = Field(default="",max_length=160)


class Download(BaseModel):
    url: str = Field(max_length=2000)
    collection: Short = "入门练习"
    height: int = Field(default=720,ge=144,le=4320)
    codec: Literal["auto","avc","vp9","av1"] = "auto"
    track: str | None = Field(default=None,max_length=100)
    tracks: list[Annotated[str,StringConstraints(pattern=r"^(?:en|zh|(?:subtitles|automatic_captions):[A-Za-z0-9-]{1,32})$")]] | None = Field(default=None,max_length=200)
    caption_format: Literal["srt","vtt"] = "srt"
    entries: list[str] = Field(default_factory=list,max_length=100)


class Article(BaseModel):
    title: Short
    category: Short = "真实资讯"
    source: str = Field(default="",max_length=120)
    url: str = Field(default="",max_length=2000)
    published: str = Field(default="",max_length=120)
    text: str = Field(min_length=1,max_length=80000)
    cover: str = Field(default="",max_length=2800000)


class WordLearning(BaseModel):
    collocations: list[Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=160)]] = Field(default_factory=list,max_length=3)
    personal_example: str = Field(default="",max_length=1000)
    memory_hint: str = Field(default="",max_length=500)


class Word(WordLearning):
    term: Short
    meaning: Short
    deck: Short = "我的单词"
    sentence: str = Field(default="",max_length=3000)
    source: str = Field(default="",max_length=240)
    phonetic: str = Field(default="",max_length=120)
    source_path: str = Field(default="",max_length=240,pattern=r"^(?:|video/[A-Za-z0-9_-]+(?:/\d+(?:\.\d+)?)?|article/\d+(?:/\d+)?|reading|lesson/[A-Za-z0-9_-]+|translation)$")


class Vocabulary(WordLearning):
    collocations: list[Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=160)]] = Field(min_length=2,max_length=3)
    personal_example: Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=1000)]
    memory_hint: Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=500)]
    meaning: Short
    phonetic: str = Field(default="",max_length=120)
    sentence: Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=3000)]


class Attempt(BaseModel):
    answer: str = Field(max_length=300)
    reveal: bool = False
    hint: bool = False


class Activity(BaseModel):
    kind: ActivityKind
    label: Short
    seconds: int = Field(default=0,ge=0,le=20)
    item: str = ""
    position: float = Field(default=0,ge=0,le=1000000)


class Completion(BaseModel):
    completed: bool


class GrammarProgress(Completion):
    lesson: Short


class Preferences(BaseModel):
    text_url: str = Field(default="",max_length=500)
    model: str = Field(default="",max_length=120)
    workspace: str = Field(default="",pattern=r"^[a-zA-Z0-9-]{0,80}$")
    region: Literal["cn-beijing","ap-southeast-1"] = "cn-beijing"
    voice_us: str = Field(default="",max_length=200)
    voice_gb: str = Field(default="",max_length=200)
    rate: float = Field(default=.8,ge=.5,le=1.25)
    text_key: str | None = Field(default=None,max_length=512)
    asr_key: str | None = Field(default=None,max_length=512)
    tts_voice: str = Field(default=DEFAULT_TTS_VOICE,max_length=80)

    @field_validator("tts_voice")
    @classmethod
    def supported_voice(cls, value):
        if value not in ENGLISH_TTS_VOICES:
            raise ValueError("请选择支持英文配音的系统音色。")
        return value


class ProxySettings(BaseModel):
    mode: Literal["system", "direct", "custom"]
    url: str | None = None


class NetworkSettings(BaseModel):
    text_model: ProxySettings
    bailian: ProxySettings
    youtube: ProxySettings = Field(default_factory=lambda: ProxySettings(mode="system"))


class Help(BaseModel):
    kind: Literal["translation","paragraph","word","comparison","quiz","sentence","vocabulary","grammar","grammar_quiz","writing","dialogue"]
    text: str = Field(min_length=1,max_length=8000)
    context: str = Field(default="",max_length=3000)
    direction: Literal["英译中","中译英"] = "英译中"
    regenerate: bool = False


FeedbackText = Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=1000)]


class Correction(BaseModel):
    id: int = Field(strict=True,ge=1)
    corrected: FeedbackText
    reason: FeedbackText


class WritingFeedback(BaseModel):
    sentences: list[Correction] = Field(min_length=1,max_length=20)


class Dialogue(BaseModel):
    reply: FeedbackText
    zh: FeedbackText
    feedback: FeedbackText
    example: FeedbackText


class Speech(BaseModel):
    text: Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=5000)]


class ModelTest(BaseModel):
    text_url: Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=500)]
    model: Short
    text_key: str | None = Field(default=None,max_length=512)
    text: Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=600)]


class Chinese(BaseModel):
    index: int = Field(ge=0)
    english: str = Field(min_length=1,max_length=8000)
    chinese: str = Field(min_length=1,max_length=12000)



class CaptionTrack(BaseModel):
    id: str
    language: str
    label: str
    primary: bool = False
    subtitle: list[tuple[int,int,str,str,str]]


class CaptionReview(BaseModel):
    track_id: str = Field(min_length=1,max_length=100)
    reference_id: str = Field(default="",max_length=100)


class VideoDetail(BaseModel):
    id: str
    title: str
    duration: float
    collection: str
    subtitle: list[tuple[int,int,str,str,str]]
    caption_tracks: list[CaptionTrack] = Field(default_factory=list)
    unconfirmed_job_id: int | None = None
    position: float
    updated: str
    demo: int
    completed: int

class ArticleDetail(BaseModel):
    id: int
    title: str
    category: str
    source: str
    url: str
    published: str
    body: list[tuple[str,str]]
    position: int
    updated: str
    demo: int
    completed: int
    cover: str

class TaskView(BaseModel):
    id: int
    kind: str
    video_id: str
    state: Literal['queued','running','merging','failed','succeeded']
    progress: int | None
    detail: str
    updated: str
    resumable: int
    error_code: str
    recovery_action: Literal['none','retry','resume','manual_check','fetch_captions']
