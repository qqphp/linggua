from ..contracts import Attempt, Word
from .common import current_day, error, folder_add
from ..db import NOW, db
from datetime import date, timedelta
import json

def normalize(value):
    return " ".join(value.casefold().replace("’","'").split())

def merge_meanings(current, incoming):
    parts = (part.strip() for part in (current+"；"+incoming).split("；"))
    return "；".join(dict.fromkeys(part for part in parts if part))[:500]

def save_word_transaction(data: Word):
    with db() as c:
        folder_add(c,"word",data.deck)
        normalized = normalize(data.term)
        existing = c.execute("SELECT meaning FROM word WHERE deck=? AND normalized=?",
                             (data.deck,normalized)).fetchone()
        meaning = merge_meanings(existing["meaning"] if existing else "", data.meaning)
        row = c.execute("""INSERT INTO word(deck,term,normalized,meaning,due,phonetic) VALUES(?,?,?,?,?,?)
             ON CONFLICT(deck,normalized) DO UPDATE SET meaning=excluded.meaning,
             phonetic=CASE WHEN excluded.phonetic<>'' THEN excluded.phonetic ELSE word.phonetic END RETURNING id""",
             (data.deck,data.term,normalized,meaning,current_day(),data.phonetic)).fetchone()
        for field in ("collocations", "personal_example", "memory_hint"):
            if field in data.model_fields_set:
                value = getattr(data, field)
                c.execute(f"UPDATE word SET {field}=? WHERE id=? AND {field}=?",
                          (json.dumps(value,ensure_ascii=False) if field=="collocations" else value,row["id"],"[]" if field=="collocations" else ""))
        if data.sentence:
            c.execute("""INSERT INTO example(word_id,sentence,source,source_path) VALUES(?,?,?,?)
                      ON CONFLICT(word_id,sentence,source) DO UPDATE SET source_path=CASE WHEN excluded.source_path<>'' THEN excluded.source_path ELSE example.source_path END""",
                      (row["id"],data.sentence,data.source,data.source_path))
    return {"id":row["id"]}

def review_transaction(word_id: int,attempt: Attempt):
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        row = c.execute("SELECT * FROM word WHERE id=?",(word_id,)).fetchone()
        if not row:
            error("找不到词卡。",404)
        if row["due"]>current_day():
            error("这张词卡今日已复习。",409)
        correct = not attempt.reveal and normalize(attempt.answer)==row["normalized"]
        intervals = [1,3,7,14,30]
        due = (date.today()+timedelta(days=intervals[row["step"]] if correct and not attempt.hint else 1)).isoformat()
        step = min(row["step"]+1,4) if correct and not attempt.hint else 0
        c.execute("UPDATE word SET step=?,due=? WHERE id=?",(step,due,word_id))
        c.execute("INSERT INTO event(date,kind,label,seconds,created) VALUES(?,?,?,0,?)",(current_day(),"word",row["term"],NOW()))
    return {"correct":correct,"term":row["term"],"due":due}
