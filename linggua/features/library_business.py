from ..contracts import FolderKind, Short, Folder, FolderRemoval
from .common import error, folder_add
from ..db import db, rows
from .words_business import merge_meanings

def folder_transaction(data: Folder):
    reserved = {"video":"未归入合集","article":"未分类"}.get(data.kind)
    if reserved and reserved in (data.name,data.previous):
        error("系统默认分类不可修改。")
    field,table = {"video":("collection","video"),"article":("category","article"),"word":("deck","word")}[data.kind]
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        if data.previous and not c.execute("SELECT 1 FROM folder WHERE kind=? AND name=?",(data.kind,data.previous)).fetchone():
            error("找不到分类。",404)
        if not data.previous and c.execute("SELECT 1 FROM folder WHERE kind=? AND name=?",(data.kind,data.name)).fetchone():
            error("已有同名分类。",409)
        if data.previous and data.previous!=data.name:
            if c.execute("SELECT 1 FROM folder WHERE kind=? AND name=?",(data.kind,data.name)).fetchone():
                error("已有同名分类。",409)
            c.execute(f"UPDATE {table} SET {field}=? WHERE {field}=?",(data.name,data.previous))
            c.execute("DELETE FROM folder WHERE kind=? AND name=?",(data.kind,data.previous))
        folder_add(c,data.kind,data.name)
        c.execute("UPDATE folder SET description=?,sort=? WHERE kind=? AND name=?",(data.description,data.sort,data.kind,data.name))
    return {"ok":True}

def remove_folder_transaction(kind: FolderKind,name: Short,data: FolderRemoval):
    reserved = {"video":"未归入合集","article":"未分类"}.get(kind)
    if name==reserved:
        error("系统默认分类不可删除。")
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        if not c.execute("SELECT 1 FROM folder WHERE kind=? AND name=?",(kind,name)).fetchone():
            error("找不到分类。",404)
        if kind=="word":
            words=rows(c,"SELECT * FROM word WHERE deck=?",(name,))
            if words and (data.move_to==name or not c.execute("SELECT 1 FROM folder WHERE kind='word' AND name=?",(data.move_to,)).fetchone()):
                error("请选择接收原有单词的词典。")
            for old in words:
                current=c.execute("SELECT * FROM word WHERE deck=? AND normalized=?",(data.move_to,old["normalized"])).fetchone()
                if not current:
                    c.execute("UPDATE word SET deck=? WHERE id=?",(data.move_to,old["id"]))
                    continue
                c.execute("""INSERT INTO example(word_id,sentence,source,source_path) SELECT ?,sentence,source,source_path FROM example WHERE word_id=?
                          ON CONFLICT(word_id,sentence,source) DO UPDATE SET source_path=CASE WHEN example.source_path='' THEN excluded.source_path ELSE example.source_path END""",(current["id"],old["id"]))
                for field in ("collocations", "personal_example", "memory_hint"):
                    if current[field] in ("", "[]"):
                        c.execute(f"UPDATE word SET {field}=? WHERE id=?", (old[field],current["id"]))
                meanings=merge_meanings(current["meaning"],old["meaning"])
                studied=[item for item in (current,old) if item["due"]] or [current]
                c.execute("UPDATE word SET meaning=?,due=?,step=?,phonetic=? WHERE id=?",
                          (meanings,min(item["due"] for item in studied),min(item["step"] for item in studied),current["phonetic"] or old["phonetic"],current["id"]))
                c.execute("DELETE FROM word WHERE id=?",(old["id"],))
        else:
            field = "category" if kind=="article" else "collection"
            c.execute(f"UPDATE {kind} SET {field}=? WHERE {field}=?",(reserved,name))
        c.execute("DELETE FROM folder WHERE kind=? AND name=?",(kind,name))
    return {"ok":True}
