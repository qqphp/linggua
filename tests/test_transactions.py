import tempfile
import threading
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from linggua import tasks
from linggua.app import create_app
from linggua.db import db, storage_context


class TransactionTests(unittest.TestCase):
    def setUp(self):
        directory = self.enterContext(tempfile.TemporaryDirectory())
        self.enterContext(storage_context(directory))
        self.client = self.enterContext(TestClient(create_app(directory, start_worker=False)))

    def test_interrupted_submission_requires_confirmation_for_that_job(self):
        with db() as c:
            c.execute("UPDATE video SET subtitle='[]' WHERE id='demo'")
            job = c.execute("""INSERT INTO job(kind,video_id,payload,state,updated,error_code)
                VALUES('transcribe','demo','{}','running','','submitting')""").lastrowid
        stop = threading.Event()
        stop.set()
        tasks.worker(stop)
        self.assertEqual(self.client.get('/api/jobs').json()[0]['recovery_action'], 'manual_check')
        self.assertEqual(self.client.get('/api/video/demo').json()['unconfirmed_job_id'], job)
        self.assertEqual(self.client.post(f'/api/jobs/{job}/retry').status_code, 400)
        config = dict(asr_ready=True, ffmpeg=True, workspace='test', region='cn-beijing')
        with patch('linggua.features.jobs.settings_public', return_value=config):
            for suffix in ('', f'?confirmed_job_id={job+1}'):
                self.assertEqual(self.client.post('/api/transcribe/demo'+suffix).status_code, 409)
            self.assertEqual(self.client.post(f'/api/transcribe/demo?confirmed_job_id={job}').status_code, 202)

    def test_restart_resumes_only_known_cloud_task(self):
        with db() as c:
            c.execute("""INSERT INTO job(kind,video_id,payload,state,updated,error_code,cloud_id)
                VALUES('transcribe','demo','{}','running','','submitting','existing')""")
        stop = threading.Event()
        stop.set()
        tasks.worker(stop)
        job = self.client.get('/api/jobs').json()[0]
        self.assertEqual((job['state'], job['recovery_action']), ('queued', 'none'))

    def test_obsolete_download_cannot_replace_existing_media(self):
        with db() as c:
            job = c.execute("""INSERT INTO job(kind,video_id,payload,state,updated)
                VALUES('download','demo','{}','failed','')""").lastrowid
        self.assertEqual(self.client.post(f'/api/jobs/{job}/retry').status_code, 409)
        self.assertEqual(self.client.get('/api/jobs').json()[0]['recovery_action'], 'none')

    def test_duplicate_download_rolls_back_new_collection(self):
        data = dict(url='https://youtu.be/abcdefghijk', permission=True, collection='First')
        with patch('linggua.features.jobs.shutil.which', return_value='tool'):
            self.assertEqual(self.client.post('/api/download', json=data).status_code, 202)
            data['collection'] = 'Unwanted'
            self.assertEqual(self.client.post('/api/download', json=data).status_code, 409)
        self.assertNotIn('Unwanted', [item['name'] for item in self.client.get('/api/library').json()['folders']])

    def test_stale_folder_edit_does_not_create_another_folder(self):
        data = dict(kind='article', previous='missing', name='new')
        self.assertEqual(self.client.put('/api/folders', json=data).status_code, 404)
        self.assertNotIn('new', [item['name'] for item in self.client.get('/api/library').json()['folders']])

    def test_word_meanings_deduplicate_whole_entries_only(self):
        for meaning in ('苹果树', '苹果', '苹果树；果实'):
            result = self.client.put('/api/word', json=dict(term='apple', meaning=meaning))
            self.assertEqual(result.status_code, 200)
        words = self.client.get('/api/library').json()['words']
        self.assertEqual(next(w['meaning'] for w in words if w['term']=='apple'), '苹果树；苹果；果实')

    def test_saving_new_model_endpoint_requires_replacing_or_clearing_old_key(self):
        original = 'https://original.example/v1'
        changed = 'https://changed.example/v1'
        with db() as c:
            c.execute("INSERT OR REPLACE INTO setting VALUES('text_key',?)", (b'opaque',))
            c.execute("INSERT OR REPLACE INTO setting VALUES('preferences',?)",
                      ('{"text_url":"https://original.example/v1"}',))
        response = self.client.put('/api/settings',json={'text_url':changed})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.client.get('/api/settings').json()['text_url'], original)
        self.assertTrue(self.client.put('/api/settings',json={'text_url':original+'/'}).json()['text_ready'])
        self.assertFalse(self.client.put('/api/settings',json={'text_url':changed,'text_key':''}).json()['text_ready'])

    def test_cloud_failure_cannot_requeue_terminal_task(self):
        with db() as c:
            c.execute("UPDATE video SET subtitle='[]' WHERE id='demo'")
            job = c.execute("""INSERT INTO job(kind,video_id,payload,state,updated,error_code,cloud_id)
                VALUES('transcribe','demo','{}','failed','','cloud_failed','expired')""").lastrowid
        self.assertEqual(self.client.get('/api/jobs').json()[0]['recovery_action'], 'none')
        self.assertEqual(self.client.post(f'/api/jobs/{job}/retry').status_code, 409)

    def test_mismatched_folder_type_is_rejected(self):
        result = self.client.put('/api/folders/video/demo',json={'kind':'article','name':'News'})
        self.assertEqual(result.status_code,400)

    def test_more_than_thirty_jobs_cannot_hide_resumable_transcription(self):
        with db() as c:
            c.execute("UPDATE video SET subtitle='[]' WHERE id='demo'")
            job = c.execute("""INSERT INTO job(kind,video_id,payload,state,updated,cloud_id)
                VALUES('transcribe','demo','{}','failed','','existing')""").lastrowid
            c.executemany("""INSERT INTO job(kind,video_id,payload,state,updated)
                VALUES('download',?,'{}','queued','')""", [(str(i),) for i in range(35)])
        jobs = self.client.get('/api/jobs').json()
        self.assertEqual(len(jobs),36)
        self.assertEqual(jobs[-1]['recovery_action'],'resume')
        self.assertNotIn('cloud_id',jobs[-1])
        self.assertEqual(self.client.post(f'/api/jobs/{job}/retry').status_code,202)
        with db() as c:
            row = c.execute('SELECT state,cloud_id FROM job WHERE id=?',(job,)).fetchone()
            self.assertEqual(tuple(row),('queued','existing'))

    def test_old_terminal_and_superseded_cloud_jobs_leave_history(self):
        with db() as c:
            c.execute("UPDATE video SET subtitle='[]' WHERE id='demo'")
            c.executemany("""INSERT INTO job(kind,video_id,payload,state,updated,error_code,cloud_id)
                VALUES('transcribe',?,'{}','failed','',?,?)""", [
                    ('demo','network_error','old'),('demo','cloud_failed','terminal'),
                    ('other','cloud_failed','other')])
            c.executemany("""INSERT INTO job(kind,video_id,payload,state,updated)
                VALUES('download',?,'{}','succeeded','')""", [(str(i),) for i in range(30)])
        self.assertEqual(len(self.client.get('/api/jobs').json()),30)
