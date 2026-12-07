import io
import json
import tempfile
import unittest
import wave
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from linggua.app import create_app
from linggua.features import discover_articles as feature


class DiscoverArticleTests(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        self.client = TestClient(create_app(self.directory.name,start_worker=False))
        self.client.__enter__()
        self.addCleanup(self.client.__exit__,None,None,None)
        self.article = {"title":"English title","author":"Jane Smith, University",
                        "summary":"First paragraph.\n"+"English material. "*1000+"\nFinal paragraph.",
                        "url":"https://example.org/news","source":"NASA","date":"2026-12-07"}
        self.translation = {"title":"中文标题","author":"简·史密斯，大学","text":"第一段。\n完整中文正文。\n最后一段。"}
        self.opened = self.client.post('/api/discover/articles',json=self.article).json()
        self.path = '/api/discover/articles/'+self.opened['id']

    def test_full_translation_includes_metadata_and_survives_reopen_without_model(self):
        def model_post(url, **kwargs):
            material = json.loads(json.loads(kwargs['json']['messages'][1]['content'])['text'])
            self.assertEqual(material,{'title':self.article['title'],'author':self.article['author'],'text':self.article['summary']})
            self.assertGreater(len(material['text']),8000)
            return httpx.Response(200,request=httpx.Request('POST',url),json={
                'choices':[{'finish_reason':'stop','message':{'content':json.dumps(self.translation)}}]})
        with patch.object(feature,'settings',return_value={'text_url':'https://model.example/v1','model':'test'}), \
             patch.object(feature,'secret',return_value='test-token'), \
             patch('linggua.integrations.text_model.httpx.post',side_effect=model_post) as model:
            response = self.client.post(self.path+'/translation')
            self.assertEqual(response.status_code,200)
            self.assertEqual(response.json(),self.translation)
            self.assertEqual(self.client.post(self.path+'/translation').json(),self.translation)
            self.assertEqual(model.call_count,1)
        with TestClient(create_app(self.directory.name,start_worker=False)) as reopened:
            self.assertEqual(reopened.get(self.path).json()['translation'],self.translation)
            self.assertEqual(reopened.post('/api/discover/articles',json=self.article).json()['translation'],self.translation)
        changed = self.client.post('/api/discover/articles',json={**self.article,'summary':'Changed content.'}).json()
        self.assertNotEqual(changed['id'],self.opened['id'])
        self.assertIsNone(changed['translation'])

    def test_incomplete_translation_is_not_saved_and_can_be_retried(self):
        with patch.object(feature,'settings',return_value={'text_url':'https://model.example/v1','model':'test'}), \
             patch.object(feature,'secret',return_value='test-token'), \
             patch.object(feature.text_model,'explain',return_value='{"title":"incomplete"}') as model:
            self.assertEqual(self.client.post(self.path+'/translation').status_code,502)
            self.assertIsNone(self.client.get(self.path).json()['translation'])
            model.return_value = json.dumps(self.translation)
            self.assertEqual(self.client.post(self.path+'/translation').json(),self.translation)

    def test_truncated_model_response_is_not_saved(self):
        response = httpx.Response(200,request=httpx.Request('POST','https://model.example'),json={
            'choices':[{'finish_reason':'length','message':{'content':json.dumps(self.translation)}}]})
        with patch.object(feature,'settings',return_value={'text_url':'https://model.example/v1','model':'test'}), \
             patch.object(feature,'secret',return_value='test-token'), \
             patch('linggua.integrations.text_model.httpx.post',return_value=response):
            self.assertEqual(self.client.post(self.path+'/translation').status_code,502)
            self.assertIsNone(self.client.get(self.path).json()['translation'])

    def test_full_audio_is_saved_and_reused_after_restart(self):
        sample = io.BytesIO()
        with wave.open(sample,'wb') as writer:
            writer.setparams((1,2,8000,0,'NONE','not compressed'))
            writer.writeframes(b'\x00\x00'*8000)
        with patch.object(feature,'settings_public',return_value={'tts_ready':True}), \
             patch.object(feature,'secret',return_value='test-token'), \
             patch.object(feature.speech,'synthesize',return_value=sample.getvalue()) as synthesize:
            audio = self.client.post(self.path+'/speech').json()['audio_url']
            self.assertEqual(synthesize.call_args.args[0],'\n'.join((self.article['title'],self.article['author'],self.article['summary'])))
            self.assertEqual(self.client.post(self.path+'/speech').json()['audio_url'],audio)
            self.assertEqual(synthesize.call_count,1)
        with TestClient(create_app(self.directory.name,start_worker=False)) as reopened:
            self.assertEqual(reopened.get(self.path).json()['audio_url'],audio)
            self.assertEqual(reopened.get(audio).content,sample.getvalue())
            self.assertEqual(reopened.get(audio,headers={'Range':'bytes=0-9'}).status_code,206)
            self.assertEqual(reopened.post(self.path+'/speech').json()['audio_url'],audio)

    def test_failed_audio_does_not_leave_a_saved_file(self):
        with patch.object(feature,'settings_public',return_value={'tts_ready':True}), \
             patch.object(feature,'secret',return_value='test-token'), \
             patch.object(feature.speech,'synthesize',side_effect=ValueError('failed')):
            self.assertEqual(self.client.post(self.path+'/speech').status_code,502)
        self.assertEqual(self.client.get(self.path).json()['audio_url'],'')
        self.assertEqual(self.client.get(self.path+'/audio').status_code,404)

    def test_audio_save_failure_removes_temporary_file(self):
        sample = io.BytesIO()
        with wave.open(sample,'wb') as writer:
            writer.setparams((1,2,8000,0,'NONE','not compressed'))
            writer.writeframes(b'\x00\x00'*8)
        with patch.object(feature,'settings_public',return_value={'tts_ready':True}), \
             patch.object(feature,'secret',return_value='test-token'), \
             patch.object(feature.speech,'synthesize',return_value=sample.getvalue()), \
             patch.object(feature.os,'replace',side_effect=OSError('disk full')):
            self.assertEqual(self.client.post(self.path+'/speech').status_code,502)
        self.assertEqual(self.client.get(self.path).json()['audio_url'],'')
        from pathlib import Path
        self.assertEqual(list((Path(self.directory.name)/'media').glob('*.wav')),[])

    def test_untrusted_article_inputs_and_unknown_ids_are_rejected(self):
        self.assertEqual(self.client.post('/api/discover/articles',json={**self.article,'url':'file:///private'}).status_code,400)
        self.assertEqual(self.client.get('/api/discover/articles/not-an-id').status_code,422)
        self.assertEqual(self.client.get('/api/discover/articles/'+'a'*64).status_code,404)


if __name__=='__main__':
    unittest.main()
