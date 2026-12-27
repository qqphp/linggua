import shutil
import subprocess
import unittest
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
from urllib.parse import quote
from fastapi import FastAPI
from fastapi.testclient import TestClient
from linggua.features import pronunciation as p
from linggua.db import ROOT


class PronunciationTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(p.router)
        self.client = TestClient(app)

    def check(self, pcm, target=''):
        return self.client.post('/api/pronunciation', content=pcm, headers={
            'Content-Type': 'audio/pcm', 'X-Reference': quote(target)})

    def test_audio_limits_before_model_load(self):
        with patch.object(p, 'recognize') as recognize:
            for pcm in [b'', bytes(3601), bytes(32000 * 32)]:
                self.assertGreaterEqual(self.check(pcm).status_code,400)
            self.assertGreaterEqual(self.check(bytes(32000),'x'*1001).status_code,400)
            self.assertGreaterEqual(self.client.post('/api/pronunciation',json={}).status_code,400)
            recognize.assert_not_called()

    def test_differences_and_word_specific_drill(self):
        with patch.object(p, 'recognize', return_value=[{'word':'right','start':.1,'end':.7}]):
            result=self.check(bytes(32000),'Light!').json()
            self.assertEqual(result['text'],'right')
            self.assertEqual(result['changes'],[{'expected':'light','heard':'right'}])
            self.assertEqual(result['symbol'],'l')
            self.assertIn('舌尖',result['tip'])
        self.assertEqual(p.coach('Tea, please!', 't please')['changes'],[])
        self.assertEqual(p.coach('Goodbye!', 'good bye')['changes'],[])
        self.assertEqual(p.coach('Two cakes.', 'to cake')['symbol'],'s')
        self.assertEqual(p.coach("I’m happy.", "i'm happy")['changes'],[])
        self.assertEqual(p.coach("I can come", "i come")['changes'],[{'expected':'can','heard':''}])
        self.assertEqual(p.coach('I like tea','i like hot tea')['changes'],[{'expected':'','heard':'hot'}])
        self.assertEqual(p.coach('', 'no thank you')['changes'],[])

    def test_studio_examples_exist_for_every_coaching_sound(self):
        for symbol,tip in p.SOUNDS.values():
            self.assertTrue(tip)
            self.assertTrue((ROOT/'public/assets/sounds/US/phonemes'/f'{symbol}.mp3').is_file())

    def test_no_transcript_never_counts_as_matching(self):
        with patch.object(p, 'recognize',return_value=[]):
            self.assertEqual(self.check(bytes(32000),'hello').status_code,422)

    def test_unavailable_or_incomplete_download_leaves_no_install(self):
        with TemporaryDirectory() as tmp, patch.object(p,'MODELS',Path(tmp)), patch.object(p.httpx,'get') as download:
            self.addCleanup(p.load_model.cache_clear)
            p.load_model.cache_clear()
            download.side_effect=p.httpx.ConnectError('unavailable')
            result=self.check(bytes(32000),'hello')
            self.assertEqual(result.status_code,503)
            self.assertIn('首次使用',result.json()['detail'])
            download.side_effect=None
            download.return_value.content=b'partial model'
            self.assertEqual(self.check(bytes(32000)).status_code,503)
            self.assertFalse(list(Path(tmp).iterdir()))

    def test_two_simultaneous_requests_share_one_local_model(self):
        with TemporaryDirectory() as tmp, patch.object(p,'MODELS',Path(tmp)), patch.object(p,'install_model') as install, \
                patch('vosk.Model') as model, patch('vosk.KaldiRecognizer') as recognizer:
            self.addCleanup(p.load_model.cache_clear)
            p.load_model.cache_clear()
            recognizer.return_value.AcceptWaveform.return_value=False
            recognizer.return_value.FinalResult.return_value='{}'
            with ThreadPoolExecutor(max_workers=2) as pool:
                list(pool.map(p.recognize,[bytes(4000),bytes(4000)]))
            install.assert_called_once()
            model.assert_called_once()
            self.assertEqual(recognizer.call_count,2)

    @unittest.skipUnless(shutil.which('ffmpeg') and (p.MODELS / p.NAME).is_dir(), 'local Vosk model and ffmpeg required')
    def test_real_model_recognizes_existing_audio_without_reference_bias(self):
        pcm=subprocess.check_output(['ffmpeg','-v','error','-i',str(ROOT/'public/assets/path/hello-0.mp3'),
                                     '-ar','16000','-ac','1','-f','s16le','-'])
        with patch.object(p.httpx,'get',side_effect=AssertionError('no network')):
            result=self.check(pcm,'Goodbye!').json()
            self.assertEqual(result['text'],'hello')
            self.assertEqual(result['changes'][0],{'expected':'goodbye','heard':'hello'})
