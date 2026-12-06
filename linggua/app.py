import json
import base64
import binascii
import re
import shutil
import sqlite3
import wave
import subprocess
import threading
import tempfile
from pathlib import Path
from contextlib import asynccontextmanager
from datetime import date, timedelta
from typing import Literal
from urllib.parse import urlsplit

import httpx
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, StringConstraints
from starlette.middleware.trustedhost import TrustedHostMiddleware
from typing_extensions import Annotated

from . import media, sources
from .db import MEDIA, NOW, ROOT, db, initialize, rows, save_settings, secret, settings

@asynccontextmanager
async def lifespan(_app):
    initialize()
    stop = threading.Event()
    runner = threading.Thread(target=media.worker,args=(stop,),daemon=True)
    runner.start()
    yield
    stop.set()
    media.WAKE.set()
    runner.join(2)

app = FastAPI(title="灵瓜",lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware,allowed_hosts=["localhost","127.0.0.1","testserver"])

@app.middleware("http")
async def local_writes(request: Request, call_next):
    origin = request.headers.get("origin")
    if request.method not in {"GET","HEAD","OPTIONS"} and origin and origin != str(request.base_url).rstrip("/"):
        return JSONResponse({"detail":"仅允许灵瓜页面发起此操作。"},status_code=403)
    return await call_next(request)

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
    permission: bool = False
    height: int = Field(default=720,ge=144,le=4320)
    codec: Literal["auto","avc","vp9","av1"] = "auto"
    track: str | None = Field(default=None,max_length=100)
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

class Word(BaseModel):
    term: Short
    meaning: Short
    deck: Short = "我的单词"
    sentence: str = Field(default="",max_length=3000)
    source: str = Field(default="",max_length=240)
    phonetic: str = Field(default="",max_length=120)

class Vocabulary(BaseModel):
    meaning: Short
    phonetic: str = Field(default="",max_length=120)
    sentence: Annotated[str,StringConstraints(strip_whitespace=True,min_length=1,max_length=3000)]

class Attempt(BaseModel):
    answer: str = Field(max_length=300)
    reveal: bool = False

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
    tts_voice: Literal["Cherry","Serena"] = "Cherry"

class Help(BaseModel):
    kind: Literal["translation","paragraph","word","comparison","quiz","sentence","vocabulary","grammar","grammar_quiz"]
    text: str = Field(min_length=1,max_length=8000)
    context: str = Field(default="",max_length=3000)
    direction: Literal["英译中","中译英"] = "英译中"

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
    if fields["tts_voice"] not in {"Cherry","Serena"}:
        fields["tts_voice"] = "Cherry"
    return {**fields,"text_ready":"text_key" in keys,"asr_ready":"asr_key" in keys,
            "tts_ready":"asr_key" in keys and bool(fields["workspace"]),
            "ffmpeg":bool(shutil.which("ffmpeg") and shutil.which("ffprobe")),"node":bool(shutil.which("node"))}

@app.get("/api/health")
def health():
    return {"ok":True}

@app.get("/api/library")
def library():
    with db() as c:
        videos = rows(c,"SELECT id,title,duration,collection,position,updated,demo,completed FROM video ORDER BY demo DESC,rowid DESC")
        articles = rows(c,"SELECT id,title,category,source,url,published,position,updated,demo,completed,json_array_length(body) AS paragraphs,CASE WHEN length(cover)>0 THEN 1 ELSE 0 END AS has_cover FROM article ORDER BY demo DESC,id DESC")
        words = rows(c,"SELECT * FROM word ORDER BY due,id")
        examples = rows(c,"SELECT * FROM example ORDER BY rowid")
        folders = rows(c,"SELECT * FROM folder ORDER BY sort,name")
        favorites=rows(c,"SELECT * FROM favorite")
        grammar=[row[0] for row in c.execute("SELECT lesson FROM grammar_progress WHERE completed=1 ORDER BY lesson")]
    by_id = {item["id"]:item for item in words}
    for word in words:
        word["examples"] = []
    for example in examples:
        by_id[example["word_id"]]["examples"].append(example)
    return {"videos":videos,"articles":articles,"words":words,"folders":folders,"favorites":favorites,"grammar":grammar,"today":current_day()}

@app.put("/api/grammar/progress")
def grammar_progress(data: GrammarProgress):
    with db() as c:
        c.execute("INSERT INTO grammar_progress(lesson,completed) VALUES(?,?) ON CONFLICT(lesson) DO UPDATE SET completed=excluded.completed",
                  (data.lesson,int(data.completed)))
    return {"completed":int(data.completed)}

@app.put("/api/folders")
def folder(data: Folder):
    reserved = {"video":"未归入合集","article":"未分类"}.get(data.kind)
    if reserved and reserved in (data.name,data.previous):
        error("系统默认分类不可修改。")
    field,table = {"video":("collection","video"),"article":("category","article"),"word":("deck","word")}[data.kind]
    with db() as c:
        if not data.previous and c.execute("SELECT 1 FROM folder WHERE kind=? AND name=?",(data.kind,data.name)).fetchone():
            error("已有同名分类。",409)
        if data.previous and data.previous!=data.name:
            if c.execute("SELECT 1 FROM folder WHERE kind=? AND name=?",(data.kind,data.name)).fetchone():
                error("已有同名分类。",409)
            c.execute(f"UPDATE {table} SET {field}=? WHERE {field}=?",(data.name,data.previous))
            c.execute("DELETE FROM folder WHERE kind=? AND name=?",(data.kind,data.previous))
        folder_add(c,data.kind,data.name)
        c.execute("UPDATE folder SET description=?,sort=? WHERE kind=? AND name=?",(data.description,data.sort,data.kind,data.name))
    return {"ok":True}

@app.delete("/api/folders/{kind}")
def remove_folder(kind: FolderKind,name: Short,data: FolderRemoval):
    reserved = {"video":"未归入合集","article":"未分类"}.get(kind)
    if name==reserved:
        error("系统默认分类不可删除。")
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        if not c.execute("SELECT 1 FROM folder WHERE kind=? AND name=?",(kind,name)).fetchone():
            error("找不到分类。",404)
        if kind=="word":
            words=rows(c,"SELECT * FROM word WHERE deck=?",(name,))
            if words and (data.move_to==name or not c.execute("SELECT 1 FROM folder WHERE kind='word' AND name=?",(data.move_to,)).fetchone()):
                error("请选择接收原有单词的词典。")
            for old in words:
                current=c.execute("SELECT * FROM word WHERE deck=? AND normalized=?",(data.move_to,old["normalized"])).fetchone()
                if not current:
                    c.execute("UPDATE word SET deck=? WHERE id=?",(data.move_to,old["id"]))
                    continue
                c.execute("INSERT OR IGNORE INTO example SELECT ?,sentence,source FROM example WHERE word_id=?",(current["id"],old["id"]))
                meanings="；".join(dict.fromkeys((current["meaning"]+"；"+old["meaning"]).split("；")))
                c.execute("UPDATE word SET meaning=?,due=?,step=?,phonetic=? WHERE id=?",
                          (meanings[:500],min(current["due"],old["due"]),min(current["step"],old["step"]),current["phonetic"] or old["phonetic"],current["id"]))
                c.execute("DELETE FROM word WHERE id=?",(old["id"],))
        else:
            field = "category" if kind=="article" else "collection"
            c.execute(f"UPDATE {kind} SET {field}=? WHERE {field}=?",(reserved,name))
        c.execute("DELETE FROM folder WHERE kind=? AND name=?",(kind,name))
    return {"ok":True}

@app.put("/api/favorite/{kind}/{item}")
def favorite(kind: Literal["article","video"],item: str,enabled: bool):
    with db() as c:
        if not c.execute(f"SELECT 1 FROM {kind} WHERE id=?",(item,)).fetchone():
            error("找不到内容。",404)
        if enabled:
            c.execute("INSERT OR IGNORE INTO favorite VALUES(?,?)",(kind,item))
        else:
            c.execute("DELETE FROM favorite WHERE kind=? AND item=?",(kind,item))
    return {"ok":True}

@app.put("/api/folders/{kind}/{item}")
def assign(kind: Literal["video","article"],item: str,data: Folder):
    field = "collection" if kind=="video" else "category"
    with db() as c:
        folder_add(c,kind,data.name)
        if not c.execute(f"UPDATE {kind} SET {field}=? WHERE id=?",(data.name,item)).rowcount:
            error("找不到该内容。",404)
    return {"ok":True}

@app.get("/api/video/{video_id}")
def video(video_id: str):
    with db() as c:
        row = c.execute("SELECT * FROM video WHERE id=?",(video_id,)).fetchone()
    if not row:
        error("找不到视频。",404)
    return {**dict(row),"subtitle":json.loads(row["subtitle"])}

@app.get("/api/video/{video_id}/media")
def video_file(video_id: str):
    item = video(video_id)
    path = ROOT/"assets"/"demo.mp4" if item["demo"] else MEDIA/(item["id"]+".mp4")
    if not path.is_file():
        error("本机视频文件缺失。",404)
    return FileResponse(path,media_type="video/mp4")

@app.get("/api/video/{video_id}/poster")
def video_poster(video_id: str):
    item=video(video_id)
    if item["demo"]:
        return FileResponse(ROOT/"assets"/"demo-poster.webp",media_type="image/webp")
    source=MEDIA/(item["id"]+".mp4")
    if not source.is_file():
        error("本机视频文件缺失。",404)
    try:
        path=media.make_poster(item["id"],source,item["duration"])
    except (OSError,subprocess.SubprocessError,ValueError):
        error("暂时无法生成封面，视频仍可正常播放。",503)
    return FileResponse(path,media_type="image/jpeg",headers={"Cache-Control":"private, max-age=86400"})

@app.put("/api/completion/{kind}/{item}")
def complete(kind: Literal["video","article"],item: str,data: Completion):
    with db() as c:
        if not c.execute(f"UPDATE {kind} SET completed=?,updated=? WHERE id=?",(int(data.completed),NOW(),item)).rowcount:
            error("找不到该学习内容。",404)
    return {"completed":int(data.completed)}

@app.post("/api/preview")
def preview(data: Download):
    try:
        playlist=media.playlist_id(data.url)
        return media.preview_playlist(playlist) if playlist else media.preview(media.youtube_id(data.url))
    except ValueError as exc:
        error(str(exc))
    except (OSError,subprocess.SubprocessError):
        error("无法解析视频。请检查 YouTube 连通性、访问权限和 yt-dlp 版本。",502)

@app.post('/api/video/{video_id}/captions/retry')
def retry_captions(video_id: str):
    item=video(video_id)
    if item['subtitle']:
        return {'count':len(item['subtitle'])}
    try:
        meta=media.preview(media.youtube_id(media.url_for(video_id)))
        with tempfile.TemporaryDirectory(dir=MEDIA) as folder:
            cues,reason=media.fetch_captions(video_id,meta,Path(folder))
        if not cues:
            error(reason,502)
        with db() as c:
            c.execute("UPDATE video SET subtitle=? WHERE id=? AND subtitle='[]'",(json.dumps(cues,ensure_ascii=False),video_id))
            c.execute("UPDATE job SET detail='视频已入库，字幕已补全',updated=? WHERE video_id=? AND kind='download' AND state='succeeded'",(NOW(),video_id))
        return {'count':len(cues)}
    except (OSError,subprocess.SubprocessError):
        error('重新获取字幕失败，请检查网络后重试。',502)
    except ValueError as exc:
        error(str(exc))

def enqueue(kind,item,payload):
    with db() as c:
        try:
            job_id = c.execute("INSERT INTO job(kind,video_id,payload,state,updated) VALUES(?,?,?,'queued',?)",
                               (kind,item,json.dumps(payload),NOW())).lastrowid
        except sqlite3.IntegrityError:
            error("该任务已在队列中。",409)
    media.WAKE.set()
    return {"id":job_id}

@app.post("/api/download",status_code=202)
def download(data: Download):
    if not data.permission:
        error("请确认你有权保存这个视频。")
    try:
        if data.entries and media.playlist_id(data.url):
            if not all(media.VIDEO_ID.fullmatch(item) for item in data.entries):
                error("播放列表包含无效视频。")
            items=list(dict.fromkeys(data.entries))
        else:
            items=[media.youtube_id(data.url)]
    except ValueError as exc:
        error(str(exc))
    if not all(shutil.which(tool) for tool in ("node","ffmpeg","ffprobe")):
        error("请安装 Node.js、FFmpeg 和 FFprobe，并加入 PATH。")
    with db() as c:
        folder_add(c,"video",data.collection)
        queued=[]
        payload=json.dumps(data.model_dump(exclude={"url","permission","entries"}))
        for item in items:
            if c.execute("SELECT 1 FROM video WHERE id=?",(item,)).fetchone():
                continue
            job_id=c.execute("""INSERT INTO job(kind,video_id,payload,state,updated)
                              VALUES('download',?,?,'queued',?) ON CONFLICT DO NOTHING RETURNING id""",
                             (item,payload,NOW())).fetchone()
            if job_id:
                queued.append(job_id[0])
    if not queued:
        error("所选视频已下载或已在队列中。",409)
    media.WAKE.set()
    return {"id":queued[0],"count":len(queued)}

@app.post("/api/transcribe/{video_id}",status_code=202)
def transcribe(video_id: str):
    item = video(video_id)
    config = settings_public()
    if item["subtitle"]:
        error("本视频已有字幕。")
    if not config["asr_ready"] or not config["workspace"] or not config["ffmpeg"]:
        error("请先配置百炼工作空间、API Key 和 FFmpeg。")
    with db() as c:
        previous = c.execute("SELECT state,cloud_id,detail FROM job WHERE kind='transcribe' AND video_id=? ORDER BY id DESC LIMIT 1",
                             (video_id,)).fetchone()
    if previous and previous["state"]=="failed" and previous["cloud_id"] and "未成功" not in previous["detail"]:
        error("请在视频库任务队列继续查询原百炼任务。",409)
    return enqueue("transcribe",video_id,{"region":config["region"],"workspace":config["workspace"]})

@app.delete("/api/jobs/completed")
def clear_completed():
    with db() as c:
        c.execute("DELETE FROM job WHERE state='succeeded'")
    return {"ok":True}

@app.get("/api/video/{video_id}/captions")
def export_captions(video_id: str, format: Literal["srt","vtt"]="srt"):
    item = video(video_id)
    if not item["subtitle"]:
        error("该视频没有字幕。",404)
    return Response(media.format_captions(item["subtitle"],format),media_type="text/plain; charset=utf-8",
                    headers={"Content-Disposition":f'attachment; filename="{video_id}.{format}"'})

@app.get("/api/jobs")
def jobs():
    with db() as c:
        return rows(c,"SELECT id,kind,video_id,state,progress,detail,updated,cloud_id IS NOT NULL AS resumable FROM job ORDER BY id DESC LIMIT 30")

@app.post("/api/jobs/{job_id}/retry",status_code=202)
def retry(job_id: int):
    with db() as c:
        job = c.execute("SELECT * FROM job WHERE id=? AND state='failed'",(job_id,)).fetchone()
        if not job:
            error("只有失败的任务可以重试。",404)
        if "结果未知" in job["detail"]:
            error("请在百炼控制台确认之前的请求后，再手动发起新的转写。")
        try:
            c.execute("UPDATE job SET state='queued',progress=NULL,detail='',updated=? WHERE id=?",(NOW(),job_id))
        except sqlite3.IntegrityError:
            error("该任务已在队列中。",409)
    media.WAKE.set()
    return {"id":job_id}

@app.get("/api/article/{article_id}")
def article(article_id: int):
    with db() as c:
        row = c.execute("SELECT * FROM article WHERE id=?",(article_id,)).fetchone()
    if not row:
        error("找不到文章。",404)
    return {**dict(row),"body":json.loads(row["body"])}

@app.post("/api/article",status_code=201)
def add_article(data: Article):
    if data.url and not sources.safe_url(data.url):
        error("请输入有效的原文链接。")
    if data.cover:
        if data.cover.startswith("data:"):
            match=re.fullmatch(r"data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)",data.cover)
            try:
                image=base64.b64decode(match[2],validate=True) if match else b""
            except binascii.Error:
                image=b""
            if not image or len(image)>2*1024*1024:
                error("封面需为 2 MB 以内的 PNG、JPEG 或 WebP。")
        elif not sources.safe_url(data.cover) or not data.cover.startswith("https://") or len(data.cover)>2000:
            error("请输入有效的 HTTPS 封面地址。")
    body = [[paragraph.strip(),""] for paragraph in data.text.splitlines() if paragraph.strip()]
    if not body:
        error("请输入英文正文。")
    with db() as c:
        existing = c.execute("SELECT id FROM article WHERE url=?",(data.url,)).fetchone() if data.url else None
        if existing:
            return {"id":existing["id"]}
        folder_add(c,"article",data.category)
        item_id = c.execute("INSERT INTO article(title,category,source,url,published,body,cover) VALUES(?,?,?,?,?,?,?)",
                           (data.title,data.category,data.source,data.url,data.published,json.dumps(body,ensure_ascii=False),data.cover)).lastrowid
    return {"id":item_id}

@app.put("/api/chinese/{kind}/{item}")
def save_chinese(kind: Literal["video","article"],item: str,data: Chinese):
    field, english_index, chinese_index = ("subtitle",2,3) if kind=="video" else ("body",0,1)
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        row = c.execute(f"SELECT {field} FROM {kind} WHERE id=?",(item,)).fetchone()
        body = json.loads(row[0]) if row else []
        if data.index>=len(body) or body[data.index][english_index]!=data.english:
            error("内容已变化，请重新打开学习页。",409)
        body[data.index][chinese_index] = data.chinese
        c.execute(f"UPDATE {kind} SET {field}=? WHERE id=?",(json.dumps(body,ensure_ascii=False),item))
    return {"ok":True}

def normalize(value):
    return " ".join(value.casefold().replace("’","'").split())

@app.put("/api/word")
def save_word(data: Word):
    with db() as c:
        folder_add(c,"word",data.deck)
        row = c.execute("""INSERT INTO word(deck,term,normalized,meaning,due,phonetic) VALUES(?,?,?,?,?,?)
             ON CONFLICT(deck,normalized) DO UPDATE SET meaning=CASE WHEN instr(word.meaning,excluded.meaning)>0
             THEN word.meaning ELSE substr(word.meaning || '；' || excluded.meaning,1,500) END,
             phonetic=CASE WHEN excluded.phonetic<>'' THEN excluded.phonetic ELSE word.phonetic END RETURNING id""",
             (data.deck,data.term,normalize(data.term),data.meaning,current_day(),data.phonetic)).fetchone()
        if data.sentence:
            c.execute("INSERT OR IGNORE INTO example VALUES(?,?,?)",(row["id"],data.sentence,data.source))
    return {"id":row["id"]}

@app.post("/api/word/{word_id}/review")
def review(word_id: int,attempt: Attempt):
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        row = c.execute("SELECT * FROM word WHERE id=?",(word_id,)).fetchone()
        if not row:
            error("找不到词卡。",404)
        if row["due"]>current_day():
            error("这张词卡今日已复习。",409)
        correct = not attempt.reveal and normalize(attempt.answer)==row["normalized"]
        intervals = [1,3,7,14,30]
        due = (date.today()+timedelta(days=intervals[row["step"]] if correct else 1)).isoformat()
        step = min(row["step"]+1,4) if correct else 0
        c.execute("UPDATE word SET step=?,due=? WHERE id=?",(step,due,word_id))
        c.execute("INSERT INTO event(date,kind,label,seconds,created) VALUES(?,?,?,0,?)",(current_day(),"word",row["term"],NOW()))
    return {"correct":correct,"term":row["term"],"due":due}

@app.post("/api/activity")
def activity(data: Activity):
    with db() as c:
        if data.kind in {"video","article"}:
            position = int(data.position) if data.kind=="article" else data.position
            c.execute(f"UPDATE {data.kind} SET position=?,updated=? WHERE id=?",(position,NOW(),data.item))
        if data.seconds or data.kind in {"grammar","sound","translate"}:
            c.execute("INSERT INTO event(date,kind,label,seconds,created) VALUES(?,?,?,?,?)",
                      (current_day(),data.kind,data.label,data.seconds,NOW()))
    return {"ok":True}

@app.get("/api/stats")
def stats(day: date | None=None):
    selected = day or date.today()
    if selected > date.today():
        raise HTTPException(400,"请选择今天或之前的日期。")
    end = selected.isoformat()
    since = (selected-timedelta(days=6)).isoformat()
    with db() as c:
        return {"day":end,
                "hours":rows(c,"SELECT CAST(substr(created,12,2) AS INTEGER) AS hour,kind,SUM(seconds) AS seconds FROM event WHERE date=? AND created<>'' AND seconds>0 GROUP BY hour,kind ORDER BY hour,kind",(end,)),
                "untimed_seconds":c.execute("SELECT COALESCE(SUM(seconds),0) FROM event WHERE date=? AND created=''",(end,)).fetchone()[0],
                "days":rows(c,"SELECT date,SUM(seconds) AS seconds FROM event WHERE date BETWEEN ? AND ? GROUP BY date",(since,end)),
                "recent":rows(c,"SELECT kind,label,SUM(seconds) AS seconds,COUNT(*) AS entries FROM event WHERE date=? GROUP BY kind,label ORDER BY MAX(id) DESC LIMIT 15",(end,)),
                "total":dict(c.execute("SELECT COALESCE(SUM(seconds),0) AS seconds, COUNT(DISTINCT date) AS days FROM event").fetchone()),
                "types":rows(c,"SELECT kind,SUM(seconds) AS seconds,COUNT(*) AS entries FROM event WHERE date=? GROUP BY kind",(end,)),
                "reviews":c.execute("SELECT COUNT(*) FROM event WHERE date=? AND kind='word' AND seconds=0",(end,)).fetchone()[0]}

@app.get("/api/discover/{source}")
def discover(source: Literal["nasa","hn","wiki"],refresh: bool=False,
             ranking: Literal["top","best","new","ask","show"]="top", day: date | None=None):
    return sources.discover(source,refresh,ranking,day)

@app.get("/api/settings")
def get_settings():
    return settings_public()

@app.put("/api/settings")
def put_settings(data: Preferences):
    validate_text_url(data.text_url)
    save_settings(data.model_dump(exclude={"text_key","asr_key"}),{"text_key":data.text_key,"asr_key":data.asr_key})
    return settings_public()

def validate_text_url(value):
    if value:
        if not sources.safe_url(value):
            error("请输入有效的接口地址。")
        url = urlsplit(value)
        if url.query or url.fragment or (url.scheme!="https" and url.hostname not in {"127.0.0.1","localhost"}):
            error("请输入 HTTPS 接口地址。本机接口可用 HTTP。")

@app.post("/api/settings/test-model")
def test_model(data: ModelTest):
    validate_text_url(data.text_url)
    prefs={"text_url":data.text_url,"model":data.model}
    key=data.text_key
    if key is None and settings().get("text_url","").rstrip("/")==data.text_url.rstrip("/"):
        key=secret("text_key")
    if not key:
        error("请填写当前接口的 API Key。更换接口地址时需重新填写密钥。")
    try:
        return {"text":sources.explain("paragraph",data.text,"","英译中",prefs,key,use_cache=False)}
    except (httpx.HTTPError,ValueError,KeyError,TypeError,IndexError,AttributeError):
        error("连接测试失败，请检查接口地址、模型名称、密钥和余额。",502)

@app.post("/api/help")
def help_text(data: Help):
    prefs = settings()
    if not prefs.get("text_url") or not prefs.get("model") or not (key := secret("text_key")):
        error("请先在设置中填写文字模型接口、模型名称和 API Key。")
    try:
        result=sources.explain(data.kind,data.text,data.context,data.direction,prefs,key,use_cache=data.kind not in {"vocabulary","quiz","grammar_quiz"})
        if data.kind=="translation":
            with db() as c:
                c.execute("INSERT INTO translation_log(source,direction,result,created) VALUES(?,?,?,?)",
                          (data.text,data.direction,result,NOW()))
        if data.kind in {"quiz","grammar_quiz"}:
            return {"questions":sources.parse_quiz(result)}
        if data.kind=="vocabulary":
            cleaned=re.sub(r"^\s*```(?:json)?\s*|\s*```\s*$","",result)
            return Vocabulary.model_validate_json(cleaned).model_dump()
        return {"text":result}
    except (httpx.HTTPError,ValueError,KeyError,TypeError,IndexError,AttributeError):
        error("文字模型请求失败，请检查配置和余额。",502)

@app.get("/api/translations")
def translations():
    with db() as c:
        return rows(c,"SELECT * FROM translation_log ORDER BY id DESC LIMIT 50")

@app.post("/api/speech")
def speech(data: Speech):
    prefs=settings_public()
    if not prefs["tts_ready"] or not (key:=secret("asr_key")):
        error("请先保存百炼地域、Workspace ID 和 API Key。")
    try:
        audio=sources.synthesize(data.text,prefs,key)
    except httpx.HTTPStatusError as exc:
        error(f"百炼语音合成请求失败（HTTP {exc.response.status_code}），请检查百炼权限和余额。",502)
    except (httpx.HTTPError,ValueError,KeyError,TypeError,EOFError,wave.Error):
        error("百炼语音合成未返回可播放的音频，请检查连接后重试。",502)
    return Response(audio,media_type="audio/wav")

if (ROOT/"dist"/"assets").is_dir():
    app.mount("/assets",StaticFiles(directory=ROOT/"dist"/"assets"),name="assets")

@app.get("/")
def home():
    index = ROOT/"dist"/"index.html"
    if not index.is_file():
        error("请先运行 npm run build 或启动脚本。",503)
    return FileResponse(index)

