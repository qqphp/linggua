import tempfile
import unittest

from fastapi.testclient import TestClient
from linggua.app import create_app
from linggua.db import db, storage_context


class WordLearningTests(unittest.TestCase):
    def test_learning_fields_sources_duplicate_and_folder_merge_preserve_review(self):
        with tempfile.TemporaryDirectory() as directory, TestClient(create_app(directory,start_worker=False)) as client:
            card={'term':'quiet','meaning':'安静的','deck':'新词','sentence':'Please keep quiet.', 'source':'视频标题',
                  'source_path':'video/demo/4.2','collocations':['keep quiet 保持安静','a quiet place 安静的地方'],
                  'personal_example':'I need a quiet place to read.','memory_hint':'想象图书馆里轻声说话。'}
            word_id=client.put('/api/word',json=card).json()['id']
            due=client.post(f'/api/word/{word_id}/review',json={'answer':'quiet'}).json()['due']
            duplicate=client.put('/api/word',json={'term':'quiet','meaning':'安静的','deck':'新词','sentence':'A quiet room.','source':'文章','source_path':'article/1/2'})
            self.assertEqual(duplicate.json()['id'],word_id)
            legacy_id=client.put('/api/word',json={'term':'cup','meaning':'杯子','sentence':'I would like a cup of coffee.','source':'在咖啡店点一杯咖啡'}).json()['id']
            legacy=next(w for w in client.get('/api/library').json()['words'] if w['id']==legacy_id)
            self.assertEqual(legacy['examples'][0]['source_path'],'video/demo/4.0')
            def word():
                return next(w for w in client.get('/api/library').json()['words'] if w['id']==word_id)
            self.assertEqual(word()['collocations'],card['collocations'])
            self.assertEqual(word()['memory_hint'],card['memory_hint'])
            self.assertEqual(word()['due'],due)
            client.put('/api/word',json={**card,'personal_example':'AI replacement must not overwrite my sentence.'})
            self.assertEqual(word()['personal_example'],card['personal_example'])
            self.assertEqual({e['source_path'] for e in word()['examples']},{'video/demo/4.2','article/1/2'})
            for invalid in ['javascript:alert(1)','https://evil.example','video/demo/NaN']:
                self.assertEqual(client.put('/api/word',json={**card,'source_path':invalid}).status_code,422)
            client.put('/api/word',json={'term':'quiet','meaning':'安静','deck':'旧词','personal_example':'I like quiet mornings.'})
            result=client.request('DELETE','/api/folders/word?name=旧词',json={'move_to':'新词'})
            self.assertEqual(result.status_code,200)
            self.assertEqual(word()['personal_example'],card['personal_example'])
            self.assertEqual(len(word()['examples']),2)
            client.patch(f'/api/word/{word_id}/learning',json={'collocations':[],'personal_example':'','memory_hint':''})
            self.assertEqual(word()['collocations'],[])
            with storage_context(directory),db() as c:
                self.assertEqual(c.execute('SELECT step FROM word WHERE id=?',(word_id,)).fetchone()[0],0)
