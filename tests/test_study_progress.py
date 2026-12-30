import tempfile
from datetime import date, timedelta
import unittest
from fastapi.testclient import TestClient
from linggua.app import create_app


class StudyProgressTest(unittest.TestCase):
    def test_first_letter_hint_keeps_word_in_early_review(self):
        with tempfile.TemporaryDirectory() as folder, TestClient(create_app(folder, start_worker=False)) as client:
            word = client.put('/api/word', json={'term': 'quiet', 'meaning': '安静的'}).json()['id']
            reply = client.post(f'/api/word/{word}/review', json={'answer': 'quiet', 'hint': True}).json()
            self.assertTrue(reply['correct'])
            self.assertEqual(reply['due'], (date.today()+timedelta(days=1)).isoformat())
            card = next(w for w in client.get('/api/library').json()['words'] if w['id'] == word)
            self.assertEqual(card['step'], 0)

    def test_progress_survives_restart_and_rejects_stale_or_damaged_data(self):
        with tempfile.TemporaryDirectory() as directory:
            url = '/api/study-progress'
            data = {'path': {'results': {}, 'assisted': {'practice:intro-0': True}, 'difficulties': {
                        'video/example/1250': {'label':'test','link':'#video/example/1.25','reason':'test','detail':'',
                                               'date':'2026-12-20','due':'2026-12-21','count':1}}, 'days': {'2026-12-25': 5}},
                    'daily': {}, 'writing': {'0': 'Hello!'}}
            with TestClient(create_app(directory, start_worker=False)) as client:
                self.assertEqual(client.get(url).json()['revision'], 0)
                first = client.put(url, json={'revision': 0, 'data': data}).json()
                self.assertEqual(first['revision'], 1)
                self.assertEqual(client.put(url, json={'revision': 0, 'data': data}).json()['revision'], 1)
                stale = {**data, 'writing': {}}
                self.assertEqual(client.put(url, json={'revision': 0, 'data': stale}).status_code, 409)
                for bad in [{}, {**data, 'path': {**data['path'], 'days': {'2026-02-30': 1}}}, {**data, 'daily': {'bad': {}}}, {**data, 'path': {**data['path'], 'course': {'a': {}}}}]:
                    self.assertEqual(client.put(url, json={'revision': 1, 'data': bad}).status_code, 422)
            with TestClient(create_app(directory, start_worker=False)) as reopened:
                self.assertEqual(reopened.get(url).json()['data'], data)
