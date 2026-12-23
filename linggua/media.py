import json
import re
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import uuid
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from datetime import datetime

import httpx

from .db import media_dir, NOW, db, secret, settings, cache, cached
from .integrations.network import proxy_options, youtube_proxy_args
from .integrations.youtube_cookies import cookie_file, request_cookies
from .task_state import TaskError, update
from .captions import PARSER_VERSION, parse_vtt, format_captions, align_chinese

VIDEO_ID = re.compile(r"[A-Za-z0-9_-]{11}")
YTDLP = [sys.executable,"-m","yt_dlp","--ignore-config","--no-playlist","--js-runtimes","node","--socket-timeout","20","--encoding","utf-8"]
POSTER_LOCK = threading.Lock()
CAPTION_LOCK = threading.Lock()

def make_poster(video_id,source,duration):
    target=media_dir()/(video_id+".poster.jpg")
    with POSTER_LOCK:
        if not target.is_file():
            with tempfile.TemporaryDirectory(dir=media_dir()) as temp:
                frame=Path(temp)/"poster.jpg"
                run(["ffmpeg","-v","error","-ss",str(min(1,duration/2)),"-i",str(source),
                     "-frames:v","1","-vf","scale=640:-2","-q:v","3",str(frame)],20)
                if not frame.is_file() or not frame.stat().st_size:
                    raise ValueError("未生成视频封面")
                frame.replace(target)
    return target

def youtube_id(url):
    parsed = urlsplit(url.strip())
    if parsed.scheme not in {"https","http"} or parsed.username or parsed.password:
        raise ValueError("请输入 YouTube 单视频链接。")
    path = parsed.path.strip("/").split("/")
    host = parsed.hostname
    if host == "youtu.be" and len(path)==1:
        value = path[0]
    elif host in {"youtube.com","www.youtube.com","m.youtube.com"}:
        value = (parse_qs(parsed.query).get("v") or [""])[0] if path == ["watch"] else (
            path[1] if len(path)==2 and path[0] in {"shorts","live"} else "")
    else:
        value = ""
    if not VIDEO_ID.fullmatch(value):
        raise ValueError("请输入 YouTube 单视频链接。")
    return value

def playlist_id(url):
    parsed=urlsplit(url.strip())
    if parsed.scheme not in {"https","http"} or parsed.username or parsed.password:
        return None
    if parsed.hostname not in {"youtube.com","www.youtube.com","m.youtube.com"} or parsed.path.rstrip("/")!="/playlist":
        return None
    playlist=(parse_qs(parsed.query).get("list") or [""])[0]
    return playlist if re.fullmatch(r"[A-Za-z0-9_-]{2,100}",playlist) else None

def preview_playlist(playlist):
    canonical="https://www.youtube.com/playlist?list="+playlist
    options=[arg for arg in YTDLP if arg!="--no-playlist"]+youtube_proxy_args()
    output=run(options+["--yes-playlist","--flat-playlist","--playlist-end","101",
                        "--skip-download","--dump-single-json",canonical],90).stdout
    result=json.loads(output)
    entries={}
    for item in result.get("entries") or []:
        if item and VIDEO_ID.fullmatch(item.get("id") or ""):
            entries[item["id"]]={"id":item["id"],"title":item.get("title") or item["id"],
                                 "duration":item.get("duration") or 0}
    if not entries:
        raise ValueError("该播放列表没有可解析的视频。")
    return {"title":result.get("title") or "YouTube 播放列表",
            "entries":list(entries.values())[:100],"limited":len(entries)>100}

def url_for(video_id):
    return "https://www.youtube.com/watch?v="+video_id

def run(args, timeout):
    if args[:3] == YTDLP[:3]:
        with cookie_file() as path:
            command = args + (["--cookies", str(path)] if path else [])
            return subprocess.run(command,capture_output=True,text=True,encoding="utf-8",errors="replace",timeout=timeout,check=True)
    return subprocess.run(args,capture_output=True,text=True,encoding="utf-8",errors="replace",timeout=timeout,check=True)

def preview(video_id):
    result = json.loads(run(YTDLP+youtube_proxy_args()+["--skip-download","--dump-single-json",url_for(video_id)],85).stdout)
    if result.get("id")!=video_id or result.get("is_live") or not result.get("duration"):
        raise ValueError("仅支持已结束、可公开访问的单个视频。")
    lang = ""
    source = ""
    for field,label in [("subtitles","作者字幕"),("automatic_captions","YouTube 自动字幕")]:
        options = [key for key in (result.get(field) or {}) if re.fullmatch(r"en(?:-[A-Za-z0-9]+)*",key)
                   and key != "en-live" and any(ext.get("ext") == "vtt" for ext in result[field][key])]
        tracks = result.get(field) or {}
        if field=="automatic_captions" and any(key.endswith("-orig") for key in tracks) and "en-orig" not in tracks:
            options = []
        if options:
            preferred = ["en-orig","en","en-US","en-GB"] if field == "automatic_captions" else ["en","en-US","en-GB"]
            lang = next((key for key in preferred if key in options),options[0])
            source = label
            break
    tracks=[]
    for key,label in (("subtitles","官方"),("automatic_captions","自动生成")):
        for code,items in (result.get(key) or {}).items():
            if re.fullmatch(r"[A-Za-z0-9-]{1,32}",code) and any(x.get("ext")=="vtt" for x in items):
                translated=any('tlang' in parse_qs(urlsplit(x.get('url','')).query) for x in items)
                tracks.append({"id":key+":"+code,"language":code,"label":(items[0].get("name") or code)+" ("+("自动翻译" if translated else label)+")"})
    profiles=set()
    for item in result.get("formats",[]):
        vc=item.get("vcodec") or ""
        height=item.get("height")
        codec=next((name for name,prefixes in (("avc",("avc1","h264")),("vp9",("vp9","vp09")),("av1",("av01","av1"))) if vc.startswith(prefixes)),None)
        if isinstance(height,int) and height>=144 and codec:
            profiles.add((height,codec))
    caption_tracks = {}
    for field,label in (("subtitles","作者字幕"),("automatic_captions","YouTube 自动字幕")):
        for language,formats in (result.get(field) or {}).items():
            entry = next((item for item in formats if item.get("ext")=="vtt" and item.get("url")), None)
            if entry:
                caption_tracks[field+":"+language] = {"url":entry["url"], "headers":entry.get("http_headers") or result.get("http_headers") or {}}
    cache("youtube:captions:"+video_id, {"tracks":caption_tracks, "language":lang, "source":source})
    return {"id":video_id,"title":result["title"],"duration":result["duration"],"language":lang,"source":source,
            "channel":result.get("channel") or result.get("uploader"),"uploaded":result.get("upload_date"),
            "views":result.get("view_count"),"thumbnail":result.get("thumbnail"),"description":result.get("description"),
            "chapters":[{"start":item["start_time"],"title":item["title"]} for item in result.get("chapters") or []],
            "tracks":tracks,"default_tracks":select_caption_tracks(tracks,["en","zh"]),
            "profiles":[{"height":height,"codec":codec} for height,codec in sorted(profiles,reverse=True)]}


def select_caption_tracks(tracks, selections):
    selected=[]
    for selection in selections:
        if selection in {"en","zh"}:
            options=[track for track in tracks if track['id'].split(':')[-1].split('-')[0]==selection]
            preferred=['en','en-orig','en-US','en-GB'] if selection=='en' else ['zh-Hans','zh-CN','zh','zh-Hant','zh-TW']
            options.sort(key=lambda track:(not track['id'].startswith('subtitles:'),
                                          preferred.index(track['id'].split(':')[-1]) if track['id'].split(':')[-1] in preferred else 99))
            if not options:
                continue
            selection=options[0]['id']
        if selection not in selected:
            selected.append(selection)
    return selected

def probe(path):
    data = json.loads(run(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(path)],40).stdout)
    streams = {row["codec_type"]:row["codec_name"] for row in data["streams"] if row["codec_type"] in {"video","audio"}}
    duration = float(data["format"].get("duration",0))
    if not all(kind in streams for kind in ("video","audio")) or duration <= 0:
        raise ValueError("文件缺少可播放的画面或音轨。")
    return duration,streams

def local_captions(video_id, folder, meta):
    suffix='.'+meta['track_id'].replace(':','.') if meta.get('track_id') else ''
    saved = media_dir()/(video_id+suffix+'.source.vtt')
    source = meta.get('source') or '已保存字幕'
    metadata = media_dir()/(video_id+suffix+'.captions.json')
    if metadata.is_file():
        try:
            source = json.loads(metadata.read_text(encoding='utf-8')).get('source') or source
        except (OSError,ValueError):
            pass
    for caption in [saved, *folder.glob('captions.*.vtt')]:
        if not caption.is_file():
            continue
        try:
            cues = parse_vtt(caption.read_text(encoding='utf-8-sig'), source)
            if cues:
                if caption != saved:
                    saved.write_bytes(caption.read_bytes())
                    metadata.write_text(json.dumps({'parser_version':PARSER_VERSION,'source':source,'language':meta.get('language','')}),encoding='utf-8')
                return cues
        except (OSError,ValueError):
            continue
    return []


def fetch_captions(video_id,meta,folder):
    with CAPTION_LOCK:
        cues = local_captions(video_id,folder,meta)
        if cues:
            return cues,''
        try:
            catalogue = cached("youtube:captions:"+video_id)
            selection = cached("youtube:caption-selection:"+video_id)
            if not meta.get('language') and selection and not meta.get('track_id'):
                meta = selection['data']
            if not catalogue or time.time()-datetime.fromisoformat(catalogue['saved']).timestamp()>600:
                fresh = preview(video_id)
                catalogue = cached("youtube:captions:"+video_id)
                if not meta.get('language'):
                    meta = fresh
            elif not meta.get('language'):
                meta = catalogue['data']
            if not meta.get('language'):
                return [],'该视频没有可用的原始英文字幕，可在视频详情使用百炼转写'
            if not meta.get('track_id'):
                cache("youtube:caption-selection:"+video_id, {'language':meta['language'],'source':meta['source']})
            field = 'subtitles' if meta['source']=='作者字幕' else 'automatic_captions'
            track = catalogue['data']['tracks'].get(field+':'+meta['language'])
            if not track:
                return [],'所选原始字幕轨道当前不可用，请重新解析；不会改用自动翻译字幕'
            if not meta.get('track_id') and 'tlang' in parse_qs(urlsplit(track['url']).query):
                return [],'原始英文字幕当前不可用；不会改用自动翻译字幕'
            parsed = urlsplit(track['url'])
            if parsed.scheme!='https' or parsed.hostname not in {'www.youtube.com','youtube.com','m.youtube.com'} or parsed.path!='/api/timedtext' or parsed.username:
                return [],'YouTube 返回的字幕地址无效'
            response = httpx.get(track['url'],headers=track['headers'],timeout=25,cookies=request_cookies(),**proxy_options("youtube"))
            response.raise_for_status()
            (folder/'captions.download.vtt').write_text(response.text,encoding='utf-8')
            cues = local_captions(video_id,folder,meta)
            return (cues,'') if cues else ([], '字幕接口未返回有效字幕，请稍后重试或使用百炼转写')
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code==429:
                return [],'YouTube 字幕接口返回 HTTP 429，可手动重试；视频无需重新下载'
            return [],f'YouTube 字幕请求失败（HTTP {exc.response.status_code}），请稍后重试或使用百炼转写'
        except subprocess.SubprocessError as exc:
            if re.search(r'HTTP(?: Error)?[: ]+429\b',str(getattr(exc,'stderr','') or exc),re.I):
                return [],'YouTube 字幕接口返回 HTTP 429，可手动重试；视频无需重新下载'
            return [],'字幕信息获取失败，请稍后重试；视频已保留'
        except (httpx.HTTPError,OSError,ValueError):
            return [],'字幕连接中断或解析失败，请稍后重试；视频已保留'


def fetch_caption_tracks(video_id, meta, selections, folder):
    tracks=[]
    failures=[]
    available={track['id']:track for track in meta.get('tracks',[])}
    for track_id in select_caption_tracks(list(available.values()),selections):
        info=available.get(track_id)
        if not info:
            failures.append(track_id+'：字幕当前不可用')
            continue
        field,language=track_id.split(':')
        track_meta={'track_id':track_id,'language':language,'source':'作者字幕' if field=='subtitles' else 'YouTube 自动字幕'}
        track_folder=folder/track_id.replace(':','.')
        track_folder.mkdir(exist_ok=True)
        cues,reason=fetch_captions(video_id,track_meta,track_folder)
        if cues:
            tracks.append({**info,'language':language,'subtitle':cues,'primary':False})
        else:
            failures.append(info['label']+'：'+reason)
    for language in (value for value in selections if value in {'en','zh'}):
        if not any(track['language'].split('-')[0]==language for track in tracks):
            failures.append(('英语' if language=='en' else '中文')+'字幕未获取')
    if tracks:
        primary=next((track for track in tracks if track['language'].split('-')[0]=='en'),tracks[0])
        primary['primary']=True
        chinese=next((track for track in tracks if track['language'].split('-')[0]=='zh'),None)
        if primary['language'].split('-')[0]=='en' and chinese:
            primary['subtitle']=align_chinese(primary['subtitle'],chinese['subtitle'])
    return tracks,failures


def save_caption_tracks(c, video_id, tracks):
    for track in tracks:
        c.execute("INSERT OR REPLACE INTO caption_track(video_id,id,language,label,subtitle,is_primary) VALUES(?,?,?,?,?,?)",
                  (video_id,track['id'],track['language'],track['label'],json.dumps(track['subtitle'],ensure_ascii=False),int(track['primary'])))


def download(job):
    job_id,video_id = job["id"],job["video_id"]
    payload = json.loads(job["payload"])
    meta = preview(video_id)
    with tempfile.TemporaryDirectory(dir=media_dir()) as temp:
        folder = Path(temp)
        height=payload.get("height",720)
        codec=payload.get("codec","auto")
        prefix={"avc":"avc1","vp9":"vp9","av1":"av01"}.get(codec)
        constraints=f"[height<={height}]" + (f"[vcodec^={prefix}]" if prefix else "")
        format_spec=f"bv*{constraints}+ba[acodec^=mp4a]/b{constraints}/bv*{constraints}+ba"
        if codec=="auto":
            format_spec=f"bv*[height<={height}][vcodec^=avc1]+ba[acodec^=mp4a]/"+format_spec
        command = YTDLP+youtube_proxy_args()+["--newline","--progress","--color","never","--progress-template",
                        "download:LG:%(progress._percent_str)s","--print","after_move:LGFILE:%(filepath)s",
                        "-f",format_spec,
                        "--merge-output-format","mp4","-o",str(folder/"video.%(ext)s"),url_for(video_id)]
        path = None
        with cookie_file() as cookie_path, subprocess.Popen(command+(["--cookies", str(cookie_path)] if cookie_path else []),stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,
                              encoding="utf-8",errors="replace") as process:
            assert process.stdout is not None
            last = -1
            for line in process.stdout:
                if line.startswith("LGFILE:"):
                    path = Path(line[7:].strip())
                elif line.startswith("LG:"):
                    match = re.search(r"\d+",line[3:])
                    if match:
                        progress = min(100,int(match.group()))
                        if progress == last:
                            continue
                        last = progress
                        update(job_id,"merging" if progress==100 else "running","正在处理媒体" if progress==100 else "正在下载",progress)
            if process.wait() or not path or not path.is_file() or path.parent.resolve()!=folder.resolve():
                raise ValueError("下载未完成。请检查 YouTube 连通性、链接权限和 yt-dlp 版本。")
        update(job_id,"merging","正在校验媒体和获取字幕",100)
        duration, codecs = probe(path)
        target_video={"avc":"h264","vp9":"vp9","av1":"av1"}.get(codec,"h264")
        if path.suffix.lower()!=".mp4" or codecs != {"video":target_video,"audio":"aac"}:
            converted = folder/"compatible.mp4"
            run(["ffmpeg","-v","error","-i",str(path),"-c:v","copy" if codecs["video"]==target_video else "libx264","-pix_fmt","yuv420p","-c:a","aac",
                 "-movflags","+faststart",str(converted)],3600)
            path = converted
            duration,_ = probe(path)
        cues = []
        caption_tracks=[]
        failures=[]
        detail = "视频已入库"
        track=payload.get("track")
        if track is not None:
            if track and not any(item["id"]==track for item in meta.get("tracks",[])):
                raise ValueError("所选原始字幕当前不可用，请重新解析。")
            field, _, language=track.partition(":")
            meta["language"]=language
            meta["source"]="作者字幕" if field=="subtitles" else "YouTube 自动字幕"
        if payload.get('tracks') is not None:
            caption_tracks,failures=fetch_caption_tracks(video_id,meta,payload['tracks'],folder)
            cues=next((track['subtitle'] for track in caption_tracks if track['primary']),[])
            if failures:
                detail+='，部分字幕未获取：'+'；'.join(failures)
        elif meta["language"]:
            cues,reason=fetch_captions(video_id,meta,folder)
            if not cues:
                detail = "视频已入库，英文字幕获取失败："+reason+"；可重试获取字幕或使用百炼转写"
        path.replace(media_dir()/(video_id+".mp4"))
        if cues:
            caption_format=payload.get("caption_format","srt")
            (media_dir()/(video_id+"."+caption_format)).write_text(format_captions(cues,caption_format),encoding="utf-8")
            for item in caption_tracks:
                name=video_id+'.'+item['id'].replace(':','.')+'.'+caption_format
                (media_dir()/name).write_text(format_captions(item['subtitle'],caption_format),encoding='utf-8')
        with db() as c:
            collection = payload["collection"]
            if not c.execute("SELECT 1 FROM folder WHERE kind='video' AND name=?",(collection,)).fetchone():
                collection = "未归入合集"
            c.execute("INSERT INTO video(id,title,duration,collection,subtitle) VALUES(?,?,?,?,?)",
                      (video_id,meta["title"],duration,collection,json.dumps(cues,ensure_ascii=False)))
            save_caption_tracks(c,video_id,caption_tracks)
        update(job_id,"succeeded",detail,100,error_code="caption_fetch_failed" if failures or (not cues and meta["language"] and payload.get('tracks') is None) else "")

def aliyun_host(url):
    parsed = urlsplit(url)
    return parsed.scheme=="https" and not parsed.username and (parsed.hostname or "").endswith(".aliyuncs.com")

def transcribe(job, stop):
    prefs = settings()
    payload = json.loads(job["payload"])
    region = payload["region"]
    workspace = payload["workspace"]
    video_id, job_id = job["video_id"],job["id"]
    token = secret("asr_key")
    if not token or (prefs.get("region"),prefs.get("workspace"))!=(region,workspace):
        raise ValueError("请恢复为提交任务时使用的百炼地域、工作空间和密钥。")
    upload_origin = "dashscope.aliyuncs.com" if region=="cn-beijing" else "dashscope-intl.aliyuncs.com"
    origin = f"https://{workspace}.{region}.maas.aliyuncs.com/api/v1"
    auth = {"Authorization":"Bearer "+token}
    model = "fun-asr"
    cloud = job["cloud_id"]
    with httpx.Client(timeout=30,**proxy_options("bailian")) as client:
        if not cloud:
            with tempfile.TemporaryDirectory(dir=media_dir()) as name:
                audio = Path(name)/(uuid.uuid4().hex+".mp3")
                run(["ffmpeg","-v","error","-i",str(media_dir()/(video_id+".mp4")),"-map","0:a:0","-vn","-ac","1",
                     "-ar","16000","-b:a","48k",str(audio)],600)
                update(job_id,"running","正在上传音轨至阿里云百炼")
                policy = client.get("https://"+upload_origin+"/api/v1/uploads",headers=auth,
                                    params={"action":"getPolicy","model":model}).raise_for_status().json()["data"]
                if not aliyun_host(policy["upload_host"]):
                    raise ValueError("百炼返回的上传地址无效。")
                key = policy["upload_dir"]+"/"+audio.name
                form = {dest:policy[src] for dest,src in {"OSSAccessKeyId":"oss_access_key_id",
                        "Signature":"signature","policy":"policy","x-oss-object-acl":"x_oss_object_acl",
                        "x-oss-forbid-overwrite":"x_oss_forbid_overwrite"}.items()}
                with audio.open("rb") as f:
                    client.post(policy["upload_host"],data={**form,"key":key,"success_action_status":"200"},
                                files={"file":(audio.name,f,"audio/mpeg")},timeout=180).raise_for_status()
                update(job_id,"running","正在提交百炼任务",error_code="submitting")
                try:
                    result = client.post(origin+"/services/audio/asr/transcription",headers={**auth,
                        "X-DashScope-Async":"enable","X-DashScope-OssResourceResolve":"enable"},
                        json={"model":model,"input":{"file_urls":["oss://"+key]},
                              "parameters":{"channel_id":[0],"language_hints":["en"]}}).raise_for_status().json()
                    cloud = result["output"]["task_id"]
                    if not isinstance(cloud, str) or not cloud.strip():
                        raise ValueError("缺少云端任务编号")
                except (httpx.HTTPError,KeyError,TypeError,ValueError) as exc:
                    raise TaskError("百炼提交结果未知，请先在百炼控制台确认是否已生成任务。","submission_unknown") from exc
                with db() as c:
                    c.execute("UPDATE job SET cloud_id=?,error_code='' WHERE id=?",(cloud,job_id))
        update(job_id,"running","百炼正在转写，可关闭页面后继续查看")
        deadline = time.monotonic()+3600
        while not stop.is_set() and time.monotonic()<deadline:
            response = client.get(origin+"/tasks/"+cloud,headers=auth).raise_for_status().json()["output"]
            state = response["task_status"]
            if state=="SUCCEEDED":
                result = response["results"][0]
                if result["subtask_status"]!="SUCCEEDED":
                    raise TaskError("百炼未能转写该音轨。","cloud_failed")
                link = result["transcription_url"]
                if not aliyun_host(link):
                    raise ValueError("百炼返回的字幕地址无效。")
                data = client.get(link).raise_for_status().json()
                cues = [[s["begin_time"],s["end_time"],s["text"].strip(),"","百炼转写"]
                        for track in data["transcripts"] for s in track.get("sentences",[])
                        if s["end_time"]>s["begin_time"]>=0 and s["text"].strip()]
                if not cues:
                    raise TaskError("百炼未识别出带时间戳的英文句子。","cloud_failed")
                with db() as c:
                    c.execute("UPDATE video SET subtitle=? WHERE id=? AND subtitle='[]'",
                              (json.dumps(sorted(cues),ensure_ascii=False),video_id))
                update(job_id,"succeeded","英文字幕已生成",100)
                return
            if state not in {"PENDING","RUNNING"}:
                raise TaskError("百炼任务未成功，请在百炼控制台查看任务状态。","cloud_failed")
            stop.wait(5)
        if not stop.is_set():
            raise ValueError("查询已超时，可以从队列继续查询原任务。")

