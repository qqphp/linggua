import json
import shutil
import sqlite3
from ..contracts import TaskView, Download
from .. import tasks, media
from ..task_state import recovery_action
from fastapi import APIRouter
from .common import error, folder_add, settings_public
from ..db import NOW, db, rows
from .videos import video

router = APIRouter()

def enqueue(kind,item,payload):
    with db() as c:
        try:
            job_id = c.execute("INSERT INTO job(kind,video_id,payload,state,updated) VALUES(?,?,?,'queued',?)",
                               (kind,item,json.dumps(payload),NOW())).lastrowid
        except sqlite3.IntegrityError:
            error("该任务已在队列中。",409)
    tasks.WAKE.set()
    return {"id":job_id}

@router.post("/api/download",status_code=202)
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
    tasks.WAKE.set()
    return {"id":queued[0],"count":len(queued)}

@router.post("/api/transcribe/{video_id}",status_code=202)
def transcribe(video_id: str):
    item = video(video_id)
    config = settings_public()
    if item["subtitle"]:
        error("本视频已有字幕。")
    if not config["asr_ready"] or not config["workspace"] or not config["ffmpeg"]:
        error("请先配置百炼工作空间、API Key 和 FFmpeg。")
    with db() as c:
        previous = c.execute("SELECT state,cloud_id,detail,error_code FROM job WHERE kind='transcribe' AND video_id=? ORDER BY id DESC LIMIT 1",
                             (video_id,)).fetchone()
    if previous and previous["state"]=="failed" and previous["cloud_id"] and previous["error_code"]!="cloud_failed":
        error("请在视频库任务队列继续查询原百炼任务。",409)
    return enqueue("transcribe",video_id,{"region":config["region"],"workspace":config["workspace"]})

@router.delete("/api/jobs/completed")
def clear_completed():
    with db() as c:
        c.execute("DELETE FROM job WHERE state='succeeded'")
    return {"ok":True}

@router.get("/api/jobs", response_model=list[TaskView])
def jobs():
    with db() as c:
        items=rows(c,"SELECT id,kind,video_id,state,progress,detail,updated,cloud_id,error_code,cloud_id IS NOT NULL AS resumable FROM job ORDER BY id DESC LIMIT 30")
        for item in items:
            item["recovery_action"]=recovery_action(item)
            del item["cloud_id"]
        return items

@router.post("/api/jobs/{job_id}/retry",status_code=202)
def retry(job_id: int):
    with db() as c:
        job = c.execute("SELECT * FROM job WHERE id=? AND state='failed'",(job_id,)).fetchone()
        if not job:
            error("只有失败的任务可以重试。",404)
        if job["error_code"]=="submission_unknown":
            error("请在百炼控制台确认之前的请求后，再手动发起新的转写。")
        try:
            c.execute("UPDATE job SET state='queued',progress=NULL,detail='',updated=? WHERE id=?",(NOW(),job_id))
        except sqlite3.IntegrityError:
            error("该任务已在队列中。",409)
    tasks.WAKE.set()
    return {"id":job_id}
