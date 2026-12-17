import threading
import subprocess
import httpx
from .db import db, NOW
from . import media
from .task_state import update

WAKE = threading.Event()

def worker(stop):
    with db() as c:
        c.execute("""UPDATE job SET state='failed',error_code='submission_unknown',
                  detail='百炼提交结果未知，请先在百炼控制台确认是否已生成任务。'
                  WHERE state='running' AND error_code='submitting' AND cloud_id IS NULL""")
        c.execute("""UPDATE job SET state=CASE WHEN cloud_id IS NULL THEN 'failed' ELSE 'queued' END,
                  error_code='interrupted', detail=CASE WHEN cloud_id IS NULL THEN '上次运行中断，请检查后重试' ELSE '等待续查百炼' END
                  WHERE state IN ('running','merging')""")
    while not stop.is_set():
        with db() as c:
            c.execute("BEGIN IMMEDIATE")
            row = c.execute("SELECT * FROM job WHERE state='queued' ORDER BY id LIMIT 1").fetchone()
            if row:
                c.execute("UPDATE job SET state='running',detail='正在准备',updated=? WHERE id=?",(NOW(),row['id']))
        if not row:
            WAKE.wait(1)
            WAKE.clear()
            continue
        job = dict(row)
        try:
            if job["kind"]=="download":
                media.download(job)
            else:
                media.transcribe(job,stop)
        except (OSError,ValueError,KeyError,IndexError,TypeError,subprocess.SubprocessError,httpx.HTTPError) as exc:
            if isinstance(exc,httpx.HTTPStatusError):
                reason = f"百炼请求失败（HTTP {exc.response.status_code}），请检查权限、配置或余额。"
            elif isinstance(exc,httpx.TransportError):
                reason = "百炼网络请求中断，可以从队列重试。"
            elif isinstance(exc,ValueError):
                reason = str(exc)
            else:
                reason = "处理失败，请检查网络、可用磁盘空间与 FFmpeg 配置。"
            update(job["id"],"failed",reason,error_code=getattr(exc,"code","network_error" if isinstance(exc,httpx.TransportError) else "processing_error"))
