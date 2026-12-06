from contextlib import closing
import tempfile
import unittest
from pathlib import Path
from fastapi.testclient import TestClient
from linggua.app import create_app
from linggua.db import storage_context, db
from linggua.task_state import recovery_action

class ArchitectureTests(unittest.TestCase):
    def test_instances_keep_storage_isolated_and_migration_is_repeatable(self):
        with tempfile.TemporaryDirectory() as a, tempfile.TemporaryDirectory() as b:
            with TestClient(create_app(a,start_worker=False)) as first, TestClient(create_app(b,start_worker=False)) as second:
                self.assertEqual(first.put('/api/grammar/progress',json={'lesson':'isolated','completed':True}).status_code,200)
                self.assertIn('isolated',first.get('/api/library').json()['grammar'])
                self.assertNotIn('isolated',second.get('/api/library').json()['grammar'])
            with TestClient(create_app(a,start_worker=False)) as reopened:
                self.assertIn('isolated',reopened.get('/api/library').json()['grammar'])
            with storage_context(a), db() as c:
                self.assertEqual(c.execute('pragma integrity_check').fetchone()[0],'ok')
                self.assertEqual(c.execute('select count(*) from schema_version').fetchone()[0],1)

    def test_legacy_jobs_gain_codes_without_losing_original_fields(self):
        import sqlite3
        with tempfile.TemporaryDirectory() as directory:
            with closing(sqlite3.connect(Path(directory)/'linggua.sqlite3')) as c, c:
                c.execute("CREATE TABLE job(id INTEGER PRIMARY KEY,kind TEXT,video_id TEXT,payload TEXT,state TEXT,progress INTEGER,detail TEXT,cloud_id TEXT,updated TEXT)")
                c.execute("INSERT INTO job VALUES(7,'transcribe','demo','{}','failed',NULL,'百炼提交结果未知',NULL,'old')")
            with TestClient(create_app(directory,start_worker=False)) as client:
                job=client.get('/api/jobs').json()[0]
                self.assertEqual(job['id'],7)
                self.assertEqual(job['detail'],'百炼提交结果未知')
                self.assertEqual(job['error_code'],'submission_unknown')
                self.assertEqual(job['recovery_action'],'manual_check')
                self.assertEqual(client.post('/api/jobs/7/retry',json={}).status_code,400)

    def test_recovery_policy_does_not_depend_on_display_text(self):
        for code,cloud,state,expected in [('submission_unknown',None,'failed','manual_check'),('', 'task','failed','resume'),('',None,'failed','retry'),('caption_fetch_failed',None,'succeeded','fetch_captions')]:
            self.assertEqual(recovery_action({'error_code':code,'cloud_id':cloud,'state':state,'detail':'arbitrary text'}),expected)

if __name__=='__main__':unittest.main()
