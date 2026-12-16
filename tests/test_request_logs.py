import io
import json
import tempfile
import unittest
import wave
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from linggua.app import create_app
from linggua.db import db, initialize, storage_context
from linggua import media
from linggua.request_log import HIDDEN, record, request
from linggua.integrations import speech, text_model


class RequestLogTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.context = storage_context(self.directory.name)
        self.context.__enter__()
        initialize()
        self.client = TestClient(create_app(self.directory.name, start_worker=False))
        self.client.__enter__()

    def tearDown(self):
        self.client.__exit__(None, None, None)
        self.context.__exit__(None, None, None)
        self.directory.cleanup()

    def logs(self):
        return self.client.get('/api/settings/request-logs').json()

    def test_http_attempts_are_logged_before_transport_and_secrets_are_redacted(self):
        parameters = {'model': 'test', 'api_key': 'body-secret',
                      'input': {'text': 'Translate hello', 'password': 'private-password'},
                      'urls': ['https://files.example/audio?X-Amz-Signature=signed-secret&part=2'],
                      'nested': [{'access_token': 'nested-secret'}], 'note': 'header-secret'}
        with patch('linggua.request_log.httpx.post', side_effect=httpx.ConnectError('offline')) as post:
            with self.assertRaises(httpx.ConnectError):
                request('文本大模型', 'POST', 'https://user:password@model.example/v1?api-key=query-secret&model=test',
                        json=parameters, headers={'Authorization': 'Bearer header-secret'})
            self.assertEqual(post.call_args.kwargs['json'], parameters, 'logging must not change the outgoing request')
        items = self.logs()['items']
        self.assertEqual(len(items), 1)
        self.assertEqual(items[0]['method'], 'POST')
        self.assertEqual(items[0]['parameters']['json']['input']['text'], 'Translate hello')
        self.assertEqual(items[0]['parameters']['json']['api_key'], HIDDEN)
        with db() as c:
            persisted = str(tuple(c.execute('SELECT * FROM request_log').fetchone()))
        for value in ['body-secret', 'private-password', 'signed-secret', 'nested-secret', 'header-secret', 'query-secret', 'user:password']:
            self.assertNotIn(value, persisted)
        self.assertNotIn('response', items[0])
        self.assertIn('created', items[0])

    def test_model_calls_and_audio_downloads_record_requests_not_responses(self):
        with patch('linggua.integrations.text_model.httpx.post', return_value=httpx.Response(200,
                json={'choices': [{'message': {'content': 'PRIVATE RESPONSE'}}]},
                request=httpx.Request('POST', 'https://model.example/v1/chat/completions'))):
            text_model.explain('paragraph', 'Hello', '', '英译中',
                               {'text_url': 'https://model.example/v1', 'model': 'test'}, 'test-key', use_cache=False)
        audio = io.BytesIO()
        with wave.open(audio, 'wb') as output:
            output.setnchannels(1); output.setsampwidth(2); output.setframerate(8000)
            output.writeframes(b'\0\0' * 80)

        def handler(req):
            if req.method == 'POST':
                return httpx.Response(200, json={'output': {'audio': {'url': 'https://files.aliyuncs.com/audio?Signature=private-signature'}}})
            return httpx.Response(200, content=audio.getvalue())

        client = httpx.Client
        with patch('linggua.integrations.speech.httpx.Client', side_effect=lambda **kwargs: client(transport=httpx.MockTransport(handler), **kwargs)):
            speech.synthesize('Read this text.', {'workspace': 'test', 'tts_voice': 'Abby_v3.1'}, 'private-key')
        items = self.logs()['items']
        self.assertEqual({item['category'] for item in items}, {'文本大模型', '语音配音'})
        self.assertNotIn('PRIVATE RESPONSE', json.dumps(items))
        self.assertNotIn('private-signature', json.dumps(items))
        synthesis = next(item for item in items if item['category'] == '语音配音')
        self.assertEqual(synthesis['parameters']['json']['input']['voice'], 'Abby_v3.1')
        self.assertEqual(synthesis['parameters']['json']['model'], 'qwen-audio-3.1-tts-flash')

    def test_irrelevant_categories_are_not_written(self):
        excluded=['分级新闻','语音试听','视频封面','外部资源','YouTube字幕','YouTube下载',
                  '转写音轨上传','字幕转写','转写状态查询','转写字幕下载','配音音频下载']
        for category in excluded:
            record(category,'GET','https://example.com')
        self.assertEqual(self.logs()['total'],0)
        with httpx.Client(transport=httpx.MockTransport(lambda req:httpx.Response(200))) as client:
            self.assertEqual(request('分级新闻','GET','https://example.com',client=client).status_code,200)
        self.assertEqual(self.logs()['total'],0)

    def test_filter_pagination_restart_and_physical_delete(self):
        for index in range(35):
            record('文本大模型' if index % 2 else 'YouTube解析', 'GET', 'https://example.com', {'index': index, 'extractor':'yt-dlp'})
        with db() as c:
            c.execute("UPDATE request_log SET created='2026-12-01T12:00:00+08:00' WHERE id<=4")
        self.assertEqual(len(self.logs()['items']), 30)
        second = self.client.get('/api/settings/request-logs?page=2').json()
        self.assertEqual(len(second['items']), 5)
        filtered = self.client.get('/api/settings/request-logs?category=文本大模型&day=2026-12-01').json()
        self.assertEqual(filtered['total'], 2)
        self.assertEqual(len(filtered['items']), 2)
        with TestClient(create_app(self.directory.name, start_worker=False)) as reopened:
            self.assertEqual(reopened.get('/api/settings/request-logs').json()['total'], 35)
            self.assertEqual(reopened.delete('/api/settings/request-logs').status_code, 200)
            self.assertEqual(reopened.get('/api/settings/request-logs').json()['total'], 0)
        with db() as c:
            self.assertEqual(c.execute('SELECT COUNT(*) FROM request_log').fetchone()[0], 0)
            self.assertTrue(c.execute('SELECT COUNT(*) FROM video').fetchone()[0])

    def test_browser_reporting_endpoint_is_removed_and_stores_are_isolated(self):
        self.assertEqual(self.client.post('/api/settings/request-logs/browser',json={
            'category':'语音试听','url':'https://example.com/voice.wav'}).status_code,404)
        record('语音配音','POST','https://example.com')
        self.assertEqual(self.client.delete('/api/settings/request-logs',headers={'Origin':'https://evil.example'}).status_code,403)
        with tempfile.TemporaryDirectory() as other, TestClient(create_app(other,start_worker=False)) as isolated:
            self.assertEqual(isolated.get('/api/settings/request-logs').json()['total'],0)

    def test_one_user_parse_operation_records_once_and_internal_requests_are_not_logged(self):
        calls=[]
        def parse(video_id):
            with httpx.Client(transport=httpx.MockTransport(lambda req:(calls.append(str(req.url)) or httpx.Response(200)))) as client:
                for path in ('watch','player','manifest'):
                    client.get('https://youtube.example/'+path)
            return {'id':video_id,'title':'Test'}
        with patch.object(media,'preview',side_effect=parse):
            self.assertEqual(self.client.post('/api/preview',json={'url':'https://youtu.be/abcdefghijk'}).status_code,200)
        self.assertEqual(len(calls),3)
        item=self.logs()['items'][0]
        self.assertEqual(self.logs()['total'],1)
        self.assertEqual(item['category'],'YouTube解析')
        self.assertEqual(item['url'],'https://www.youtube.com/watch?v=abcdefghijk')
        self.assertTrue(item['parameters']['skip_download'])
        with patch.object(media,'preview',side_effect=OSError('offline')):
            self.assertEqual(self.client.post('/api/preview',json={'url':'https://youtu.be/abcdefghijk'}).status_code,502)
        self.assertEqual(self.logs()['total'],2,'failed user-initiated parses are retained')
        self.assertEqual(self.client.post('/api/preview',json={'url':'https://invalid.example'}).status_code,400)
        self.assertEqual(self.logs()['total'],2)
        with patch.object(media,'preview_playlist',return_value={'entries':[]}):
            self.assertEqual(self.client.post('/api/preview',json={'url':'https://www.youtube.com/playlist?list=PLtest'}).status_code,200)
        self.assertTrue(self.logs()['items'][0]['parameters']['playlist'])

    def test_background_metadata_and_caption_fetch_do_not_write_logs(self):
        from pathlib import Path
        from types import SimpleNamespace
        info={'id':'abcdefghijk','title':'Test','duration':10,'formats':[],
              'subtitles':{'en':[{'ext':'vtt','url':'https://www.youtube.com/api/timedtext?lang=en'}]}}
        response=httpx.Response(200,text='WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHello.\n',
                                request=httpx.Request('GET','https://www.youtube.com/api/timedtext'))
        with patch.object(media,'run',return_value=SimpleNamespace(stdout=json.dumps(info))), \
                patch.object(media.httpx,'get',return_value=response):
            meta=media.preview('abcdefghijk')
            self.assertTrue(media.fetch_captions('abcdefghijk',meta,Path(self.directory.name))[0])
        self.assertEqual(self.logs()['total'],0)

    def test_new_log_table_is_added_to_existing_database_without_erasing_learning_data(self):
        with db() as c:
            before = c.execute('SELECT COUNT(*) FROM word').fetchone()[0]
            c.execute('DROP TABLE request_log')
        initialize()
        record('文本大模型', 'POST', 'https://model.example/api')
        self.assertEqual(self.logs()['total'], 1)
        with db() as c:
            self.assertEqual(c.execute('SELECT COUNT(*) FROM word').fetchone()[0], before)

    def test_signatures_in_cdn_path_segments_are_redacted(self):
        record('YouTube解析','GET','https://manifest.googlevideo.com/api/manifest/sig/private-signature/lsig/private-lsig/file/index.m3u8')
        item=self.logs()['items'][0]
        self.assertNotIn('private-signature',item['url'])
        self.assertNotIn('private-lsig',item['url'])

    def test_existing_irrelevant_history_is_physically_removed_on_startup(self):
        record('文本大模型','POST','https://model.example')
        with db() as c:
            c.execute("INSERT INTO request_log(category,created,method,url,parameters) VALUES('语音试听','2026-12-08','GET','https://example.com','{}')")
            c.execute("INSERT INTO request_log(category,created,method,url,parameters) VALUES('分级新闻','2026-12-08','GET','https://example.com','{}')")
            c.execute("INSERT INTO request_log(category,created,method,url,parameters) VALUES('YouTube解析','2026-12-08','GET','https://www.youtube.com/s/player/script.js','{}')")
        initialize()
        with db() as c:
            self.assertEqual(c.execute('SELECT COUNT(*) FROM request_log').fetchone()[0],1)
        self.assertEqual(self.logs()['items'][0]['category'],'文本大模型')
