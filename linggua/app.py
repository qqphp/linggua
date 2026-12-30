from contextlib import asynccontextmanager
from contextvars import copy_context
import threading
from pathlib import Path
from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.middleware.trustedhost import TrustedHostMiddleware
from . import tasks
from .db import ROOT, initialize, storage_context, default_data_dir
from .features import library, videos, jobs, articles, words, learning, settings, ai, reading, request_logs, study_progress, pronunciation


def create_app(data_dir=None, *, start_worker=True):
    directory = Path(data_dir) if data_dir is not None else default_data_dir()
    @asynccontextmanager
    async def lifespan(app):
        with storage_context(directory):
            initialize()
            stop = threading.Event()
            runner = None
            if start_worker:
                context = copy_context()
                runner = threading.Thread(target=context.run, args=(tasks.worker, stop), daemon=True)
                runner.start()
            try:
                yield
            finally:
                stop.set()
                tasks.WAKE.set()
                if runner:
                    runner.join(2)

    app = FastAPI(title="灵瓜", lifespan=lifespan)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=["localhost", "127.0.0.1", "testserver"])

    @app.middleware("http")
    async def local_writes(request: Request, call_next):
        origin = request.headers.get("origin")
        if request.method not in {"GET", "HEAD", "OPTIONS"} and origin and origin != str(request.base_url).rstrip("/"):
            return JSONResponse({"detail": "仅允许灵瓜页面发起此操作。"}, status_code=403)
        with storage_context(directory):
            return await call_next(request)

    for feature in (library, videos, jobs, articles, words, learning, settings, ai, reading, request_logs, study_progress, pronunciation):
        app.include_router(feature.router)
    if (ROOT/"dist"/"assets").is_dir():
        app.mount("/assets", StaticFiles(directory=ROOT/"dist"/"assets"), name="assets")

    @app.get("/api/health")
    def health():
        return {"ok": True}

    @app.get("/")
    def home():
        index = ROOT/"dist"/"index.html"
        if not index.is_file():
            return JSONResponse({"detail": "请先运行 npm run build 或启动脚本。"}, status_code=503)
        return FileResponse(index)
    return app


app = create_app()
