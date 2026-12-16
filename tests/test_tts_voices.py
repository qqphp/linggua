import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from linggua.app import create_app
from linggua.db import save_settings, storage_context
from linggua.tts_voices import ENGLISH_TTS_VOICES


class TtsVoiceTests(unittest.TestCase):
    def test_official_catalog_has_complete_metadata_and_local_previews(self):
        with tempfile.TemporaryDirectory() as directory, TestClient(create_app(directory,start_worker=False)) as client:
            response = client.get('/api/settings/tts-voices')
            self.assertEqual(response.status_code, 200)
            catalog = response.json()
        self.assertEqual(catalog['model'], 'qwen-audio-3.1-tts-flash')
        self.assertEqual(len({voice['voice'] for voice in catalog['voices']}), 153)
        self.assertEqual(len(ENGLISH_TTS_VOICES), 20)
        clips = set()
        for voice in catalog['voices']:
            with self.subTest(voice=voice['voice']):
                self.assertTrue(voice['name'] and voice['category'] and voice['regions'] and voice['previews'])
                self.assertIn(voice['gender'], ('男声', '女声', '童声'))
                for sample in voice['previews']:
                    self.assertTrue(sample['label'])
                    self.assertRegex(sample['url'], r'^/assets/tts-previews/[A-Za-z0-9_.-]+\.mp3$')
                    path = Path(__file__).resolve().parents[1] / 'public' / sample['url'].lstrip('/')
                    self.assertGreater(path.stat().st_size, 0)
                    clips.add(sample['url'])
        self.assertEqual(len(clips), 166)

    def test_english_voices_save_and_old_settings_use_the_default(self):
        with tempfile.TemporaryDirectory() as directory:
            with TestClient(create_app(directory,start_worker=False)) as client:
                self.assertEqual(client.get('/api/settings').json()['tts_voice'], 'Abby_v3.1')
                with storage_context(directory):
                    save_settings({'tts_voice': 'Cherry', 'region': 'ap-southeast-1'}, {})
                self.assertEqual(client.get('/api/settings').json()['tts_voice'], 'Abby_v3.1')
                self.assertEqual(client.get('/api/settings').json()['region'], 'ap-southeast-1')
                for voice, regions in ENGLISH_TTS_VOICES.items():
                    with self.subTest(voice=voice):
                        response = client.put('/api/settings', json={'tts_voice': voice, 'region': regions[-1]})
                        self.assertEqual(response.status_code, 200)
                        self.assertEqual(response.json()['tts_voice'], voice)
                client.put('/api/settings', json={'tts_voice': 'Emily_v3.1'})
            with TestClient(create_app(directory,start_worker=False)) as reopened:
                self.assertEqual(reopened.get('/api/settings').json()['tts_voice'], 'Emily_v3.1')
                for invalid in ['unknown', 'Cherry', 'yuxiaoyun_v3.1', '../Abby_v3.1']:
                    self.assertEqual(reopened.put('/api/settings', json={'tts_voice': invalid}).status_code, 422)
                response = reopened.put('/api/settings', json={
                    'tts_voice': 'loongbella_v3.1', 'region': 'ap-southeast-1'
                })
                self.assertEqual(response.status_code, 422)
                self.assertEqual(reopened.get('/api/settings').json()['tts_voice'], 'Emily_v3.1')


if __name__=='__main__':
    unittest.main()
