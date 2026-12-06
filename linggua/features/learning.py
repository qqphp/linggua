from ..integrations import feeds
from fastapi import APIRouter, HTTPException
from ..contracts import Activity
from .common import current_day
from typing import Literal
from ..db import NOW, db, rows
from datetime import date, timedelta

router = APIRouter()

@router.post("/api/activity")
def activity(data: Activity):
    with db() as c:
        if data.kind in {"video","article"}:
            position = int(data.position) if data.kind=="article" else data.position
            c.execute(f"UPDATE {data.kind} SET position=?,updated=? WHERE id=?",(position,NOW(),data.item))
        if data.seconds or data.kind in {"grammar","sound","translate"}:
            c.execute("INSERT INTO event(date,kind,label,seconds,created) VALUES(?,?,?,?,?)",
                      (current_day(),data.kind,data.label,data.seconds,NOW()))
    return {"ok":True}

@router.get("/api/stats")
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

@router.get("/api/discover/{source}")
def discover(source: Literal["nasa","hn","wiki"],refresh: bool=False,
             ranking: Literal["top","best","new","ask","show"]="top", day: date | None=None):
    return feeds.discover(source,refresh,ranking,day)

@router.get("/api/translations")
def translations():
    with db() as c:
        return rows(c,"SELECT * FROM translation_log ORDER BY id DESC LIMIT 50")
