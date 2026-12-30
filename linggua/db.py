import json
import os
import re
import sqlite3
from contextlib import contextmanager
from contextvars import ContextVar
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NOW = lambda: datetime.now().astimezone().isoformat(timespec="seconds")

_storage = ContextVar("linggua_storage", default=None)

@contextmanager
def storage_context(directory=None):
    token = _storage.set(Path(directory) if directory is not None else None)
    try:
        yield
    finally:
        _storage.reset(token)

def default_data_dir():
    return Path(os.environ.get("LINGGUA_DATA_DIR",Path(os.environ.get("LOCALAPPDATA",Path.home()))/"Linggua"))

def data_dir():
    return _storage.get() or default_data_dir()

def media_dir():
    return data_dir()/"media"

@contextmanager
def db():
    connection = sqlite3.connect(data_dir() / "linggua.sqlite3", timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys=ON")
    try:
        with connection:
            yield connection
    finally:
        connection.close()

def initialize():
    media_dir().mkdir(parents=True, exist_ok=True)
    with db() as c:
        c.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS video(id TEXT PRIMARY KEY,title TEXT NOT NULL,duration REAL NOT NULL,
          collection TEXT NOT NULL DEFAULT '',subtitle TEXT NOT NULL DEFAULT '[]',position REAL NOT NULL DEFAULT 0,
          updated TEXT NOT NULL DEFAULT '', demo INTEGER NOT NULL DEFAULT 0);
        CREATE TABLE IF NOT EXISTS caption_track(video_id TEXT REFERENCES video ON DELETE CASCADE,
          id TEXT NOT NULL,language TEXT NOT NULL,label TEXT NOT NULL,subtitle TEXT NOT NULL,
          is_primary INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(video_id,id));
        CREATE TABLE IF NOT EXISTS article(id INTEGER PRIMARY KEY,title TEXT NOT NULL,category TEXT NOT NULL,
          source TEXT NOT NULL,url TEXT NOT NULL,published TEXT NOT NULL,body TEXT NOT NULL,
          position INTEGER NOT NULL DEFAULT 0, updated TEXT NOT NULL DEFAULT '',demo INTEGER NOT NULL DEFAULT 0);
        CREATE UNIQUE INDEX IF NOT EXISTS article_url ON article(url) WHERE url <> '';
        CREATE TABLE IF NOT EXISTS word(id INTEGER PRIMARY KEY,deck TEXT NOT NULL,term TEXT NOT NULL,
          normalized TEXT NOT NULL,meaning TEXT NOT NULL,step INTEGER NOT NULL DEFAULT 0,due TEXT NOT NULL,
          UNIQUE(deck,normalized));
        CREATE TABLE IF NOT EXISTS example(word_id INTEGER REFERENCES word ON DELETE CASCADE, sentence TEXT,
          source TEXT, PRIMARY KEY(word_id,sentence,source));
        CREATE TABLE IF NOT EXISTS folder(kind TEXT,name TEXT, PRIMARY KEY(kind,name));
        CREATE TABLE IF NOT EXISTS event(id INTEGER PRIMARY KEY, date TEXT NOT NULL, kind TEXT NOT NULL,
          label TEXT NOT NULL, seconds INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS job(id INTEGER PRIMARY KEY,kind TEXT NOT NULL,video_id TEXT NOT NULL,
          payload TEXT NOT NULL,state TEXT NOT NULL, progress INTEGER, detail TEXT NOT NULL DEFAULT '',
          cloud_id TEXT, updated TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS job_history ON job(kind,video_id,id);
        CREATE UNIQUE INDEX IF NOT EXISTS active_job ON job(kind,video_id) WHERE state IN ('queued','running','merging');
        CREATE TABLE IF NOT EXISTS study_progress(id INTEGER PRIMARY KEY CHECK(id=1),revision INTEGER NOT NULL,body TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS setting(key TEXT PRIMARY KEY,value BLOB NOT NULL);
        CREATE TABLE IF NOT EXISTS cache(key TEXT PRIMARY KEY,body TEXT NOT NULL,saved TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS request_log(id INTEGER PRIMARY KEY,category TEXT NOT NULL,
          created TEXT NOT NULL,method TEXT NOT NULL,url TEXT NOT NULL,parameters TEXT NOT NULL);
        """)
        from .request_log import CATEGORIES
        c.execute("DELETE FROM request_log WHERE category NOT IN (?,?,?)", CATEGORIES)
        c.execute("DELETE FROM request_log WHERE category='YouTube解析' AND json_extract(parameters,'$.extractor') IS NOT 'yt-dlp'")
        from .migrations import migrate
        migrate(c)
        seed(c)


def seed(c):
    if not c.execute("SELECT 1 FROM setting WHERE key='seeded'").fetchone():
        c.execute("INSERT INTO setting VALUES('seeded','1')")
        cues = [[0,3800,"Good morning! My name is Lily.","早上好！我叫莉莉。","内置练习"],
                [4000,8100,"I would like a cup of coffee.","我想要一杯咖啡。","内置练习"],
                [8300,11900,"Can I have some milk, please?","请问可以加一点牛奶吗？","内置练习"],
                [12100,15500,"Thank you. Have a nice day!","谢谢。祝你今天过得愉快！","内置练习"]]
        c.execute("INSERT INTO video(id,title,duration,collection,subtitle,demo) VALUES(?,?,?,?,?,1)",
                  ("demo","在咖啡店点一杯咖啡",16,"入门练习",json.dumps(cues,ensure_ascii=False)))
        c.execute("INSERT INTO article(title,category,source,url,published,body,demo) VALUES(?,?,?,?,?,?,1)",
                  ("A Small Morning Walk","入门练习","灵瓜原创","","",json.dumps([
                      ["I get up at seven. I open the window and see the sun.","我七点起床。我打开窗户，看见太阳。"],
                      ["I take a short walk. The air is cool, and the street is quiet.","我出去散一小会儿步。空气凉爽，街道很安静。"],
                      ["I buy some bread on my way home. It is a good start to my day.","回家路上我买了些面包。这是一天的好开始。"]
                  ],ensure_ascii=False)))
        for kind, name in [("video","入门练习"),("article","入门练习"),("article","真实资讯"),("word","我的单词")]:
            c.execute("INSERT INTO folder(kind,name) VALUES(?,?)",(kind,name))
        for term,meaning,example in [("coffee","咖啡","I would like a cup of coffee."),
                                     ("window","窗户","I open the window and see the sun."),
                                     ("quiet","安静的","The street is quiet.")]:
            row = c.execute("INSERT INTO word(deck,term,normalized,meaning,due) VALUES(?,?,?,?,?)",
                            ("我的单词",term,term,meaning,NOW()[:10]))
            c.execute("INSERT INTO example(word_id,sentence,source) VALUES(?,?,?)",(row.lastrowid,example,"内置练习"))

    c.executemany("INSERT OR IGNORE INTO folder(kind,name,sort) VALUES(?,?,?)",
                  [("article","未分类",9999),("video","未归入合集",9999)])
    seed_course_words(c)


def seed_course_words(c):
    # Seed once so later folder edits, transfers and deletions stay in effect.
    if not c.execute("INSERT OR IGNORE INTO setting VALUES('course_words_v1','1')").rowcount:
        return
    from .features.words_business import normalize
    starters = json.loads(Path(__file__).with_name("starter_words.json").read_text(encoding="utf8"))
    levels = json.loads(Path(__file__).with_name("course.json").read_text(encoding="utf8"))
    decks = {group["name"]: [(term,meaning,sentence,"入门词汇","") for term,meaning,sentence in group["words"]]
             for group in starters}
    for level in levels:
        cards = decks[level["deck"]] = []
        for unit in level["units"]:
            sentences = re.split(r"(?<=[.!?]) +",unit["en"])
            for term,meaning in unit["words"]:
                pattern = re.compile(r"\b"+re.escape(term)+r"\b",re.I)
                sentence = next(line for line in sentences if pattern.search(line))
                cards.append((term,meaning,sentence,level["code"]+" · "+unit["title"],"course/"+unit["id"]+"/3"))
    for sort,(deck,cards) in enumerate(decks.items(),100):
        c.execute("INSERT OR IGNORE INTO folder(kind,name,sort) VALUES('word',?,?)",(deck,sort))
        for term,meaning,sentence,source,path in cards:
            # Empty due dates keep new cards out of the review queue until first practice.
            row = c.execute("INSERT OR IGNORE INTO word(deck,term,normalized,meaning,due) VALUES(?,?,?,?,'')",
                            (deck,term,normalize(term),meaning))
            if row.rowcount:
                c.execute("INSERT INTO example(word_id,sentence,source,source_path) VALUES(?,?,?,?)",
                          (row.lastrowid,sentence,source,path))


def rows(c, sql, args=()):
    return [dict(row) for row in c.execute(sql,args)]

def cached(key):
    with db() as c:
        row = c.execute("SELECT * FROM cache WHERE key=?",(key,)).fetchone()
    return {"data":json.loads(row["body"]),"saved":row["saved"]} if row else None

def cache(key, data):
    saved = NOW()
    with db() as c:
        c.execute("INSERT OR REPLACE INTO cache VALUES(?,?,?)",(key,json.dumps(data,ensure_ascii=False),saved))
    return {"data":data,"saved":saved}

def settings(preference_key="preferences"):
    with db() as c:
        row = c.execute("SELECT value FROM setting WHERE key=?",(preference_key,)).fetchone()
    return json.loads(row[0]) if row else {}

def secret(name):
    with db() as c:
        row = c.execute("SELECT value FROM setting WHERE key=?",(name,)).fetchone()
    return decrypt_secret(row[0]) if row else ""

def decrypt_secret(value):
    import win32crypt
    return win32crypt.CryptUnprotectData(value,None,None,None,1)[1].decode()

def text_model_settings(endpoint=None):
    # Read both values from one snapshot, even if settings change during decryption.
    with db() as c:
        values = dict(c.execute("SELECT key,value FROM setting WHERE key IN ('preferences','text_key')"))
    prefs = json.loads(values.get("preferences","{}"))
    if "text_key" not in values or (endpoint is not None and not same_model_endpoint(prefs, endpoint)):
        return prefs, ""
    return prefs, decrypt_secret(values["text_key"])

def same_model_endpoint(saved, url):
    return saved.get("text_url","").rstrip("/") == url.rstrip("/")


def save_settings(data, keys, *, preference_key="preferences"):
    encrypted = {}
    for name,value in keys.items():
        if value:
            import win32crypt
            encrypted[name] = win32crypt.CryptProtectData(value.encode(),"Linggua",None,None,None,1)
    with db() as c:
        c.execute("BEGIN IMMEDIATE")
        if preference_key == "preferences" and keys.get("text_key") is None:
            previous = c.execute("SELECT value FROM setting WHERE key='preferences'").fetchone()
            saved = json.loads(previous[0]) if previous else {}
            if not same_model_endpoint(saved, data.get("text_url","")) and c.execute(
                    "SELECT 1 FROM setting WHERE key='text_key'").fetchone():
                raise ValueError("更换文字接口地址时，请重新填写或清除原密钥。")
        c.execute("INSERT OR REPLACE INTO setting VALUES(?,?)",(preference_key,json.dumps(data)))
        for name,value in keys.items():
            if value == "":
                c.execute("DELETE FROM setting WHERE key=?",(name,))
            elif value:
                c.execute("INSERT OR REPLACE INTO setting VALUES(?,?)",(name,encrypted[name]))

