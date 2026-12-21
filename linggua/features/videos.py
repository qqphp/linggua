import json
import subprocess
import tempfile
from ..contracts import VideoDetail, Completion, Download
from fastapi import APIRouter, HTTPException
from .common import error
from fastapi.responses import FileResponse, Response
from typing import Literal
from ..db import media_dir, NOW, ROOT, db
from pathlib import Path
from .. import media
from ..request_log import record
from ..task_state import latest_transcription, recovery_action

router = APIRouter()

@router.get("/api/video/{video_id}", response_model=VideoDetail)
def video(video_id: str):
    with db() as c:
        row = c.execute("SELECT * FROM video WHERE id=?",(video_id,)).fetchone()
        if not row:
            error("找不到视频。",404)
        item = {**dict(row),"subtitle":json.loads(row["subtitle"])}
        if not item["subtitle"]:
            previous = latest_transcription(c, video_id)
            if previous and recovery_action(previous) == "manual_check":
                item["unconfirmed_job_id"] = previous["id"]
        return item

@router.get("/api/video/{video_id}/media")
def video_file(video_id: str):
    item = video(video_id)
    path = ROOT/"assets"/"demo.mp4" if item["demo"] else media_dir()/(item["id"]+".mp4")
    if not path.is_file():
        error("本机视频文件缺失。",404)
    return FileResponse(path,media_type="video/mp4")

@router.get("/api/video/{video_id}/poster")
def video_poster(video_id: str):
    item=video(video_id)
    if item["demo"]:
        return FileResponse(ROOT/"assets"/"demo-poster.webp",media_type="image/webp")
    source=media_dir()/(item["id"]+".mp4")
    if not source.is_file():
        error("本机视频文件缺失。",404)
    try:
        path=media.make_poster(item["id"],source,item["duration"])
    except (OSError,subprocess.SubprocessError,ValueError):
        error("暂时无法生成封面，视频仍可正常播放。",503)
    return FileResponse(path,media_type="image/jpeg",headers={"Cache-Control":"private, max-age=86400"})

@router.put("/api/completion/{kind}/{item}")
def complete(kind: Literal["video","article"],item: str,data: Completion):
    with db() as c:
        if not c.execute(f"UPDATE {kind} SET completed=?,updated=? WHERE id=?",(int(data.completed),NOW(),item)).rowcount:
            error("找不到该学习内容。",404)
    return {"completed":int(data.completed)}

@router.post("/api/preview")
def preview(data: Download):
    try:
        playlist=media.playlist_id(data.url)
        video_id=None if playlist else media.youtube_id(data.url)
        url="https://www.youtube.com/playlist?list="+playlist if playlist else media.url_for(video_id)
        record("YouTube解析","GET",url,{"extractor":"yt-dlp","skip_download":True,"playlist":bool(playlist)})
        return media.preview_playlist(playlist) if playlist else media.preview(video_id)
    except ValueError as exc:
        error(str(exc))
    except subprocess.CalledProcessError as exc:
        detail = (exc.stderr or "").lower()
        if "not a bot" in detail:
            error("YouTube 要求登录以确认不是机器人。请在网络设置中导入或更新 YouTube Cookie，并确认浏览器与后台使用相同代理出口。",502)
        if "private video" in detail or "video unavailable" in detail:
            error("该 YouTube 视频不可用或需要访问权限，请检查链接及视频公开状态。",502)
        error("YouTube 解析失败，请检查网络设置中的 YouTube 代理、视频访问权限及 yt-dlp 版本。",502)
    except (OSError,subprocess.SubprocessError):
        error("无法解析视频。请检查 YouTube 连通性、访问权限和 yt-dlp 版本。",502)

@router.post('/api/video/{video_id}/captions/retry')
def retry_captions(video_id: str):
    item=video(video_id)
    if item['subtitle']:
        return {'count':len(item['subtitle'])}
    try:
        media.youtube_id(media.url_for(video_id))
        with tempfile.TemporaryDirectory(dir=media_dir()) as folder:
            cues,reason=media.fetch_captions(video_id,{},Path(folder))
        if not cues:
            with db() as c:
                c.execute("UPDATE job SET detail=?,error_code='caption_fetch_failed',updated=? WHERE video_id=? AND kind='download' AND state='succeeded'",
                          ('视频已入库，英文字幕获取失败：'+reason,NOW(),video_id))
            if 'HTTP 429' in reason:
                raise HTTPException(429,reason)
            error(reason,502)
        with db() as c:
            c.execute("UPDATE video SET subtitle=? WHERE id=? AND subtitle='[]'",(json.dumps(cues,ensure_ascii=False),video_id))
            c.execute("UPDATE job SET detail='视频已入库，字幕已补全',error_code='',updated=? WHERE video_id=? AND kind='download' AND state='succeeded'",(NOW(),video_id))
        return {'count':len(cues)}
    except (OSError,subprocess.SubprocessError):
        error('重新获取字幕失败，请检查网络后重试。',502)
    except ValueError as exc:
        error(str(exc))

@router.get("/api/video/{video_id}/captions")
def export_captions(video_id: str, format: Literal["srt","vtt"]="srt"):
    item = video(video_id)
    if not item["subtitle"]:
        error("该视频没有字幕。",404)
    return Response(media.format_captions(item["subtitle"],format),media_type="text/plain; charset=utf-8",
                    headers={"Content-Disposition":f'attachment; filename="{video_id}.{format}"'})
