import json
import shutil
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from linggua import media
from linggua.app import create_app
from linggua.db import ROOT, db, initialize, media_dir, storage_context


class CaptionTrackTests(unittest.TestCase):
    def setUp(self):
        self.directory=tempfile.TemporaryDirectory()
        self.context=storage_context(self.directory.name)
        self.context.__enter__()
        initialize()
        self.client=TestClient(create_app(self.directory.name,start_worker=False))
        self.client.__enter__()
        self.video_id='abcdefghijk'
        self.en=[[120,1700,'Hello ther.','','作者字幕'],[1900,3000,'Good bye.','','作者字幕']]
        self.zh=[[150,1800,'你号。','','作者字幕'],[1950,3100,'再见。','','作者字幕']]

    def tearDown(self):
        self.client.__exit__(None,None,None)
        self.context.__exit__(None,None,None)
        self.directory.cleanup()

    def seed_tracks(self):
        with db() as c:
            c.execute('INSERT INTO video(id,title,duration,subtitle) VALUES(?,?,?,?)',
                      (self.video_id,'Fixture',4,json.dumps(self.en)))
            media.save_caption_tracks(c,self.video_id,[
                {'id':'subtitles:en','language':'en','label':'英语','primary':True,'subtitle':self.en},
                {'id':'subtitles:zh-Hans','language':'zh-Hans','label':'中文','primary':False,'subtitle':self.zh}])

    def review(self, result, track='subtitles:zh-Hans', reference='subtitles:en'):
        with patch('linggua.features.videos.text_model_settings',return_value=({'text_url':'https://model.test/v1','model':'fixture'},'key')), \
                patch('linggua.features.videos.text_model.explain',side_effect=result) as model:
            response=self.client.post(f'/api/video/{self.video_id}/captions/review',
                                      json={'track_id':track,'reference_id':reference})
        return response,model

    def test_download_no_longer_requires_permission_and_records_multiple_selections(self):
        with patch('linggua.features.jobs.shutil.which',return_value='installed'):
            response=self.client.post('/api/download',json={'url':'https://youtu.be/'+self.video_id,
                                                          'tracks':['subtitles:en','subtitles:zh-Hans']})
        self.assertEqual(response.status_code,202,response.text)
        with db() as c:
            payload=json.loads(c.execute('SELECT payload FROM job WHERE id=?',(response.json()['id'],)).fetchone()[0])
        self.assertEqual(payload['tracks'],['subtitles:en','subtitles:zh-Hans'])
        self.assertNotIn('permission',payload)

    def preview(self):
        url='https://www.youtube.com/api/timedtext?v='+self.video_id
        info={'id':self.video_id,'title':'Fixture','duration':4,'formats':[],
              'subtitles':{'en':[{'ext':'vtt','name':'English','url':url+'&lang=en'}]},
              'automatic_captions':{'zh-Hans':[{'ext':'vtt','name':'中文','url':url+'&lang=en&tlang=zh-Hans'}]}}
        with patch.object(media,'run',return_value=SimpleNamespace(stdout=json.dumps(info))):
            return media.preview(self.video_id)

    def test_default_languages_and_language_caches_are_independent(self):
        meta=self.preview()
        self.assertEqual(meta['default_tracks'],['subtitles:en','automatic_captions:zh-Hans'])
        self.assertIn('自动翻译',meta['tracks'][1]['label'])
        def get(url,**kwargs):
            text='你好。' if 'tlang=' in url else 'Hello.'
            return httpx.Response(200,text='WEBVTT\n\n00:00:00.120 --> 00:00:01.700\n'+text+'\n',request=httpx.Request('GET',url))
        with patch.object(media.httpx,'get',side_effect=get) as request:
            tracks,failures=media.fetch_caption_tracks(self.video_id,meta,['en','zh'],Path(self.directory.name))
        self.assertEqual(failures,[])
        self.assertEqual(request.call_count,2)
        self.assertEqual(tracks[0]['subtitle'][0][2:4],['Hello.','你好。'])
        self.assertEqual(tracks[1]['subtitle'][0][2],'你好。')
        with patch.object(media.httpx,'get',side_effect=AssertionError('Use saved track')):
            again,failures=media.fetch_caption_tracks(self.video_id,meta,['en','zh'],Path(self.directory.name))
        self.assertEqual(again,tracks)

    def test_download_retains_video_and_successful_track_on_partial_subtitle_failure(self):
        meta=self.preview()
        with db() as c:
            job_id=c.execute("INSERT INTO job(kind,video_id,payload,state,updated) VALUES('download',?,?,'running','')",
                             (self.video_id,json.dumps({'collection':'入门练习','tracks':meta['default_tracks']}))).lastrowid
            job=dict(c.execute('SELECT * FROM job WHERE id=?',(job_id,)).fetchone())
        class Process:
            def __init__(self,args,**kwargs):
                target=Path(args[args.index('-o')+1]).parent/'video.mp4'
                shutil.copyfile(ROOT/'assets/demo.mp4',target)
                self.stdout=iter([f'LGFILE:{target}'])
            def __enter__(self): return self
            def __exit__(self,*args): pass
            def wait(self): return 0
        def fetch(video_id,track_meta,folder):
            return ([], 'HTTP 429') if track_meta['language']=='zh-Hans' else (self.en,'')
        with patch.object(media,'preview',return_value=meta),patch.object(media.subprocess,'Popen',Process), \
                patch.object(media,'probe',return_value=(4,{'video':'h264','audio':'aac'})), \
                patch.object(media,'fetch_captions',side_effect=fetch):
            media.download(job)
        detail=self.client.get(f'/api/video/{self.video_id}').json()
        self.assertEqual(detail['subtitle'],self.en)
        self.assertEqual(len(detail['caption_tracks']),1)
        self.assertTrue((media_dir()/(self.video_id+'.mp4')).is_file())
        with db() as c:
            saved=c.execute('SELECT state,error_code FROM job WHERE id=?',(job_id,)).fetchone()
        self.assertEqual(tuple(saved),('succeeded','caption_fetch_failed'))
        self.assertEqual(self.client.get('/api/jobs').json()[0]['recovery_action'],'fetch_captions')
        with patch.object(media,'preview',return_value=meta),patch.object(media,'fetch_captions',return_value=(self.zh,'')) as fetch:
            response=self.client.post(f'/api/video/{self.video_id}/captions/retry',json={})
        self.assertEqual(response.status_code,200,response.text)
        self.assertEqual(fetch.call_count,1,'Only retrieve the missing language')
        detail=self.client.get(f'/api/video/{self.video_id}').json()
        self.assertEqual(len(detail['caption_tracks']),2)
        self.assertEqual(detail['subtitle'][0][2:4],['Hello ther.','你号。'])

    def test_chinese_review_uses_reference_and_preserves_both_timelines(self):
        self.seed_tracks()
        response,model=self.review([json.dumps([{'id':0,'text':'你好。'},{'id':1,'text':'再见。'}])])
        self.assertEqual(response.status_code,200,response.text)
        detail=response.json()
        chinese=next(track for track in detail['caption_tracks'] if track['language']=='zh-Hans')['subtitle']
        self.assertEqual([row[:2] for row in chinese],[row[:2] for row in self.zh])
        self.assertEqual([row[:3] for row in detail['subtitle']],[row[:3] for row in self.en])
        self.assertEqual(detail['subtitle'][0][3],'你好。')
        self.assertEqual(json.loads(model.call_args.args[1])[0]['reference'],'Hello ther.')
        exported=self.client.get(f'/api/video/{self.video_id}/captions?track_id=subtitles:zh-Hans&format=srt')
        self.assertIn('00:00:00,150 --> 00:00:01,800',exported.text)
        self.assertIn('你好。',exported.text)
        self.assertNotIn('Hello',exported.text)

    def test_english_review_updates_learning_transcript_without_touching_chinese_track(self):
        self.seed_tracks()
        response,_=self.review([json.dumps([{'id':0,'text':'Hello there.'},{'id':1,'text':'Goodbye.'}])],
                               track='subtitles:en',reference='subtitles:zh-Hans')
        self.assertEqual(response.status_code,200,response.text)
        detail=response.json()
        self.assertEqual(detail['subtitle'][0][:3],[120,1700,'Hello there.'])
        self.assertEqual(next(track for track in detail['caption_tracks'] if not track['primary'])['subtitle'],self.zh)

    def test_invalid_model_results_do_not_write_partial_changes(self):
        self.seed_tracks()
        before=self.client.get(f'/api/video/{self.video_id}').json()
        for values in [[{'id':0,'text':'你好'}],[{'id':1,'text':'你好'},{'id':0,'text':'再见'}],
                       [{'id':0,'text':''},{'id':1,'text':'再见'}]]:
            with self.subTest(values=values):
                response,_=self.review([json.dumps(values)])
                self.assertEqual(response.status_code,502)
                self.assertEqual(self.client.get(f'/api/video/{self.video_id}').json(),before)

    def test_later_batch_failure_keeps_all_original_text(self):
        self.seed_tracks()
        long=self.zh*20
        with db() as c:
            c.execute('UPDATE caption_track SET subtitle=? WHERE video_id=? AND language=?',
                      (json.dumps(long),self.video_id,'zh-Hans'))
        response,model=self.review([json.dumps([{'id':index,'text':'已修正'} for index in range(30)]),ValueError('failed')])
        self.assertEqual(response.status_code,502)
        self.assertEqual(model.call_count,2)
        detail=self.client.get(f'/api/video/{self.video_id}').json()
        self.assertEqual(next(track for track in detail['caption_tracks'] if not track['primary'])['subtitle'],long)

    def test_legacy_translation_can_be_reviewed_without_changing_english(self):
        before=self.client.get('/api/video/demo').json()
        with patch('linggua.features.videos.text_model_settings',return_value=({'text_url':'https://model.test','model':'fixture'},'key')), \
                patch('linggua.features.videos.text_model.explain',return_value=json.dumps([{'id':i,'text':'新译文'+str(i)} for i in range(4)])):
            response=self.client.post('/api/video/demo/captions/review',json={'track_id':'legacy-zh','reference_id':'legacy'})
        self.assertEqual(response.status_code,200,response.text)
        self.assertEqual([row[:3] for row in response.json()['subtitle']],[row[:3] for row in before['subtitle']])
        self.assertEqual(response.json()['subtitle'][0][3],'新译文0')

    def test_concurrent_subtitle_update_is_not_overwritten(self):
        self.seed_tracks()
        def model(*args,**kwargs):
            with db() as c:
                c.execute("UPDATE video SET subtitle='[]' WHERE id=?",(self.video_id,))
            return json.dumps([{'id':0,'text':'你好'},{'id':1,'text':'再见'}])
        response,_=self.review(model)
        self.assertEqual(response.status_code,409)
        self.assertEqual(self.client.get(f'/api/video/{self.video_id}').json()['subtitle'],[])
