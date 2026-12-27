import json
import unittest
from unittest.mock import patch

import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient
from linggua.features.ai import router


class PracticeFeedbackTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(router)
        self.client = TestClient(app)
        self.addCleanup(self.client.close)
        self.settings = self.enterContext(patch('linggua.features.ai.text_model_settings',
            return_value=({'text_url':'https://model.invalid/v1','model':'fixture'},'test-secret')))
        self.enterContext(patch('linggua.integrations.text_model.cached',side_effect=AssertionError('no cache')))
        self.enterContext(patch('linggua.integrations.text_model.cache',side_effect=AssertionError('no cache')))
        self.enterContext(patch('linggua.integrations.text_model.proxy_options',return_value={}))
        self.request = self.enterContext(patch('linggua.integrations.text_model.request'))
        self.lines = [{'id':1,'corrected':'I like tea.','reason':'主语是 I，用 like。'},
                      {'id':2,'corrected':'Do you?','reason':'问句简短自然。'}]
        self.dialogue = {'reply':'What size?','zh':'多大杯？','feedback':'说清了饮品。','example':'Tea, please.'}

    def post(self,kind,text,answer,finish='stop'):
        content = '```json\n'+json.dumps(answer,ensure_ascii=False)+'\n```'
        self.request.return_value = httpx.Response(200, request=httpx.Request('POST','https://model.invalid'),
            json={'choices':[{'finish_reason':finish,'message':{'content':content}}]})
        return self.client.post('/api/help',json={'kind':kind,'text':text,'context':'A1 · 点饮料'})

    def test_corrections_use_original_sentences_and_verified_order(self):
        self.lines[0]['original']='model tried to rewrite original'
        response=self.post('writing','I likes tea.\nDo you?',{'sentences':self.lines})
        self.assertEqual(response.status_code,200)
        rows=response.json()['sentences']
        self.assertEqual([item['original'] for item in rows],['I likes tea.','Do you?'])
        self.assertEqual(rows[0]['corrected'],'I like tea.')
        messages=self.request.call_args.kwargs['json']['messages']
        self.assertIn('逐句',messages[0]['content'])
        self.assertEqual(json.loads(messages[1]['content'])['text'][1],{'id':2,'original':'Do you?'})

    def test_incomplete_invented_or_duplicate_corrections_are_rejected(self):
        for rows in [[],self.lines[:1],self.lines*2,self.lines[::-1],[self.lines[0]]*2,
                     [{**self.lines[0],'id':True},self.lines[1]],[self.lines[0],{**self.lines[1],'reason':' '}]]:
            with self.subTest(rows=rows):
                self.assertEqual(self.post('writing','I likes tea. Do you?',{'sentences':rows}).status_code,502)
        self.assertEqual(self.post('writing','I likes tea. Do you?',{'sentences':self.lines},'length').status_code,502)

    def test_dialogue_has_four_required_text_fields(self):
        response=self.post('dialogue','Tea.',{**self.dialogue,'other':'ignored'})
        self.assertEqual(response.json(),self.dialogue)
        messages=self.request.call_args.kwargs['json']['messages']
        self.assertIn('对话',messages[0]['content'])
        self.assertEqual(json.loads(messages[1]['content']),{'text':'Tea.','context':'A1 · 点饮料'})
        for invalid in [{}, {**self.dialogue,'zh':' '}, {**self.dialogue,'reply':[]}, {**self.dialogue,'example':'a'*1001}]:
            self.assertEqual(self.post('dialogue','Tea.',invalid).status_code,502)

    def test_invalid_inputs_and_missing_key_never_call_provider(self):
        for kind,text in [('dialogue','  '),('dialogue','a'*1001),('writing','\n'),('writing','Hi. '*21),
                          ('writing','a'*901),('writing',('a'*800+'\n')*4)]:
            self.assertEqual(self.post(kind,text,{}).status_code,400)
        self.settings.return_value=({},'')
        self.assertEqual(self.post('dialogue','Tea.',{}).status_code,400)
        self.assertEqual(self.post('writing','Tea.',{}).status_code,400)
        self.request.assert_not_called()

    def test_offline_error_does_not_expose_credentials(self):
        self.request.side_effect=httpx.ConnectError('test-secret')
        result=self.post('writing','Hello.',{})
        self.assertEqual(result.status_code,502)
        self.assertNotIn('test-secret',result.text)
