"""Local English ASR. Only a fixed, checksummed model download can use the network."""
import hashlib
import io
import json
import re
import threading
from difflib import SequenceMatcher
from functools import lru_cache
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import unquote
from zipfile import ZipFile

import httpx
from fastapi import APIRouter, Request
from starlette.concurrency import run_in_threadpool
from ..db import ROOT
from .common import error

router = APIRouter()
MODELS = ROOT / 'runtime/asr'
# Apache 2.0, https://alphacephei.com/vosk/models
NAME = 'vosk-model-small-en-us-0.15'
SHA256 = '30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498'
model_lock = threading.Lock()


def install_model():
    response = httpx.get(f'https://alphacephei.com/vosk/models/{NAME}.zip', timeout=45)
    response.raise_for_status()
    if hashlib.sha256(response.content).hexdigest() != SHA256:
        raise ValueError('Incomplete model download')
    MODELS.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=MODELS) as tmp, ZipFile(io.BytesIO(response.content)) as archive:
        archive.extractall(tmp)
        try:
            (Path(tmp)/NAME).rename(MODELS/NAME)
        except FileExistsError:
            pass  # A different process installed the verified model first.


@lru_cache(maxsize=1)
def load_model():
    import vosk
    if not (MODELS/NAME).is_dir():
        install_model()
    vosk.SetLogLevel(-1)
    return vosk.Model(str(MODELS/NAME))


def recognize(pcm):
    import vosk
    with model_lock:
        model = load_model()
    recognizer = vosk.KaldiRecognizer(model,16000)
    recognizer.SetWords(True)
    words = []
    for start in range(0,len(pcm),8000):
        if recognizer.AcceptWaveform(pcm[start:start+8000]):
            words.extend(json.loads(recognizer.Result()).get('result',[]))
    words.extend(json.loads(recognizer.FinalResult()).get('result',[]))
    return words


# CMUdict reference pronunciations mapped to the site's existing American English audio.
SOUNDS = {
    'AA':('ɑ','下巴放低，舌头放低靠后，嘴唇自然放松。'),
    'AE':('æ','嘴角略往两边拉，下巴打开，舌头靠前。'),
    'AH':('ʌ','嘴稍张开，舌头放松居中，短促地发声。'),
    'AH0':('ə','这个音节轻读。嘴和舌头放松，轻轻带过。'),
    'AO':('ɔ','舌头靠后，嘴唇略圆，嘴张开。'),
    'AW':('aʊ','先张大嘴，再把嘴唇收圆，连贯滑过去。'),
    'AY':('aɪ','从张口滑到嘴角微微拉开，连成一个音节。'),
    'B':('b','先闭紧双唇，再松开，避免在后面加一个元音。'),
    'CH':('tʃ','舌尖抵住上齿龈稍后方，再让气流摩擦出来。'),
    'D':('d','舌尖抵在上齿龈再松开，收尾时不要多加一个音节。'),
    'DH':('ð','舌尖轻触上门牙边缘，送气时让声带振动。'),
    'EH':('ɛ','嘴角略拉开，舌头靠前，下巴轻轻放低。'),
    'ER':('ɝ','舌身向后收，舌尖不碰上腭，元音带卷舌色彩。'),
    'EY':('eɪ','从半开口滑向嘴角微拉，保持一个音节。'),
    'F':('f','上牙轻碰下唇，持续送气，声带不振动。'),
    'G':('ɡ','舌后部先顶住软腭再放开，避免额外送气。'),
    'HH':('h','先摆好后面元音的口型，轻轻呼气后接元音。'),
    'IH':('ɪ','嘴唇放松，舌头靠前，声音短而轻。'),
    'IY':('i','舌头抬高靠前，嘴角向两侧微拉。'),
    'JH':('dʒ','舌尖抵在齿龈稍后方，再带着声带振动放开气流。'),
    'K':('k','舌后部顶住软腭，收尾时别在后面多加元音。'),
    'L':('l','舌尖轻抵上齿龈，让气流从舌头两侧通过。'),
    'M':('m','闭住双唇，用鼻腔轻轻哼出声音。'),
    'N':('n','舌尖抵住上齿龈，让气流从鼻腔通过。'),
    'NG':('ŋ','舌尖放松，抬起舌后部，让声音从鼻腔出来。'),
    'OW':('oʊ','嘴唇从微圆到收紧，声音连贯地滑过去。'),
    'OY':('ɔɪ','先把嘴唇收圆，再向两侧轻拉，连成一个音节。'),
    'P':('p','双唇先合拢再松开，收尾时避免增加额外的元音。'),
    'R':('r','舌头向后收，舌尖悬空，不要碰到上腭。'),
    'S':('s','上下牙靠近，让气流从中间通过，声带不振动。'),
    'SH':('ʃ','双唇略向前，舌头稍往后收，持续送气。'),
    'T':('t','舌尖轻抵上齿龈，尤其在词尾，别多读一个元音。'),
    'TH':('θ','舌尖轻靠上门牙边缘，吹出气流，声带不振动。'),
    'UH':('ʊ','嘴唇略圆，舌头放松，声音短一些。'),
    'UW':('u','嘴唇收圆，舌头抬高，平稳发声。'),
    'V':('v','上牙轻碰下唇，送气的同时让声带振动。'),
    'W':('w','双唇收圆，快速滑到下一个元音，上牙不碰下唇。'),
    'Y':('j','舌头抬高靠前，快速滑到后面的元音。'),
    'Z':('z','牙齿轻轻靠近，送气的同时让喉咙振动。'),
    'ZH':('ʒ','嘴唇微微前伸，让气流摩擦出来，同时让声带振动。'),
}


@lru_cache(maxsize=1)
def dictionary():
    import cmudict
    return cmudict.dict()


def tokens(text):
    text = re.sub(r'\bgood bye\b','goodbye',text.lower().replace('’',"'"))
    return re.findall(r"[a-z]+(?:'[a-z]+)*",text)


def coach(reference, text):
    target, actual = tokens(reference), tokens(text)
    changes = []
    # Treat identical dictionary pronunciations (tea/T, two/to) as matches.
    def keys(words):
        return [tuple(dictionary()[w][0]) if w in dictionary() else w for w in words]
    if target:
        for tag,a,b,c,d in SequenceMatcher(None,keys(target),keys(actual),autojunk=False).get_opcodes():
            if tag!='equal':
                changes.append({'expected':' '.join(target[a:b]),'heard':' '.join(actual[c:d])})
    change = next((row for row in changes if row['expected']),None)
    word = change['expected'].split()[0] if change else max(target or actual, key=len, default='')
    heard = change['heard'].split() if change else []
    sounds = dictionary().get(word,[[]])[0]
    other = dictionary().get(heard[0],[[]])[0] if heard else []
    focus = next((s for s in sounds if s.endswith('1')),sounds[0] if sounds else '')
    if other:
        for i,s in enumerate(sounds):
            if i>=len(other) or s.rstrip('012')!=other[i].rstrip('012'):
                focus = s
                break
    symbol,tip = SOUNDS.get(focus if focus=='AH0' else focus.rstrip('012'),('','听示范，把这个词单独读两次，再放回整句。'))
    return {'changes':changes,'word':word,'symbol':symbol,'tip':tip}


def analyze(pcm, reference):
    try:
        words = recognize(pcm)
        text = ' '.join(item['word'] for item in words)
        result = coach(reference,text) if text else None
    except Exception as exc:
        raise RuntimeError('本地识别暂不可用。请确认已安装依赖，首次使用需联网下载约 40 MB 的英文模型。') from exc
    if not result:
        error('没有识别到清晰的英语。靠近麦克风，安静一秒后再说一遍。',422)
    pause = max(zip(words,words[1:]),key=lambda pair:pair[1]['start']-pair[0]['end'],default=None)
    after = pause[0]['word'] if pause and pause[1]['start']-pause[0]['end']>1.2 else ''
    return {**result,'text':text,'pauseAfter':after}


@router.post('/api/pronunciation')
async def pronunciation(request: Request):
    if request.headers.get('content-type')!='audio/pcm':
        error('请使用本页录音。',415)
    reference = unquote(request.headers.get('x-reference',''))
    if len(reference)>1000:
        error('请缩短跟读内容。')
    pcm = bytearray()
    async for chunk in request.stream():
        if len(pcm)+len(chunk)>32000*31:
            error('每次请录制 30 秒以内的回答。',413)
        pcm.extend(chunk)
    if len(pcm)<3200 or len(pcm)%2:
        error('录音太短或不完整，请重新录音。')
    try:
        return await run_in_threadpool(analyze,bytes(pcm),reference)
    except RuntimeError as exc:
        error(str(exc),503)
