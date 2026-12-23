import json
import subprocess
import tempfile
import re
import httpx
from ..contracts import VideoDetail, Completion, Download, CaptionReview
from fastapi import APIRouter, HTTPException
from .common import error
from fastapi.responses import FileResponse, Response
from typing import Literal
from ..db import media_dir, NOW, ROOT, db
from pathlib import Path
from .. import media
from ..request_log import record
from ..task_state import latest_transcription, recovery_action
from ..db import text_model_settings
from ..integrations import text_model
from ..captions import align_chinese

router = APIRouter()

@router.get("/api/video/{video_id}", response_model=VideoDetail)
def video(video_id: str):
    with db() as c:
        row = c.execute("SELECT * FROM video WHERE id=?",(video_id,)).fetchone()
        if not row:
            error("找不到视频。",404)
        item = {**dict(row),"subtitle":json.loads(row["subtitle"])}
        tracks=[{**dict(track),'subtitle':json.loads(track['subtitle']),'primary':bool(track['is_primary'])}
                for track in c.execute('SELECT * FROM caption_track WHERE video_id=? ORDER BY is_primary DESC,rowid',(video_id,))]
        for track in tracks:
            if track['primary']:
                track['subtitle']=item['subtitle']
        if not tracks and item['subtitle']:
            tracks=[{'id':'legacy','language':'en','label':'英语 · 学习字幕','primary':True,'subtitle':item['subtitle']}]
            if any(cue[3] for cue in item['subtitle']):
                tracks.append({'id':'legacy-zh','language':'zh','label':'中文 · 学习译文','primary':False,
                               'subtitle':[[cue[0],cue[1],cue[3],'',cue[4]] for cue in item['subtitle'] if cue[3]]})
        item['caption_tracks']=tracks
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
    with db() as c:
        job=c.execute("SELECT payload,error_code FROM job WHERE video_id=? AND kind='download' ORDER BY id DESC LIMIT 1",(video_id,)).fetchone()
    selections=json.loads(job['payload']).get('tracks') if job else None
    if selections is not None:
        try:
            meta=media.preview(video_id)
            existing={track['id'] for track in item['caption_tracks']}
            missing=[track_id for track_id in media.select_caption_tracks(meta.get('tracks',[]),selections) if track_id not in existing]
            with tempfile.TemporaryDirectory(dir=media_dir()) as folder:
                additions,failures=media.fetch_caption_tracks(video_id,meta,missing,Path(folder))
            tracks=item['caption_tracks']+additions
            for language in (value for value in selections if value in {'en','zh'}):
                if not any(track['language'].split('-')[0]==language for track in tracks):
                    failures.append(('英语' if language=='en' else '中文')+'字幕未获取')
            primary=next((track for track in tracks if track['language'].split('-')[0]=='en'),tracks[0] if tracks else None)
            chinese=next((track for track in tracks if track['language'].split('-')[0]=='zh'),None)
            if primary and primary['language'].split('-')[0]=='en' and chinese:
                primary={**primary,'subtitle':align_chinese(primary['subtitle'],chinese['subtitle'])}
            with db() as c:
                media.save_caption_tracks(c,video_id,additions)
                if primary:
                    c.execute('UPDATE video SET subtitle=? WHERE id=?',(json.dumps(primary['subtitle'],ensure_ascii=False),video_id))
                    c.execute('UPDATE caption_track SET is_primary=(id=?) WHERE video_id=?',(primary['id'],video_id))
                c.execute("UPDATE job SET detail=?,error_code=?,updated=? WHERE video_id=? AND kind='download' AND state='succeeded'",
                          ('视频已入库，' + ('部分字幕未获取：'+'；'.join(failures) if failures else '字幕已补全'),
                           'caption_fetch_failed' if failures else '',NOW(),video_id))
            if failures:
                error('；'.join(failures),502)
            return {'count':sum(len(track['subtitle']) for track in tracks)}
        except (OSError,subprocess.SubprocessError,ValueError):
            error('重新获取字幕失败，请检查网络后重试。',502)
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
def export_captions(video_id: str, format: Literal["srt","vtt"]="srt", track_id: str=""):
    item = video(video_id)
    cues=item['subtitle']
    if track_id:
        selected=next((track for track in item['caption_tracks'] if track['id']==track_id),None)
        if not selected:
            error('找不到该语言字幕。',404)
        cues=selected['subtitle']
    if not cues:
        error("该视频没有字幕。",404)
    return Response(media.format_captions(cues,format),media_type="text/plain; charset=utf-8",
                    headers={"Content-Disposition":f'attachment; filename="{video_id}.{format}"'})


@router.post('/api/video/{video_id}/captions/review',response_model=VideoDetail)
def review_captions(video_id: str, data: CaptionReview):
    item=video(video_id)
    selected=next((track for track in item['caption_tracks'] if track['id']==data.track_id),None)
    reference=next((track for track in item['caption_tracks'] if track['id']==data.reference_id),None)
    if not selected or not selected['subtitle']:
        error('找不到待校对的字幕。',404)
    if data.reference_id and (not reference or reference['id']==selected['id']):
        error('请选择另一种已有字幕作为对照。')
    prefs,key=text_model_settings()
    if not prefs.get('text_url') or not prefs.get('model') or not key:
        error('请先在设置中填写文字模型接口、模型名称和 API Key。')
    original=selected['subtitle']
    corrected=[]
    try:
        for offset in range(0,len(original),30):
            batch=original[offset:offset+30]
            rows=[{'id':offset+index,'start_ms':cue[0],'end_ms':cue[1],'text':cue[2],
                   'reference':' '.join(row[2] for row in reference['subtitle'] if row[0]<cue[1] and row[1]>cue[0]) if reference else ''}
                  for index,cue in enumerate(batch)]
            context=json.dumps({'language':selected['language'],'reference_language':reference['language'] if reference else '',
                                'before':[row[2] for row in original[max(0,offset-2):offset]],
                                'after':[row[2] for row in original[offset+30:offset+32]]},ensure_ascii=False)
            result=text_model.explain('caption_review',json.dumps(rows,ensure_ascii=False),context,'',prefs,key,use_cache=False)
            values=json.loads(re.sub(r'^\s*```(?:json)?\s*|\s*```\s*$','',result))
            if not isinstance(values,list) or len(values)!=len(batch):
                raise ValueError('字幕条数不符')
            for index,(value,cue) in enumerate(zip(values,batch)):
                if (not isinstance(value,dict) or type(value.get('id')) is not int or value['id']!=offset+index
                        or not isinstance(value.get('text'),str) or not value['text'].strip() or len(value['text'])>12000):
                    raise ValueError('字幕格式无效')
                corrected.append([cue[0],cue[1],value['text'].strip(),cue[3],cue[4]])
    except (httpx.HTTPError,ValueError,KeyError,TypeError,IndexError,AttributeError):
        error('字幕校对未完成或模型返回格式有误，原字幕已保留。请检查模型配置后重试。',502)
    with db() as c:
        c.execute('BEGIN IMMEDIATE')
        current=video(video_id)
        if current['subtitle']!=item['subtitle'] or current['caption_tracks']!=item['caption_tracks']:
            error('字幕在校对期间已更新，请重新校对。',409)
        if data.track_id=='legacy-zh':
            replacements=iter(corrected)
            updated=[[row[0],row[1],row[2],next(replacements)[2] if row[3] else '',row[4]] for row in item['subtitle']]
            c.execute('UPDATE video SET subtitle=? WHERE id=?',(json.dumps(updated,ensure_ascii=False),video_id))
        else:
            c.execute('UPDATE caption_track SET subtitle=? WHERE video_id=? AND id=?',
                      (json.dumps(corrected,ensure_ascii=False),video_id,data.track_id))
            if selected['primary']:
                c.execute('UPDATE video SET subtitle=? WHERE id=?',(json.dumps(corrected,ensure_ascii=False),video_id))
            elif selected['language'].split('-')[0]=='zh':
                primary=next((track for track in item['caption_tracks'] if track['primary']),None)
                if primary and primary['language'].split('-')[0]=='en':
                    updated=align_chinese(item['subtitle'],corrected)
                    c.execute('UPDATE video SET subtitle=? WHERE id=?',(json.dumps(updated,ensure_ascii=False),video_id))
    return video(video_id)
