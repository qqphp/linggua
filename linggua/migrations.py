def migrate(c):
    migrate_v1(c)
    if c.execute("SELECT 1 FROM schema_version WHERE version=2").fetchone():
        return
    for column, default in [("collocations", "[]"), ("personal_example", ""), ("memory_hint", "")]:
        c.execute(f"ALTER TABLE word ADD COLUMN {column} TEXT NOT NULL DEFAULT '{default}'")
    c.execute("ALTER TABLE example ADD COLUMN source_path TEXT NOT NULL DEFAULT ''")
    c.execute("INSERT INTO schema_version VALUES(2)")


def migrate_v1(c):
    c.execute("CREATE TABLE IF NOT EXISTS schema_version(version INTEGER PRIMARY KEY)")
    if c.execute("SELECT 1 FROM schema_version WHERE version=1").fetchone():
        return
    for column, definition in [("description", "TEXT NOT NULL DEFAULT ''"), ("sort", "INTEGER NOT NULL DEFAULT 0")]:
        if column not in {row["name"] for row in c.execute("PRAGMA table_info(folder)")}:
            c.execute(f"ALTER TABLE folder ADD COLUMN {column} {definition}")
    if "cover" not in {row["name"] for row in c.execute("PRAGMA table_info(article)")}:
        c.execute("ALTER TABLE article ADD COLUMN cover TEXT NOT NULL DEFAULT ''")
    if "phonetic" not in {row["name"] for row in c.execute("PRAGMA table_info(word)")}:
        c.execute("ALTER TABLE word ADD COLUMN phonetic TEXT NOT NULL DEFAULT ''")
    if "created" not in {row["name"] for row in c.execute("PRAGMA table_info(event)")}:
        c.execute("ALTER TABLE event ADD COLUMN created TEXT NOT NULL DEFAULT ''")
    for table in ("video","article"):
        if "completed" not in {row["name"] for row in c.execute(f"PRAGMA table_info({table})")}:
            c.execute(f"ALTER TABLE {table} ADD COLUMN completed INTEGER NOT NULL DEFAULT 0")
    c.execute("CREATE TABLE IF NOT EXISTS favorite(kind TEXT, item TEXT, PRIMARY KEY(kind,item))")
    c.execute("CREATE TABLE IF NOT EXISTS grammar_progress(lesson TEXT PRIMARY KEY, completed INTEGER NOT NULL DEFAULT 0)")
    c.execute("""CREATE TABLE IF NOT EXISTS translation_log(id INTEGER PRIMARY KEY, source TEXT,
              direction TEXT, result TEXT, created TEXT)""")
    if "error_code" not in {r["name"] for r in c.execute("PRAGMA table_info(job)")}:
        c.execute("ALTER TABLE job ADD COLUMN error_code TEXT NOT NULL DEFAULT ''")
        c.execute("UPDATE job SET error_code='submission_unknown' WHERE detail LIKE '%结果未知%'")
        c.execute("UPDATE job SET error_code='cloud_failed' WHERE detail LIKE '%未成功%'")
        c.execute("UPDATE job SET error_code='caption_fetch_failed' WHERE state='succeeded' AND detail LIKE '%字幕获取失败%'")
    c.execute("INSERT OR IGNORE INTO schema_version VALUES(1)")
