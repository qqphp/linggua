import json
from datetime import date

from fastapi import APIRouter, Query

from ..db import db, rows

router = APIRouter(prefix="/api/settings/request-logs")


@router.get("")
def list_logs(category: str = Query(default="", max_length=40), day: date | None = None,
              page: int = Query(default=1, ge=1)):
    where = "WHERE (?='' OR category=?) AND (?='' OR substr(created,1,10)=?)"
    args = (category, category, day.isoformat() if day else "", day.isoformat() if day else "")
    with db() as c:
        total = c.execute("SELECT COUNT(*) FROM request_log " + where, args).fetchone()[0]
        pages = max(1, (total + 29) // 30)
        page = min(page, pages)
        items = rows(c, "SELECT * FROM request_log " + where + " ORDER BY id DESC LIMIT 30 OFFSET ?", (*args, (page - 1) * 30))
        categories = [row[0] for row in c.execute("SELECT DISTINCT category FROM request_log ORDER BY category")]
    for item in items:
        item["parameters"] = json.loads(item["parameters"])
    return {"items": items, "total": total, "page": page, "pages": pages, "categories": categories}


@router.delete("")
def clear_logs():
    with db() as c:
        c.execute("DELETE FROM request_log")
    return {"ok": True}
