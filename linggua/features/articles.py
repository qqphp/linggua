import base64
import binascii
import json
import re
from ..text import safe_url
from ..contracts import ArticleDetail, Article, Chinese
from fastapi import APIRouter
from .common import error, folder_add
from typing import Literal
from ..db import db

router = APIRouter()

@router.get("/api/article/{article_id}", response_model=ArticleDetail)
def article(article_id: int):
    with db() as c:
        row = c.execute("SELECT * FROM article WHERE id=?",(article_id,)).fetchone()
    if not row:
        error("找不到文章。",404)
    return {**dict(row),"body":json.loads(row["body"])}

@router.post("/api/article",status_code=201)
def add_article(data: Article):
    if data.url and not safe_url(data.url):
        error("请输入有效的原文链接。")
    if data.cover:
        if data.cover.startswith("data:"):
            match=re.fullmatch(r"data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)",data.cover)
            try:
                image=base64.b64decode(match[2],validate=True) if match else b""
            except binascii.Error:
                image=b""
            if not image or len(image)>2*1024*1024:
                error("封面需为 2 MB 以内的 PNG、JPEG 或 WebP。")
        elif not safe_url(data.cover) or not data.cover.startswith("https://") or len(data.cover)>2000:
            error("请输入有效的 HTTPS 封面地址。")
    body = [[paragraph.strip(),""] for paragraph in data.text.splitlines() if paragraph.strip()]
    if not body:
        error("请输入英文正文。")
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        existing = c.execute("SELECT id FROM article WHERE url=?",(data.url,)).fetchone() if data.url else None
        if existing:
            return {"id":existing["id"]}
        folder_add(c,"article",data.category)
        item_id = c.execute("INSERT INTO article(title,category,source,url,published,body,cover) VALUES(?,?,?,?,?,?,?)",
                           (data.title,data.category,data.source,data.url,data.published,json.dumps(body,ensure_ascii=False),data.cover)).lastrowid
    return {"id":item_id}

@router.put("/api/chinese/{kind}/{item}")
def save_chinese(kind: Literal["video","article"],item: str,data: Chinese):
    field, english_index, chinese_index = ("subtitle",2,3) if kind=="video" else ("body",0,1)
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        row = c.execute(f"SELECT {field} FROM {kind} WHERE id=?",(item,)).fetchone()
        body = json.loads(row[0]) if row else []
        if data.index>=len(body) or body[data.index][english_index]!=data.english:
            error("内容已变化，请重新打开学习页。",409)
        body[data.index][chinese_index] = data.chinese
        c.execute(f"UPDATE {kind} SET {field}=? WHERE id=?",(json.dumps(body,ensure_ascii=False),item))
    return {"ok":True}
