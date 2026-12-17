import json
import shutil
from ..contracts import TaskView, Download
from .. import tasks, media
from ..task_state import latest_transcription, recovery_action
from fastapi import APIRouter
from .common import error, folder_add, settings_public
from ..db import NOW, db, rows

router = APIRouter()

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
def transcribe(video_id: str, confirmed_job_id: int | None = None):
    config = settings_public()
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        video = c.execute("SELECT subtitle FROM video WHERE id=?", (video_id,)).fetchone()
        if not video:
            error("找不到视频。",404)
        if json.loads(video["subtitle"]):
            error("本视频已有字幕。")
        if not config["asr_ready"] or not config["workspace"] or not config["ffmpeg"]:
            error("请先配置百炼工作空间、API Key 和 FFmpeg。")
        previous = latest_transcription(c, video_id)
        if previous:
            action = recovery_action(previous)
            if action == "resume":
                error("请在视频库任务队列继续查询原百炼任务。",409)
            if action == "manual_check" and confirmed_job_id != previous["id"]:
                error("上次提交结果未知，请重新打开视频并核实百炼任务。",409)
        payload = json.dumps({"region":config["region"],"workspace":config["workspace"]})
        job = c.execute("""INSERT INTO job(kind,video_id,payload,state,updated)
            VALUES('transcribe',?,?,'queued',?) ON CONFLICT DO NOTHING RETURNING id""",
            (video_id,payload,NOW())).fetchone()
        if not job:
            error("该任务已在队列中。",409)
    tasks.WAKE.set()
    return {"id":job["id"]}

@router.delete("/api/jobs/completed")
def clear_completed():
    with db() as c:
        c.execute("DELETE FROM job WHERE state='succeeded'")
    return {"ok":True}

# A historical failure can outlive both a later attempt and its completed queue entry.
JOB_QUERY = """
    SELECT j.id,j.kind,j.video_id,j.state,j.progress,j.detail,j.updated,j.cloud_id,j.error_code,
           v.id IS NOT NULL AS downloaded, v.subtitle <> '[]' AS has_captions,
           EXISTS(SELECT 1 FROM job newer WHERE newer.kind=j.kind
                  AND newer.video_id=j.video_id AND newer.id>j.id) AS superseded
    FROM job j LEFT JOIN video v ON v.id=j.video_id
"""

def available_action(job):
    action = recovery_action(job)
    if job["superseded"]:
        return "none"
    if job["kind"] == "download" and job["downloaded"] and job["state"] == "failed":
        return "none"
    if job["has_captions"] and action != "manual_check":
        return "none"
    return action

@router.get("/api/jobs", response_model=list[TaskView])
def jobs():
    with db() as c:
        items = rows(c, JOB_QUERY + """
            WHERE j.id IN (SELECT id FROM job ORDER BY id DESC LIMIT 30)
               OR j.state IN ('queued','running','merging')
               OR (j.kind='transcribe' AND j.state='failed'
                   AND (j.cloud_id IS NOT NULL OR j.error_code='submission_unknown'))
            ORDER BY j.id DESC""")
    for item in items:
        item["recovery_action"] = available_action(item)
        item["resumable"] = int(item["recovery_action"] == "resume")
    return items

@router.post("/api/jobs/{job_id}/retry",status_code=202)
def retry(job_id: int):
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        job = c.execute(JOB_QUERY + " WHERE j.id=? AND j.state='failed'", (job_id,)).fetchone()
        if not job:
            error("只有失败的任务可以重试。",404)
        action = available_action(job)
        if action == "manual_check":
            error("请在百炼控制台确认之前的请求后，再手动发起新的转写。")
        if action not in {"retry", "resume"}:
            error("该任务已失效，请查看最新任务或视频。",409)
        c.execute("""UPDATE job SET state='queued',progress=NULL,detail='',error_code='',updated=?
                     WHERE id=?""",(NOW(),job_id))
    tasks.WAKE.set()
    return {"id":job_id}
