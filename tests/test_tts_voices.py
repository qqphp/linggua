import tempfile
import unittest
from urllib.parse import urlsplit

from fastapi.testclient import TestClient

from linggua.app import create_app
from linggua.tts_voices import TTS_VOICES, TTS_VOICE_NAMES


class TtsVoiceTests(unittest.TestCase):
    def test_official_catalog_has_complete_metadata_and_original_audio_links(self):
        with tempfile.TemporaryDirectory() as directory, TestClient(create_app(directory,start_worker=False)) as client:
            response = client.get('/api/settings/tts-voices')
            self.assertEqual(response.status_code,200)
            catalog = response.json()
        self.assertEqual(catalog['model'],'qwen3-tts-flash')
        self.assertEqual(len(catalog['voices']),48)
        self.assertEqual(len(TTS_VOICE_NAMES),48)
        for voice in catalog['voices']:
            with self.subTest(voice=voice['voice']):
                self.assertTrue(voice['name'] and voice['description'])
                self.assertIn('英语',voice['languages'])
                self.assertIn(voice['gender'],('男声','女声'))
                url = urlsplit(voice['preview_url'])
                self.assertEqual(url.scheme,'https')
                self.assertEqual(url.hostname,'help-static-aliyun-doc.aliyuncs.com')
                self.assertTrue(url.path.lower().endswith('.wav'))
        self.assertTrue({'Cherry','Serena','Eldric Sage','Ono Anna','Radio Gol'} <= TTS_VOICE_NAMES)

    def test_every_official_voice_can_be_saved_and_loaded_without_fallback(self):
        with tempfile.TemporaryDirectory() as directory:
            with TestClient(create_app(directory,start_worker=False)) as client:
                self.assertEqual(client.get('/api/settings').json()['tts_voice'],'Cherry')
                for voice in TTS_VOICES['voices']:
                    with self.subTest(voice=voice['voice']):
                        response = client.put('/api/settings',json={'tts_voice':voice['voice']})
                        self.assertEqual(response.status_code,200)
                        self.assertEqual(response.json()['tts_voice'],voice['voice'])
                        self.assertEqual(client.get('/api/settings').json()['tts_voice'],voice['voice'])
                client.put('/api/settings',json={'tts_voice':'Eldric Sage'})
            with TestClient(create_app(directory,start_worker=False)) as reopened:
                self.assertEqual(reopened.get('/api/settings').json()['tts_voice'],'Eldric Sage')
                for invalid in ['unknown','cherry','Cherry ', '../Cherry']:
                    self.assertEqual(reopened.put('/api/settings',json={'tts_voice':invalid}).status_code,422)
                self.assertEqual(reopened.get('/api/settings').json()['tts_voice'],'Eldric Sage')


if __name__=='__main__':
    unittest.main()
