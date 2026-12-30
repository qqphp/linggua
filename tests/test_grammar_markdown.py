import hashlib
import json
import unittest
import tempfile
from unittest.mock import patch

import httpx

from linggua.integrations.text_model import explain
from fastapi.testclient import TestClient
from linggua.app import create_app


class GrammarMarkdownTest(unittest.TestCase):
    def test_saved_notes_survive_reopen_and_regeneration_failure_preserves_previous(self):
        with tempfile.TemporaryDirectory() as directory:
            app = create_app(directory, start_worker=False)
            payload = {'kind': 'grammar', 'text': '现在完成时'}
            with TestClient(app) as client, \
                 patch('linggua.features.ai.text_model_settings', return_value=({'text_url': 'https://mock.example', 'model': 'mock'}, 'mock-key')), \
                 patch('linggua.integrations.text_model.explain', return_value='### 旧讲解') as model:
                self.assertEqual(client.post('/api/help', json=payload).json(), {'text': '### 旧讲解'})
                self.assertEqual(client.get('/api/library').json()['grammar_notes'][payload['text']], '### 旧讲解')
                client.post('/api/help', json=payload)
                self.assertEqual(model.call_count, 1)
                model.return_value = '### 新讲解'
                result = client.post('/api/help', json={**payload, 'regenerate': True})
                self.assertEqual(result.json(), {'text': '### 新讲解'})
                self.assertFalse(model.call_args.kwargs['use_cache'])
                model.side_effect = httpx.ConnectError('offline')
                self.assertEqual(client.post('/api/help', json={**payload, 'regenerate': True}).status_code, 502)
            with TestClient(create_app(directory, start_worker=False)) as client, \
                 patch('linggua.features.ai.text_model_settings', side_effect=AssertionError('Saved notes need no model')):
                self.assertEqual(client.get('/api/library').json()['grammar_notes'][payload['text']], '### 新讲解')
                self.assertEqual(client.post('/api/help', json=payload).json(), {'text': '### 新讲解'})

    def test_grammar_requests_markdown_and_does_not_reuse_old_format_cache(self):
        prefs = {'text_url': 'https://mock.example/v1', 'model': 'mock'}
        result = '### 核心结构\n\n**I** + am'
        response = httpx.Response(200, json={'choices': [{'message': {'content': result}}]},
                                  request=httpx.Request('POST', prefs['text_url']+'/chat/completions'))
        old_key = 'ai:' + hashlib.sha256(json.dumps(
            ['grammar', 'be 动词', '', '', prefs['text_url'], prefs['model']], ensure_ascii=False).encode()).hexdigest()
        with patch('linggua.integrations.text_model.proxy_options', return_value={}), \
             patch('linggua.integrations.text_model.cached', return_value=None) as cached, \
             patch('linggua.integrations.text_model.cache') as cache, \
             patch('linggua.integrations.text_model.request', return_value=response) as request:
            self.assertEqual(explain('grammar', 'be 动词', '', '', prefs, 'mock-key'), result)
            prompt = request.call_args.kwargs['json']['messages'][0]['content']
            for expected in ['Markdown', '### 核心结构', '### 常见用法', '### 容易混淆的地方', '不要用代码围栏', '不要输出 HTML']:
                self.assertIn(expected, prompt)
            self.assertNotEqual(cached.call_args.args[0], old_key)
            cache.assert_called_once_with(cached.call_args.args[0], result)
