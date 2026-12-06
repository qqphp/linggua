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

import httpx

from .db import MEDIA, NOW, db, secret, settings
from .sources import plain

VIDEO_ID = re.compile(r"[A-Za-z0-9_-]{11}")
YTDLP = [sys.executable,"-m","yt_dlp","--ignore-config","--no-playlist","--js-runtimes","node","--socket-timeout","20","--encoding","utf-8"]
WAKE = threading.Event()
POSTER_LOCK = threading.Lock()

def make_poster(video_id,source,duration):
    target=MEDIA/(video_id+".poster.jpg")
    with POSTER_LOCK:
        if not target.is_file():
            with tempfile.TemporaryDirectory(dir=MEDIA) as temp:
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
    options=[arg for arg in YTDLP if arg!="--no-playlist"]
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
    return subprocess.run(args,capture_output=True,text=True,encoding="utf-8",errors="replace",timeout=timeout,check=True)

def preview(video_id):
    result = json.loads(run(YTDLP+["--skip-download","--dump-single-json",url_for(video_id)],85).stdout)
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
                tracks.append({"id":key+":"+code,"label":(items[0].get("name") or code)+" ("+label+")"})
    profiles=set()
    for item in result.get("formats",[]):
        vc=item.get("vcodec") or ""
        height=item.get("height")
        codec=next((name for name,prefixes in (("avc",("avc1","h264")),("vp9",("vp9","vp09")),("av1",("av01","av1"))) if vc.startswith(prefixes)),None)
        if isinstance(height,int) and height>=144 and codec:
            profiles.add((height,codec))
    return {"id":video_id,"title":result["title"],"duration":result["duration"],"language":lang,"source":source,
            "channel":result.get("channel") or result.get("uploader"),"uploaded":result.get("upload_date"),
            "views":result.get("view_count"),"thumbnail":result.get("thumbnail"),"description":result.get("description"),
            "chapters":[{"start":item["start_time"],"title":item["title"]} for item in result.get("chapters") or []],
            "tracks":tracks,"profiles":[{"height":height,"codec":codec} for height,codec in sorted(profiles,reverse=True)]}

def milliseconds(value):
    parts = value.replace(",",".").split(":")
    total = 0.0
    for part in parts:
        total = 60*total+float(part)
    return round(total*1000)

def parse_vtt(text, source):
    cues = []
    for block in re.split(r"\n\s*\n",text.replace("\r","")):
        lines = block.splitlines()
        for index,line in enumerate(lines):
            match = re.fullmatch(r"\s*([\d:.]+)\s*-->\s*([\d:.]+)(?:\s+.*)?",line)
            if not match:
                continue
            start,end = map(milliseconds,match.groups())
            content = plain("\n".join(lines[index+1:]))
            if content and end > start:
                if cues and content == cues[-1][2] and start <= cues[-1][1]+250:
                    cues[-1][1] = max(cues[-1][1],end)
                else:
                    cues.append([start,end,content,"",source])
            break
    return sorted(cues,key=lambda item:item[0])

def update(job_id,state,detail="",progress=None):
    with db() as c:
        c.execute("UPDATE job SET state=?,detail=?,progress=?,updated=? WHERE id=?",
                  (state,detail,progress,NOW(),job_id))

def format_captions(cues, kind):
    def stamp(value):
        value=int(value)
        hours,remainder=divmod(value,3600000)
        minutes,remainder=divmod(remainder,60000)
        seconds,millis=divmod(remainder,1000)
        separator="," if kind=="srt" else "."
        return f"{hours:02d}:{minutes:02d}:{seconds:02d}{separator}{millis:03d}"
    blocks = [f"{index}\n{stamp(start)} --> {stamp(end)}\n{text}" for index,(start,end,text,*_) in enumerate(cues,1)]
    return ("WEBVTT\n\n" if kind=="vtt" else "")+"\n\n".join(blocks)+"\n"

def probe(path):
    data = json.loads(run(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(path)],40).stdout)
    streams = {row["codec_type"]:row["codec_name"] for row in data["streams"] if row["codec_type"] in {"video","audio"}}
    duration = float(data["format"].get("duration",0))
    if not all(kind in streams for kind in ("video","audio")) or duration <= 0:
        raise ValueError("文件缺少可播放的画面或音轨。")
    return duration,streams

def fetch_captions(video_id,meta,folder):
    if not meta.get('language'):
        return [],'该视频没有可用的原始英文字幕'
    flag='--write-subs' if meta['source']=='作者字幕' else '--write-auto-subs'
    reason='未取得有效字幕文件'
    try:
        run(YTDLP+['--skip-download',flag,'--sub-langs','^'+re.escape(meta['language'])+'$',
                   '--sub-format','vtt','--retries','3','--retry-sleep','2',
                   '-o',str(folder/'captions.%(ext)s'),url_for(video_id)],90)
    except (subprocess.SubprocessError,OSError) as exc:
        detail=str(getattr(exc,'stderr','') or exc)
        if '429' in detail:
            reason='YouTube 请求限流（HTTP 429），请稍后重试'
        elif 'SSL' in detail or 'EOF' in detail:
            reason='YouTube 字幕连接中断，请检查网络后重试'
        elif isinstance(exc,subprocess.TimeoutExpired):
            reason='字幕请求超时，请稍后重试'
        else:
            reason='字幕请求失败，请检查网络或视频访问权限'
    for caption in folder.glob('captions.*.vtt'):
        try:
            cues=parse_vtt(caption.read_text(encoding='utf-8-sig'),meta['source'])
            if cues:
                return cues,''
        except (OSError,ValueError):
            continue
    return [],reason

def download(job):
    job_id,video_id = job["id"],job["video_id"]
    payload = json.loads(job["payload"])
    meta = preview(video_id)
    with tempfile.TemporaryDirectory(dir=MEDIA) as temp:
        folder = Path(temp)
        height=payload.get("height",720)
        codec=payload.get("codec","auto")
        prefix={"avc":"avc1","vp9":"vp9","av1":"av01"}.get(codec)
        constraints=f"[height<={height}]" + (f"[vcodec^={prefix}]" if prefix else "")
        format_spec=f"bv*{constraints}+ba[acodec^=mp4a]/b{constraints}/bv*{constraints}+ba"
        if codec=="auto":
            format_spec=f"bv*[height<={height}][vcodec^=avc1]+ba[acodec^=mp4a]/"+format_spec
        command = YTDLP+["--newline","--progress","--color","never","--progress-template",
                        "download:LG:%(progress._percent_str)s","--print","after_move:LGFILE:%(filepath)s",
                        "-f",format_spec,
                        "--merge-output-format","mp4","-o",str(folder/"video.%(ext)s"),url_for(video_id)]
        path = None
        with subprocess.Popen(command,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,text=True,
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
        detail = "视频已入库"
        track=payload.get("track")
        if track is not None:
            if track and not any(item["id"]==track for item in meta.get("tracks",[])):
                raise ValueError("所选原始字幕当前不可用，请重新解析。")
            field, _, language=track.partition(":")
            meta["language"]=language
            meta["source"]="作者字幕" if field=="subtitles" else "YouTube 自动字幕"
        if meta["language"]:
            cues,reason=fetch_captions(video_id,meta,folder)
            if not cues:
                detail = "视频已入库，英文字幕获取失败："+reason+"；可重试获取字幕或使用百炼转写"
        path.replace(MEDIA/(video_id+".mp4"))
        if cues:
            caption_format=payload.get("caption_format","srt")
            (MEDIA/(video_id+"."+caption_format)).write_text(format_captions(cues,caption_format),encoding="utf-8")
        with db() as c:
            collection = payload["collection"]
            if not c.execute("SELECT 1 FROM folder WHERE kind='video' AND name=?",(collection,)).fetchone():
                collection = "未归入合集"
            c.execute("INSERT INTO video(id,title,duration,collection,subtitle) VALUES(?,?,?,?,?)",
                      (video_id,meta["title"],duration,collection,json.dumps(cues,ensure_ascii=False)))
        update(job_id,"succeeded",detail,100)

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
    with httpx.Client(timeout=30) as client:
        if not cloud:
            with tempfile.TemporaryDirectory(dir=MEDIA) as name:
                audio = Path(name)/(uuid.uuid4().hex+".mp3")
                run(["ffmpeg","-v","error","-i",str(MEDIA/(video_id+".mp4")),"-map","0:a:0","-vn","-ac","1",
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
                update(job_id,"running","正在提交百炼任务")
                try:
                    result = client.post(origin+"/services/audio/asr/transcription",headers={**auth,
                        "X-DashScope-Async":"enable","X-DashScope-OssResourceResolve":"enable"},
                        json={"model":model,"input":{"file_urls":["oss://"+key]},
                              "parameters":{"channel_id":[0],"language_hints":["en"]}}).raise_for_status().json()
                    cloud = result["output"]["task_id"]
                except (httpx.TransportError,KeyError,ValueError) as exc:
                    raise ValueError("百炼提交结果未知，请先在百炼控制台确认是否已生成任务。") from exc
                with db() as c:
                    c.execute("UPDATE job SET cloud_id=? WHERE id=?",(cloud,job_id))
        update(job_id,"running","百炼正在转写，可关闭页面后继续查看")
        deadline = time.monotonic()+3600
        while not stop.is_set() and time.monotonic()<deadline:
            response = client.get(origin+"/tasks/"+cloud,headers=auth).raise_for_status().json()["output"]
            state = response["task_status"]
            if state=="SUCCEEDED":
                result = response["results"][0]
                if result["subtask_status"]!="SUCCEEDED":
                    raise ValueError("百炼未能转写该音轨。")
                link = result["transcription_url"]
                if not aliyun_host(link):
                    raise ValueError("百炼返回的字幕地址无效。")
                data = client.get(link).raise_for_status().json()
                cues = [[s["begin_time"],s["end_time"],s["text"].strip(),"","百炼转写"]
                        for track in data["transcripts"] for s in track.get("sentences",[])
                        if s["end_time"]>s["begin_time"]>=0 and s["text"].strip()]
                if not cues:
                    raise ValueError("百炼未识别出带时间戳的英文句子。")
                with db() as c:
                    c.execute("UPDATE video SET subtitle=? WHERE id=? AND subtitle='[]'",
                              (json.dumps(sorted(cues),ensure_ascii=False),video_id))
                update(job_id,"succeeded","英文字幕已生成",100)
                return
            if state not in {"PENDING","RUNNING"}:
                raise ValueError("百炼任务未成功，请在百炼控制台查看任务状态。")
            stop.wait(5)
        if not stop.is_set():
            raise ValueError("查询已超时，可以从队列继续查询原任务。")

def worker(stop):
    with db() as c:
        c.execute("""UPDATE job SET state=CASE WHEN cloud_id IS NULL THEN 'failed' ELSE 'queued' END,
                  detail=CASE WHEN cloud_id IS NULL THEN '上次运行中断，请检查后重试' ELSE '等待续查百炼' END
                  WHERE state IN ('running','merging')""")
    while not stop.is_set():
        with db() as c:
            row = c.execute("SELECT * FROM job WHERE state='queued' ORDER BY id LIMIT 1").fetchone()
        if not row:
            WAKE.wait(1)
            WAKE.clear()
            continue
        job = dict(row)
        update(job["id"],"running","正在准备")
        try:
            if job["kind"]=="download":
                download(job)
            else:
                transcribe(job,stop)
        except (OSError,ValueError,KeyError,IndexError,TypeError,subprocess.SubprocessError,httpx.HTTPError) as exc:
            if isinstance(exc,httpx.HTTPStatusError):
                reason = f"百炼请求失败（HTTP {exc.response.status_code}），请检查权限、配置或余额。"
            elif isinstance(exc,httpx.TransportError):
                reason = "百炼网络请求中断，可以从队列重试。"
            elif type(exc) is ValueError:
                reason = str(exc)
            else:
                reason = "处理失败，请检查网络、可用磁盘空间与 FFmpeg 配置。"
            update(job["id"],"failed",reason)

