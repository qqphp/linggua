import atexit
import os
import json
import shutil
import sqlite3
import threading
from contextlib import closing

import httpx
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient

workspace = tempfile.TemporaryDirectory()
atexit.register(workspace.cleanup)
from linggua.app import create_app
from linggua.db import db, initialize, ROOT, storage_context
from linggua.media import download, parse_vtt, transcribe, youtube_id
app = create_app(workspace.name,start_worker=False)
MEDIA = Path(workspace.name)/'media'

class LearnTest(unittest.TestCase):
    def setUp(self):
        context=storage_context(workspace.name)
        context.__enter__()
        self.addCleanup(context.__exit__,None,None,None)
        initialize()

    def test_caption_download_reuses_existing_vtt_without_requests(self):
        import subprocess
        from linggua import media
        with tempfile.TemporaryDirectory() as folder, patch.object(media,'run',side_effect=AssertionError('No metadata request')):
            (Path(folder)/'captions.en-orig.vtt').write_text('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHello there.\n',encoding='utf-8')
            cues,reason=media.fetch_captions('local_cap01',{'language':'en-orig','source':'YouTube 自动字幕'},Path(folder))
            self.assertEqual(cues[0][2],'Hello there.')
            self.assertEqual(reason,'')

    def test_caption_failure_retains_actionable_reason(self):
        import subprocess
        from linggua import media
        with tempfile.TemporaryDirectory() as folder, patch.object(media,'run',side_effect=subprocess.CalledProcessError(1,[],stderr='HTTP Error 429: Too Many Requests')):
            cues,reason=media.fetch_captions('KYzvJOgu23U',{'language':'en','source':'作者字幕'},Path(folder))
            self.assertEqual(cues,[])
            self.assertIn('429',reason)

    def test_retry_captions_preserves_existing_content_and_updates_queue(self):
        cues=[[0,2000,'Hello there.','','作者字幕']]
        with TestClient(app) as client:
            with db() as c:
                c.execute("INSERT INTO video(id,title,duration,subtitle) VALUES('retry_sub01','Retry fixture',2,'[]')")
                job=c.execute("INSERT INTO job(kind,video_id,payload,state,updated) VALUES('download','retry_sub01','{}','succeeded','')").lastrowid
            with patch('linggua.media.preview',return_value={}), patch('linggua.media.fetch_captions',return_value=([],'YouTube 请求限流（HTTP 429）')):
                self.assertEqual(client.post('/api/video/retry_sub01/captions/retry',json={}).status_code,429)
                self.assertEqual(client.get('/api/video/retry_sub01').json()['subtitle'],[])
            with patch('linggua.media.preview',return_value={}), patch('linggua.media.fetch_captions',return_value=(cues,'')) as fetch:
                for _ in range(2):
                    self.assertEqual(client.post('/api/video/retry_sub01/captions/retry',json={}).json(),{'count':1})
                self.assertEqual(fetch.call_count,1)
                self.assertEqual(client.get('/api/video/retry_sub01').json()['subtitle'],cues)
            with db() as c:
                self.assertEqual(c.execute('SELECT detail FROM job WHERE id=?',(job,)).fetchone()[0],'视频已入库，字幕已补全')

    def test_grammar_manual_progress_is_independent_of_practice(self):
        with TestClient(app) as client:
            title='Grammar progress fixture'
            try:
                for _ in range(2):
                    result=client.put('/api/grammar/progress',json={'lesson':title,'completed':True})
                    self.assertEqual(result.json(),{'completed':1})
                initialize()
                self.assertEqual(client.get('/api/library').json()['grammar'].count(title),1)
                client.post('/api/activity',json={'kind':'grammar','label':title,'seconds':5})
                self.assertIn(title,client.get('/api/library').json()['grammar'])
                client.put('/api/grammar/progress',json={'lesson':title,'completed':False})
                self.assertNotIn(title,client.get('/api/library').json()['grammar'])
                client.post('/api/activity',json={'kind':'grammar','label':title,'seconds':5})
                self.assertNotIn(title,client.get('/api/library').json()['grammar'])
                self.assertEqual(client.put('/api/grammar/progress',json={'lesson':' ','completed':True}).status_code,422)
            finally:
                with db() as c:
                    c.execute('DELETE FROM grammar_progress WHERE lesson=?',(title,))
                    c.execute('DELETE FROM event WHERE label=?',(title,))

    def test_grammar_help_and_quiz_validate_model_output(self):
        questions=[{'question':'She ___ here for ten years.','options':[],'answer':'has lived','explanation':'has + 过去分词，表示延续至今。'}]
        with TestClient(app) as client, \
             patch('linggua.features.ai.text_model_settings',return_value=({'text_url':'https://mock.example/v1','model':'mock'},'mock-key')), \
             patch('linggua.integrations.text_model.explain') as explain:
            explain.return_value='核心结构：have / has + 过去分词。'
            result=client.post('/api/help',json={'kind':'grammar','text':'现在完成时'})
            self.assertEqual(result.json(),{'text':explain.return_value})
            explain.return_value=json.dumps(questions)
            result=client.post('/api/help',json={'kind':'grammar_quiz','text':'现在完成时','context':'题量 1，填空题'})
            self.assertEqual(result.json(),{'questions':questions})
            self.assertFalse(explain.call_args.kwargs['use_cache'])
            for invalid in ('not json',json.dumps(questions*11),json.dumps([{**questions[0],'options':['live'],'answer':'has lived'}])):
                explain.return_value=invalid
                self.assertEqual(client.post('/api/help',json={'kind':'grammar_quiz','text':'现在完成时'}).status_code,502)

    def test_completion_is_persistent_reversible_and_preserves_positions(self):
        with TestClient(app) as client:
            article_id=client.post('/api/article',json={'title':'Completion fixture','text':'First paragraph.\nSecond paragraph.'}).json()['id']
            video_id='complete001'
            with db() as c:
                c.execute("INSERT INTO video(id,title,duration) VALUES(?,?,?)",(video_id,'Completion fixture',16))
            try:
                before=client.get('/api/stats').json()['total']['seconds']
                for kind,item,position in [('article',article_id,1),('video',video_id,3.5)]:
                    client.post('/api/activity',json={'kind':kind,'label':'Completion fixture','item':str(item),'position':position})
                    response=client.put(f'/api/completion/{kind}/{item}',json={'completed':True})
                    self.assertEqual(response.json(),{'completed':1})
                    self.assertEqual(client.put(f'/api/completion/{kind}/{item}',json={'completed':True}).status_code,200)
                    initialize()
                    saved=client.get(f'/api/{kind}/{item}').json()
                    self.assertEqual(saved['position'],position)
                    self.assertEqual(saved['completed'],1)
                    listed=next(x for x in client.get('/api/library').json()[kind+'s'] if x['id']==item)
                    self.assertEqual(listed['completed'],1)
                    if kind=='article':
                        self.assertEqual(listed['paragraphs'],2)
                    self.assertEqual(client.put(f'/api/completion/{kind}/{item}',json={'completed':False}).json(),{'completed':0})
                    self.assertEqual(client.get(f'/api/{kind}/{item}').json()['position'],position)
                self.assertEqual(client.get('/api/stats').json()['total']['seconds'],before)
                self.assertEqual(client.put('/api/completion/article/999999',json={'completed':True}).status_code,404)
                self.assertEqual(client.put('/api/completion/word/1',json={'completed':True}).status_code,422)
                self.assertEqual(client.put('/api/completion/video/demo',json={}).status_code,422)
            finally:
                with db() as c:
                    c.execute('DELETE FROM video WHERE id=?',(video_id,))
                    c.execute('DELETE FROM article WHERE id=?',(article_id,))

    def test_video_poster_cache_and_failure_leave_media_intact(self):
        with TestClient(app) as client:
            video_id='poster00001'
            source=MEDIA/(video_id+'.mp4')
            target=MEDIA/(video_id+'.poster.jpg')
            shutil.copyfile(ROOT/'assets'/'demo.mp4',source)
            original=source.read_bytes()
            with db() as c:
                c.execute("INSERT INTO video(id,title,duration) VALUES(?,?,?)",(video_id,'Poster fixture',16))
            try:
                self.assertEqual(client.get('/api/video/demo/poster').headers['content-type'],'image/webp')
                def render(args,timeout):
                    Path(args[-1]).write_bytes(b'\xff\xd8mock-jpeg\xff\xd9')
                with patch('linggua.media.run',side_effect=render) as ffmpeg:
                    first=client.get(f'/api/video/{video_id}/poster')
                    self.assertEqual(first.status_code,200)
                    self.assertEqual(first.headers['content-type'],'image/jpeg')
                    self.assertEqual(client.get(f'/api/video/{video_id}/poster').content,first.content)
                    ffmpeg.assert_called_once()
                target.unlink()
                with patch('linggua.media.run',side_effect=OSError('ffmpeg missing')):
                    self.assertEqual(client.get(f'/api/video/{video_id}/poster').status_code,503)
                self.assertEqual(source.read_bytes(),original)
                self.assertFalse(target.exists())
                self.assertEqual(client.get('/api/video/not-found/poster').status_code,404)
            finally:
                with db() as c:
                    c.execute('DELETE FROM video WHERE id=?',(video_id,))
                source.unlink(missing_ok=True)
                target.unlink(missing_ok=True)

    @unittest.skipUnless(shutil.which('ffmpeg'),'FFmpeg is required for real poster generation')
    def test_video_poster_real_ffmpeg(self):
        from linggua.media import make_poster
        target=make_poster('real-poster-fixture',ROOT/'assets'/'demo.mp4',16)
        try:
            self.assertTrue(target.read_bytes().startswith(b'\xff\xd8'))
            self.assertGreater(target.stat().st_size,100)
        finally:
            target.unlink(missing_ok=True)

    def test_stats_hours_and_legacy_time(self):
        with TestClient(app) as client:
            with patch('linggua.features.learning.current_day',return_value='2020-01-23'), \
                 patch('linggua.features.learning.NOW',return_value='2020-01-23T09:30:00+08:00'):
                self.assertEqual(client.post('/api/activity',json={'kind':'sound','label':'hourly-test','seconds':7}).status_code,200)
                self.assertEqual(client.post('/api/activity',json={'kind':'word','label':'hourly-test','seconds':10}).status_code,200)
            with db() as c:
                c.execute("INSERT INTO event(date,kind,label,seconds) VALUES('2020-01-23','article','hourly-test',5)")
            try:
                stats=client.get('/api/stats?day=2020-01-23').json()
                self.assertEqual(stats['hours'],[{'hour':9,'kind':'sound','seconds':7},{'hour':9,'kind':'word','seconds':10}])
                self.assertEqual(stats['untimed_seconds'],5)
                self.assertEqual(stats['days'],[{'date':'2020-01-23','seconds':22}])
                self.assertEqual(stats['reviews'],0)
            finally:
                with db() as c:
                    c.execute("DELETE FROM event WHERE label='hourly-test'")

    def test_legacy_word_schema_preserves_data_on_upgrade(self):
        with tempfile.TemporaryDirectory() as directory:
            data=Path(directory)
            with closing(sqlite3.connect(data/'linggua.sqlite3')) as c:
                c.executescript("""
                    CREATE TABLE setting(key TEXT PRIMARY KEY,value BLOB NOT NULL);
                    INSERT INTO setting VALUES('seeded','1');
                    CREATE TABLE word(id INTEGER PRIMARY KEY,deck TEXT NOT NULL,term TEXT NOT NULL,
                      normalized TEXT NOT NULL,meaning TEXT NOT NULL,step INTEGER NOT NULL DEFAULT 0,due TEXT NOT NULL,
                      UNIQUE(deck,normalized));
                    INSERT INTO word VALUES(9,'Old deck','example','example','例子',3,'2027-01-01');
                """)
            with storage_context(data):
                initialize()
                initialize()
                with db() as c:
                    word=dict(c.execute('SELECT * FROM word WHERE id=9').fetchone())
                    self.assertEqual(word,{'id':9,'deck':'Old deck','term':'example','normalized':'example',
                                           'meaning':'例子','step':3,'due':'2027-01-01','phonetic':'','collocations':'[]','personal_example':'','memory_hint':''})

    def test_model_test_uses_draft_without_saving_or_reusing_key_on_new_host(self):
        from linggua.db import settings
        with tempfile.TemporaryDirectory() as directory, storage_context(directory), TestClient(create_app(directory,start_worker=False)) as client:
            saved={'text_url':'https://saved.example/v1','model':'saved-model'}
            with db() as c:
                c.execute("INSERT OR REPLACE INTO setting VALUES('preferences',?)",(json.dumps(saved),))
                c.execute("INSERT INTO setting VALUES('text_key',?)",(b'encrypted',))
            before=settings()
            draft={'text_url':'https://draft.example/v1','model':'draft-model','text_key':'mock-draft-key','text':'Hello.'}
            with patch('linggua.db.decrypt_secret',return_value='mock-saved-key') as key, \
                 patch('linggua.integrations.text_model.explain',return_value='你好。') as explain:
                result=client.post('/api/settings/test-model',json=draft)
                self.assertEqual(result.json(),{'text':'你好。'})
                explain.assert_called_once_with('paragraph','Hello.','','英译中',
                    {'text_url':draft['text_url'],'model':'draft-model'},'mock-draft-key',use_cache=False)
                key.assert_not_called()
                explain.reset_mock()
                self.assertEqual(client.post('/api/settings/test-model',json={**draft,'text_key':None}).status_code,400)
                key.assert_not_called()
                explain.assert_not_called()
                result=client.post('/api/settings/test-model',json={**draft,'text_url':saved['text_url'],'text_key':None})
                self.assertEqual(result.status_code,200)
                key.assert_called_once_with(b'encrypted')
                self.assertEqual(explain.call_args.args[-1],'mock-saved-key')
                self.assertEqual(client.post('/api/settings/test-model',json={**draft,'text_key':''}).status_code,400)
            self.assertEqual(settings(),before)
            for url in ('http://external.example/v1','https://example.org/v1?key=mock','javascript:alert(1)'):
                self.assertEqual(client.post('/api/settings/test-model',json={**draft,'text_url':url}).status_code,400)
            with patch('linggua.integrations.text_model.explain',side_effect=httpx.ConnectError('mock-draft-key')):
                result=client.post('/api/settings/test-model',json=draft)
                self.assertEqual(result.status_code,502)
                self.assertNotIn('mock-draft-key',result.text)

    def test_model_test_bypasses_cached_success(self):
        from linggua.sources import explain
        with patch('linggua.integrations.text_model.cached') as cached, patch('linggua.integrations.text_model.cache') as cache, \
             patch('linggua.integrations.text_model.httpx.post') as post:
            post.return_value=httpx.Response(200,json={'choices':[{'message':{'content':'你好。'}}]},
                                            request=httpx.Request('POST','https://mock.example/v1/chat/completions'))
            self.assertEqual(explain('paragraph','Hello.','','英译中',{'text_url':'https://mock.example/v1','model':'mock'},'mock-key',use_cache=False),'你好。')
            post.return_value=httpx.Response(401,request=httpx.Request('POST','https://mock.example/v1/chat/completions'))
            with self.assertRaises(httpx.HTTPStatusError):
                explain('paragraph','Hello.','','英译中',{'text_url':'https://mock.example/v1','model':'mock'},'wrong-key',use_cache=False)
            self.assertEqual(post.call_count,2)
            cached.assert_not_called()
            cache.assert_not_called()

    def test_generated_vocabulary_validates_and_preserves_review_progress(self):
        payload={'meaning':'n. 好奇心','phonetic':'/ˌkjʊəriˈɒsəti/','sentence':'Curiosity helps us learn.',
                 'collocations':['natural curiosity 自然的好奇心','out of curiosity 出于好奇'],'personal_example':'I read out of curiosity.','memory_hint':'想象打开一本新书时的好奇。'}
        with TestClient(app) as client, \
             patch('linggua.features.ai.text_model_settings',return_value=({'text_url':'https://mock.example/v1','model':'mock'},'mock-key')), \
             patch('linggua.integrations.text_model.explain') as explain:
            explain.return_value='```json\n'+json.dumps(payload)+'\n```'
            result=client.post('/api/help',json={'kind':'vocabulary','text':'curiosity'})
            self.assertEqual(result.json(),payload)
            self.assertFalse(explain.call_args.kwargs['use_cache'])
            card={'term':'curiosity','deck':'generated-vocabulary',**result.json()}
            first=client.put('/api/word',json=card).json()['id']
            due=client.post(f'/api/word/{first}/review',json={'answer':'curiosity'}).json()['due']
            duplicate=client.put('/api/word',json={**card,'phonetic':'','sentence':'More curiosity.'}).json()['id']
            self.assertEqual(duplicate,first)
            word=next(w for w in client.get('/api/library').json()['words'] if w['id']==first)
            self.assertEqual(word['phonetic'],payload['phonetic'])
            self.assertEqual(word['due'],due)
            self.assertEqual(len(word['examples']),2)
            for invalid in ('not json',json.dumps({'meaning':'only meaning'}),json.dumps({**payload,'meaning':'x'*161})):
                explain.return_value=invalid
                self.assertEqual(client.post('/api/help',json={'kind':'vocabulary','text':'curiosity'}).status_code,502)

    def test_stats_selected_day_and_week_boundaries(self):
        with TestClient(app) as client:
            with db() as c:
                c.executemany("INSERT INTO event(date,kind,label,seconds) VALUES(?,?,?,?)",[
                    ('2020-02-13','video','stats-window-test',20),
                    ('2020-02-14','video','stats-window-test',10),
                    ('2020-02-20','article','stats-window-test',15),
                    ('2020-02-20','word','stats-window-test',0),
                    ('2020-02-21','video','stats-window-test',20),
                ])
            try:
                result=client.get('/api/stats?day=2020-02-20').json()
                self.assertEqual(result['day'],'2020-02-20')
                self.assertEqual(result['days'],[{'date':'2020-02-14','seconds':10},{'date':'2020-02-20','seconds':15}])
                self.assertEqual(result['reviews'],1)
                self.assertEqual({x['kind']:x['seconds'] for x in result['types']},{'article':15,'word':0})
                self.assertEqual({x['kind'] for x in result['recent']},{'article','word'})
                empty=client.get('/api/stats?day=2020-01-01').json()
                self.assertEqual(empty['days'],[])
                self.assertEqual(empty['recent'],[])
                self.assertEqual(empty['reviews'],0)
                self.assertEqual(client.get('/api/stats?day=2999-01-01').status_code,400)
                self.assertEqual(client.get('/api/stats?day=invalid').status_code,422)
                self.assertEqual(client.get('/api/stats').status_code,200)
            finally:
                with db() as c:
                    c.execute("DELETE FROM event WHERE label='stats-window-test'")

    def test_word_merge_and_schedule(self):
        with TestClient(app) as client:
            word = {"term":"Example","meaning":"例子","deck":"测试","sentence":"An example.","source":"文章"}
            first = client.put("/api/word",json=word).json()["id"]
            added = client.put("/api/word",json={**word,"term":" example ","sentence":"Another example."}).json()["id"]
            self.assertEqual(first,added)
            result = client.post(f"/api/word/{first}/review",json={"answer":"EXAMPLE"}).json()
            self.assertTrue(result["correct"])
            self.assertEqual(client.post(f"/api/word/{first}/review",json={"answer":"example"}).status_code,409)
        with TestClient(app) as client:
            word = next(item for item in client.get("/api/library").json()["words"] if item["id"]==first)
            self.assertEqual(word["due"],result["due"])
            self.assertEqual(len(word["examples"]),2)

    def test_article_progress(self):
        with TestClient(app) as client:
            article = {"title":"A test article","url":"https://example.org/some-article","text":"Hello world.\nIt is a test."}
            item = client.post("/api/article",json=article).json()["id"]
            self.assertEqual(client.post("/api/article",json=article).json()["id"],item)
            result = client.put(f"/api/chinese/article/{item}",json={"index":1,"english":"It is a test.","chinese":"这是测试。"})
            self.assertEqual(result.status_code,200)
            client.post("/api/activity",json={"kind":"article","label":article["title"],"item":str(item),"seconds":5,"position":1})
            saved = client.get(f"/api/article/{item}").json()
            self.assertEqual(saved["position"],1)
            self.assertEqual(saved["body"][1][1],"这是测试。")

    def test_validation_and_range(self):
        with TestClient(app) as client:
            self.assertEqual(client.get("/api/video/demo/media",headers={"Range":"bytes=0-100"}).status_code,206)
            self.assertEqual(client.post("/api/download",json={"url":"https://example.org"}).status_code,400)
            self.assertEqual(client.post("/api/transcribe/demo",json={}).status_code,400)
            self.assertEqual(client.put("/api/settings",json={},headers={"Origin":"https://example.org"}).status_code,403)
            self.assertEqual(client.post("/api/help",json={"kind":"paragraph","text":"Hello"}).status_code,400)

    @unittest.skipUnless(os.name=="nt","Windows DPAPI")
    def test_settings_protect_secrets(self):
        with TestClient(app) as client:
            reply = client.put("/api/settings",json={"text_key":"mock-credential","asr_key":"mock-asr"})
            self.assertEqual(reply.status_code,200)
            self.assertNotIn("mock-credential",reply.text)
            self.assertNotIn("mock-asr",reply.text)
            with db() as c:
                saved = c.execute("SELECT value FROM setting WHERE key='text_key'").fetchone()[0]
                self.assertNotIn(b"mock-credential",saved)
            self.assertTrue(client.put("/api/settings",json={}).json()["text_ready"])
            self.assertFalse(client.put("/api/settings",json={"text_key":""}).json()["text_ready"])

    def test_import_parsers(self):
        self.assertEqual(youtube_id("https://youtu.be/abcdefghijk?t=20"),"abcdefghijk")
        with self.assertRaises(ValueError):
            youtube_id("https://youtu.be.example.org/abcdefghijk")
        text = "WEBVTT\n\n00:00:01.500 --> 00:00:02.000 align:start\n<c>Hello</c>\n\n00:00:02.000 --> 00:00:03.000\nHello\n"
        self.assertEqual(parse_vtt(text,"作者字幕"),[[1500,3000,"Hello","","作者字幕"]])



    def test_cloud_contract_and_resume(self):
        initialize()
        video_id = 'cloudfixture'
        shutil.copyfile(ROOT/'assets'/'demo.mp4',MEDIA/(video_id+'.mp4'))
        payload = json.dumps({'region':'cn-beijing','workspace':'ws-test'})
        with db() as c:
            c.execute("INSERT INTO video(id,title,duration) VALUES(?,?,?)",(video_id,'Mock video',16))
            job_id=c.execute("INSERT INTO job(kind,video_id,payload,state,updated) VALUES('transcribe',?,?,'running','')",
                             (video_id,payload)).lastrowid
        requests = []

        def handler(request):
            requests.append((request.method,request.url.path))
            if request.url.path.endswith('/uploads'):
                self.assertEqual(request.headers['Authorization'],'Bearer test-key')
                self.assertEqual(request.url.params['model'],'fun-asr')
                return httpx.Response(200,json={'data':{'upload_host':'https://mock.oss-cn-beijing.aliyuncs.com',
                    'upload_dir':'dashscope-instant/test','oss_access_key_id':'fake','signature':'fake','policy':'fake',
                    'x_oss_object_acl':'private','x_oss_forbid_overwrite':'true'}})
            if request.url.host=='mock.oss-cn-beijing.aliyuncs.com':
                self.assertNotIn('Authorization',request.headers)
                return httpx.Response(200)
            if request.url.path.endswith('/asr/transcription'):
                self.assertEqual(request.headers['X-DashScope-OssResourceResolve'],'enable')
                with db() as c:
                    self.assertEqual(c.execute('SELECT error_code FROM job WHERE id=?',(job_id,)).fetchone()[0],'submitting')
                payload = json.loads(request.content)
                self.assertEqual(payload['model'],'fun-asr')
                self.assertTrue(payload['input']['file_urls'][0].startswith('oss://dashscope-instant/test/'))
                return httpx.Response(200,json={'output':{'task_id':'test-cloud-task'}})
            if request.url.path.endswith('/tasks/test-cloud-task'):
                return httpx.Response(200,json={'output':{'task_status':'SUCCEEDED','results':[
                    {'subtask_status':'SUCCEEDED','transcription_url':'https://result.oss-cn-beijing.aliyuncs.com/cues'}]}})
            self.assertNotIn('Authorization',request.headers)
            return httpx.Response(200,json={'transcripts':[{'sentences':[{'begin_time':150,'end_time':1300,'text':'Hello there.'}]}]})

        with db() as c:
            log_start=c.execute('SELECT COALESCE(MAX(id),0) FROM request_log').fetchone()[0]
        transport=httpx.MockTransport(handler)
        http_client=httpx.Client
        with patch('linggua.media.httpx.Client',new=lambda **kwargs:http_client(transport=transport,**kwargs)), \
             patch('linggua.media.settings',return_value={'region':'cn-beijing','workspace':'ws-test'}), \
             patch('linggua.media.secret',return_value='test-key'):
            with db() as c:
                job=dict(c.execute('SELECT * FROM job WHERE id=?',(job_id,)).fetchone())
            transcribe(job,threading.Event())
            with db() as c:
                job=dict(c.execute('SELECT * FROM job WHERE id=?',(job_id,)).fetchone())
                subtitles=json.loads(c.execute('SELECT subtitle FROM video WHERE id=?',(video_id,)).fetchone()[0])
            self.assertEqual(subtitles[0][:3],[150,1300,'Hello there.'])
            with db() as c:
                logged=[dict(row) for row in c.execute('SELECT category,url,parameters FROM request_log WHERE id>?',(log_start,))]
            self.assertEqual(logged,[],'ASR upload, submission, polling and result download are not in the requested log scope')
            self.assertEqual(job['cloud_id'],'test-cloud-task')
            self.assertEqual(job['state'],'succeeded')
            requests.clear()
            transcribe(job,threading.Event())
            self.assertEqual(requests,[('GET','/api/v1/tasks/test-cloud-task'),('GET','/cues')])


    def test_download_ingests_compatible_media_before_success(self):
        import subprocess
        from linggua.db import save_settings
        from tests.test_youtube_cookies import COOKIES
        save_settings({}, {'youtube_cookies': COOKIES}, preference_key='youtube_cookie_metadata')
        self.addCleanup(save_settings, {}, {'youtube_cookies': ''}, preference_key='youtube_cookie_metadata')
        cookie_paths = []
        initialize()
        video_id='fixture_dlp'
        with db() as c:
            job_id=c.execute("INSERT INTO job(kind,video_id,payload,state,updated) VALUES('download',?,?,'running','')",
                             (video_id,json.dumps({'collection':'入门练习'}))).lastrowid
            job=dict(c.execute("SELECT * FROM job WHERE id=?",(job_id,)).fetchone())

        class FakeProcess:
            def __init__(self, args, **kwargs):
                cookie_path = Path(args[args.index('--cookies')+1])
                self_cookie = cookie_path.read_text(encoding='utf-8')
                if 'fake-youtube-session' not in self_cookie:
                    raise AssertionError('Download did not receive cookies')
                cookie_paths.append(cookie_path)
                target=Path(args[args.index('-o')+1]).parent/'video.mp4'
                shutil.copyfile(ROOT/'assets'/'demo.mp4',target)
                self.stdout=iter(['LG:12.3%','LG:100.0%',f'LGFILE:{target}'])

            def __enter__(self):
                return self

            def __exit__(self,*args):
                pass

            def wait(self):
                return 0

        from linggua.db import cache
        cache('youtube:captions:'+video_id, {'language':'en','source':'作者字幕','tracks':{
            'subtitles:en':{'url':'https://www.youtube.com/api/timedtext?v='+video_id+'&lang=en','headers':{}}
        }})
        caption_response=httpx.Response(200,text='WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nRecovered caption.\n',
                                        request=httpx.Request('GET','https://www.youtube.com/api/timedtext'))
        with patch('linggua.media.preview',return_value={'title':'Download fixture','language':'en','source':'作者字幕'}), \
             patch('linggua.media.subprocess.Popen',side_effect=FakeProcess) as adapter, \
             patch('linggua.media.httpx.get',return_value=caption_response) as caption_get, \
             patch('linggua.media.run',side_effect=AssertionError('No second subtitle extraction')), \
             patch('linggua.media.probe',return_value=(16,{'video':'h264','audio':'aac'})):
            download(job)
            self.assertIn('after_move:LGFILE:%(filepath)s',adapter.call_args.args[0])
            self.assertIn('fake-youtube-session', [cookie.value for cookie in caption_get.call_args.kwargs['cookies']])
        self.assertTrue(cookie_paths)
        self.assertFalse(cookie_paths[0].exists())
        self.assertTrue((MEDIA/(video_id+'.mp4')).is_file())
        with db() as c:
            self.assertEqual(c.execute('SELECT state FROM job WHERE id=?',(job_id,)).fetchone()[0],'succeeded')
            self.assertEqual(c.execute('SELECT title FROM video WHERE id=?',(video_id,)).fetchone()[0],'Download fixture')
            self.assertEqual(json.loads(c.execute('SELECT subtitle FROM video WHERE id=?',(video_id,)).fetchone()[0])[0][2],'Recovered caption.')


    def test_draft_folder_removal_migrates_content_and_merges_words(self):
        with TestClient(app) as client:
            for name in ('design-old','design-new'):
                result=client.put('/api/folders',json={'kind':'word','name':name,'sort':7,'description':'Draft folder'})
                self.assertEqual(result.status_code,200)
                client.put('/api/word',json={'term':'design-merge','deck':name,'meaning':name,'sentence':name,'phonetic':'/test/' if name=='design-old' else ''})
            result=client.request('DELETE','/api/folders/word?name=design-old',json={'move_to':'design-new'})
            self.assertEqual(result.status_code,200)
            cards=[item for item in client.get('/api/library').json()['words'] if item['term']=='design-merge']
            self.assertEqual(len(cards),1)
            self.assertEqual(cards[0]['phonetic'],'/test/')
            self.assertEqual({row['sentence'] for row in cards[0]['examples']},{'design-old','design-new'})
            article=client.post('/api/article',json={'title':'Migration','category':'design-article','text':'An example.'}).json()
            client.put(f'/api/favorite/article/{article["id"]}?enabled=true',json={})
            result=client.request('DELETE','/api/folders/article?name=design-article',json={})
            self.assertEqual(result.status_code,200)
            self.assertEqual(client.get(f'/api/article/{article["id"]}').json()['category'],'未分类')
            self.assertIn({'kind':'article','item':str(article['id'])},client.get('/api/library').json()['favorites'])

    def test_draft_quiz_and_caption_formats(self):
        from linggua.sources import parse_quiz
        valid=[{'question':'Why?','options':['Yes','No'],'answer':'Yes','explanation':'It says so.'}]
        self.assertEqual(parse_quiz(json.dumps(valid)),valid)
        numbered=[{**valid[0],'question':'1. Why?'}]
        self.assertEqual(parse_quiz(json.dumps(numbered)),valid)
        decimal=[{**valid[0],'question':'1.5 seconds means what?'}]
        self.assertEqual(parse_quiz(json.dumps(decimal)),decimal)
        with self.assertRaises(ValueError):
            parse_quiz(json.dumps([{**valid[0],'answer':'Maybe'}]))
        with TestClient(app) as client:
            self.assertIn('00:00:00,000 --> 00:00:03,800', client.get('/api/video/demo/captions?format=srt').text)
            self.assertTrue(client.get('/api/video/demo/captions?format=vtt').text.startswith('WEBVTT'))


    def test_draft_playlist_queues_selected_entries_without_duplicates(self):
        from linggua import media
        playlist="https://www.youtube.com/playlist?list=PLmock"
        entries=["design_q001","design_q002"]
        with patch("linggua.app.tasks.worker",return_value=None):
            with TestClient(app) as client:
                with patch.object(media,"preview_playlist",return_value={"title":"Playlist","entries":[],"limited":False}) as parser:
                    self.assertEqual(client.post("/api/preview",json={"url":playlist}).json()["title"],"Playlist")
                    parser.assert_called_once_with("PLmock")
                body={"url":playlist,"permission":True,"entries":entries+[entries[0]],"height":1080,"codec":"vp9"}
                added=client.post("/api/download",json=body)
                self.assertEqual(added.status_code,202)
                self.assertEqual(added.json()["count"],2)
                self.assertEqual(client.post("/api/download",json=body).status_code,409)
                self.assertEqual({job["video_id"] for job in client.get("/api/jobs").json() if job["state"]=="queued"},set(entries))
        with db() as c:
            c.executemany("DELETE FROM job WHERE video_id=?",[(item,) for item in entries])

    def test_bailian_speech_preserves_provider_failures(self):
        from linggua.integrations.speech import synthesize

        client=httpx.Client
        for status,code in [(403,"AllocationQuota.FreeTierOnly"),(401,"InvalidApiKey")]:
            with self.subTest(status=status):
                transport=httpx.MockTransport(lambda request:httpx.Response(status,json={"code":code}))
                with patch("linggua.integrations.speech.httpx.Client",new=lambda **kwargs:client(transport=transport,**kwargs)):
                    with self.assertRaises(httpx.HTTPStatusError) as caught:
                        synthesize("Hello.",{"workspace":"ws-test"},"test-key")
                self.assertEqual(caught.exception.response.json()["code"],code)

    def test_speech_endpoint_explains_free_tier_exhaustion(self):
        from linggua.features import ai

        transport=httpx.MockTransport(lambda request:httpx.Response(403,json={"code":"AllocationQuota.FreeTierOnly"}))
        client=httpx.Client
        with TestClient(app) as api, \
                patch.object(ai,"settings_public",return_value={"tts_ready":True,"workspace":"ws-test"}), \
                patch.object(ai,"secret",return_value="test-key"), \
                patch("linggua.integrations.speech.httpx.Client",new=lambda **kwargs:client(transport=transport,**kwargs)):
            response=api.post("/api/speech",json={"text":"Hello."})
        self.assertEqual(response.status_code,502)
        self.assertIn("AllocationQuota.FreeTierOnly",response.json()["detail"])
        self.assertIn("免费额度",response.json()["detail"])
        self.assertNotIn("未返回可播放的音频",response.json()["detail"])

    def test_bailian_speech_splits_text_and_joins_wav_without_forwarding_key(self):
        import io
        import wave
        from linggua.sources import synthesize

        sample=io.BytesIO()
        with wave.open(sample,"wb") as writer:
            writer.setparams((1,2,24000,0,"NONE","not compressed"))
            writer.writeframes(b"\x00\x00"*24)
        chunks=[]

        def handler(request):
            if request.method=="POST":
                self.assertEqual(request.url.host,"ws-test.ap-southeast-1.maas.aliyuncs.com")
                self.assertEqual(request.url.path,"/api/v1/services/audio/tts/SpeechSynthesizer")
                self.assertEqual(request.headers["Authorization"],"Bearer test-key")
                payload=json.loads(request.content)
                self.assertEqual(payload["model"],"qwen-audio-3.1-tts-flash")
                self.assertEqual(payload["input"]["voice"],"Emily_v3.1")
                self.assertEqual(payload["input"]["language_hints"],["en"])
                self.assertEqual(payload["input"]["format"],"wav")
                self.assertEqual(payload["input"]["sample_rate"],24000)
                chunks.append(payload["input"]["text"])
                return httpx.Response(200,json={"output":{"audio":{"url":"http://mock.oss.aliyuncs.com/speech.wav"}}})
            self.assertEqual(request.url.scheme,"https")
            self.assertNotIn("Authorization",request.headers)
            return httpx.Response(200,content=sample.getvalue())

        client=httpx.Client
        with patch("linggua.integrations.text_model.httpx.Client",new=lambda **kwargs:client(transport=httpx.MockTransport(handler),**kwargs)):
            result=synthesize("Hello "*120,{"workspace":"ws-test","region":"ap-southeast-1","tts_voice":"Emily_v3.1"},"test-key")
        self.assertEqual(len(chunks),2)
        self.assertTrue(all(len(chunk)<=600 for chunk in chunks))
        self.assertEqual(" ".join(chunks),("Hello "*120).strip())
        with wave.open(io.BytesIO(result),"rb") as joined:
            self.assertEqual(joined.getnframes(),48)
