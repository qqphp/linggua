from .library_business import folder_transaction, remove_folder_transaction
from fastapi import APIRouter
from ..contracts import FolderKind, Short, Folder, FolderRemoval, GrammarProgress
from .common import current_day, error, folder_add
from typing import Literal
from ..db import db, rows
import json

router = APIRouter()

@router.get("/api/library")
def library():
    with db() as c:
        c.execute("BEGIN")
        videos = rows(c,"SELECT id,title,duration,collection,position,updated,demo,completed FROM video ORDER BY demo DESC,rowid DESC")
        articles = rows(c,"SELECT id,title,category,source,url,published,position,updated,demo,completed,json_array_length(body) AS paragraphs,CASE WHEN length(cover)>0 THEN 1 ELSE 0 END AS has_cover FROM article ORDER BY demo DESC,id DESC")
        words = rows(c,"SELECT * FROM word ORDER BY due='',due,id")
        examples = rows(c,"SELECT * FROM example ORDER BY rowid")
        # Older collections stored only the title; link them when the source is unambiguous.
        for source in {item["source"] for item in examples if not item["source_path"] and item["source"]}:
            matches = [("video", item) for item in rows(c,"SELECT id,subtitle AS content FROM video WHERE title=?",(source,))]
            matches += [("article", item) for item in rows(c,"SELECT id,body AS content FROM article WHERE title=?",(source,))]
            if len(matches) != 1:
                continue
            kind, item = matches[0]
            content = json.loads(item["content"])
            for example in examples:
                if example["source"] != source or example["source_path"]:
                    continue
                position = next((cue[0]/1000 if kind=="video" else index for index,cue in enumerate(content)
                                 if (cue[2] if kind=="video" else cue[0]) == example["sentence"]), None)
                example["source_path"] = kind+"/"+str(item["id"])+(('/'+str(position)) if position is not None else '')
        folders = rows(c,"SELECT * FROM folder ORDER BY sort,name")
        favorites=rows(c,"SELECT * FROM favorite")
        grammar=[row[0] for row in c.execute("SELECT lesson FROM grammar_progress WHERE completed=1 ORDER BY lesson")]
        grammar_notes={row["key"][len("grammar:note:"):]:json.loads(row["body"]) for row in c.execute("SELECT key,body FROM cache WHERE key LIKE 'grammar:note:%'")}
    by_id = {item["id"]:item for item in words}
    for word in words:
        word["examples"] = []
        word["collocations"] = json.loads(word["collocations"])
    for example in examples:
        by_id[example["word_id"]]["examples"].append(example)
    return {"videos":videos,"articles":articles,"words":words,"folders":folders,"favorites":favorites,"grammar":grammar,"grammar_notes":grammar_notes,"today":current_day()}

@router.put("/api/grammar/progress")
def grammar_progress(data: GrammarProgress):
    with db() as c:
        c.execute("INSERT INTO grammar_progress(lesson,completed) VALUES(?,?) ON CONFLICT(lesson) DO UPDATE SET completed=excluded.completed",
                  (data.lesson,int(data.completed)))
    return {"completed":int(data.completed)}

@router.put("/api/folders")
def folder(data: Folder):
    return folder_transaction(data)

@router.delete("/api/folders/{kind}")
def remove_folder(kind: FolderKind,name: Short,data: FolderRemoval):
    return remove_folder_transaction(kind, name, data)

@router.put("/api/favorite/{kind}/{item}")
def favorite(kind: Literal["article","video"],item: str,enabled: bool):
    with db() as c:
        if not c.execute(f"SELECT 1 FROM {kind} WHERE id=?",(item,)).fetchone():
            error("找不到内容。",404)
        if enabled:
            c.execute("INSERT OR IGNORE INTO favorite VALUES(?,?)",(kind,item))
        else:
            c.execute("DELETE FROM favorite WHERE kind=? AND item=?",(kind,item))
    return {"ok":True}

@router.put("/api/folders/{kind}/{item}")
def assign(kind: Literal["video","article"],item: str,data: Folder):
    if data.kind != kind:
        error("分类类型与内容不匹配。")
    field = "collection" if kind=="video" else "category"
    with db() as c:
        folder_add(c,kind,data.name)
        if not c.execute(f"UPDATE {kind} SET {field}=? WHERE id=?",(data.name,item)).rowcount:
            error("找不到该内容。",404)
    return {"ok":True}
