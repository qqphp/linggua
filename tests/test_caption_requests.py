import json
import tempfile
import unittest
import time
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import httpx

from linggua import media
from linggua.db import cache, db, initialize, media_dir, storage_context
from linggua.app import create_app
from fastapi.testclient import TestClient


class CaptionRequestTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.context = storage_context(self.directory.name)
        self.context.__enter__()
        initialize()
        self.url = 'https://www.youtube.com/api/timedtext?v=abcdefghijk&lang=en&fmt=vtt'
        self.info = {'id': 'abcdefghijk', 'title': 'Test video', 'duration': 10,
                     'subtitles': {'en': [{'ext': 'vtt', 'url': self.url}]}, 'formats': []}

    def tearDown(self):
        self.context.__exit__(None, None, None)
        self.directory.cleanup()

    def test_subtitles_reuse_the_metadata_already_extracted_for_the_video(self):
        def run(args, timeout):
            if '--dump-single-json' not in args:
                raise AssertionError('Subtitle retrieval must not re-extract the video')
            return SimpleNamespace(stdout=json.dumps(self.info))

        response = httpx.Response(200, text='WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nHello there.\n',
                                  request=httpx.Request('GET', self.url))
        with patch.object(media, 'run', side_effect=run) as extract, \
                patch.object(media.httpx, 'get', return_value=response) as get:
            meta = media.preview('abcdefghijk')
            cues, reason = media.fetch_captions('abcdefghijk', meta, Path(self.directory.name))
            self.assertEqual(cues[0][2], 'Hello there.', reason)
            self.assertEqual(extract.call_count, 1)
            self.assertEqual(get.call_count, 1)

    def prepare(self):
        with patch.object(media, 'run', return_value=SimpleNamespace(stdout=json.dumps(self.info))):
            return media.preview('abcdefghijk')

    def test_429_is_reported_without_blocking_the_next_manual_attempt(self):
        meta = self.prepare()
        response = httpx.Response(429, headers={'Retry-After':'720'}, request=httpx.Request('GET', self.url))
        # Old persisted cooldown values must have no effect after the feature is removed.
        cache('youtube:caption-cooldown',{'until':time.time()+720})
        with patch.object(media.httpx,'get',return_value=response) as get, \
                patch.object(media,'preview',side_effect=AssertionError('Reuse extracted metadata')):
            for _ in range(2):
                cues,reason=media.fetch_captions('abcdefghijk',meta,Path(self.directory.name))
                self.assertEqual(cues,[])
                self.assertIn('HTTP 429',reason)
            self.assertEqual(get.call_count,2,'each explicit attempt is allowed, with no automatic retries')
        with TestClient(create_app(self.directory.name,start_worker=False)) as client:
            with db() as c:
                c.execute("INSERT INTO video(id,title,duration) VALUES('abcdefghijk','Test',10)")
                c.execute("INSERT INTO job(kind,video_id,payload,state,updated,error_code) VALUES('download','abcdefghijk','{}','succeeded','','caption_fetch_failed')")
            with patch.object(media.httpx,'get',return_value=response) as get:
                for _ in range(2):
                    result=client.post('/api/video/abcdefghijk/captions/retry',json={})
                    self.assertEqual(result.status_code,429)
                    self.assertNotIn('Retry-After',result.headers)
                self.assertEqual(get.call_count,2)
                self.assertNotIn('caption_retry_after',client.get('/api/jobs').json()[0])

    def test_manual_retry_reuses_caption_url_and_preserves_original_headers(self):
        self.info['http_headers']={'User-Agent':'test-agent'}
        self.prepare()
        response=httpx.Response(200,text='WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nRecovered.\n',request=httpx.Request('GET',self.url))
        with patch.object(media,'preview',side_effect=AssertionError('Reuse fresh metadata')), \
                patch.object(media.httpx,'get',return_value=response) as get:
            cues,_=media.fetch_captions('abcdefghijk',{},Path(self.directory.name))
            self.assertEqual(cues[0][2],'Recovered.')
            self.assertEqual(get.call_args.kwargs['headers']['User-Agent'],'test-agent')
            self.assertTrue((media_dir()/'abcdefghijk.source.vtt').is_file())

    def test_saved_vtt_is_recovered_without_network(self):
        (media_dir()/'abcdefghijk.source.vtt').write_text('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nSaved text.\n',encoding='utf-8')
        with patch.object(media,'preview',side_effect=AssertionError('No extraction')), \
                patch.object(media.httpx,'get',side_effect=AssertionError('No request')):
            cues,_=media.fetch_captions('abcdefghijk',{},Path(self.directory.name))
            self.assertEqual(cues[0][2],'Saved text.')

    def test_auto_translated_caption_urls_are_not_requested(self):
        self.info['subtitles']['en'][0]['url'] += '&tlang=en'
        meta=self.prepare()
        with patch.object(media.httpx,'get',side_effect=AssertionError('Do not request translated tracks')):
            cues,reason=media.fetch_captions('abcdefghijk',meta,Path(self.directory.name))
            self.assertEqual(cues,[])
            self.assertIn('不会改用自动翻译字幕',reason)
