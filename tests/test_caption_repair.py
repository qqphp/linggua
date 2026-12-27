import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from linggua.caption_repair import repair_cues, repair_downloaded_captions
from linggua.captions import align_chinese, format_captions
from linggua.db import db, initialize, media_dir, storage_context
from linggua.media import save_caption_tracks


RAW='''WEBVTT

00:00:26.640 --> 00:00:28.910
我<00:00:27.064><c>很</c><00:00:27.488><c>想知道</c>

00:00:28.910 --> 00:00:28.920
我很想知道

00:00:28.920 --> 00:00:31.750
我很想知道
你<00:00:29.173><c>理解</c><00:00:29.426><c>多少。</c>

00:00:31.750 --> 00:00:31.760
你理解多少。
'''
SOURCE='YouTube 自动字幕'


class CaptionRepairTests(unittest.TestCase):
    def setUp(self):
        self.directory=tempfile.TemporaryDirectory()
        self.context=storage_context(self.directory.name)
        self.context.__enter__()
        initialize()
        self.video_id='abcdefghijk'
        self.chinese=[[26640,28910,'我 很 想知道','',SOURCE],
                      [28910,28920,'我很想知道','',SOURCE],
                      [28920,31750,'你 理解 多少。','',SOURCE],
                      [31750,31760,'你理解多少。','',SOURCE]]
        self.english=align_chinese([[26640,28920,'I would love to know','',SOURCE],
                                   [28920,31760,'how much you understand.','',SOURCE]],self.chinese)

    def tearDown(self):
        self.context.__exit__(None,None,None)
        self.directory.cleanup()

    def prepare(self):
        with db() as c:
            c.execute('INSERT INTO video(id,title,duration,subtitle,position,completed) VALUES(?,?,?,?,?,?)',
                      (self.video_id,'Fixture',40,json.dumps(self.english),29,1))
            save_caption_tracks(c,self.video_id,[
                {'id':'automatic_captions:en','language':'en','label':'英语','primary':True,'subtitle':self.english},
                {'id':'automatic_captions:zh-Hans','language':'zh-Hans','label':'中文','primary':False,'subtitle':self.chinese}])
        (media_dir()/(self.video_id+'.automatic_captions.zh-Hans.source.vtt')).write_text(RAW,encoding='utf-8')
        (media_dir()/(self.video_id+'.automatic_captions.en.source.vtt')).write_text(format_captions(self.english,'vtt'),encoding='utf-8')
        (media_dir()/(self.video_id+'.automatic_captions.zh-Hans.srt')).write_text(format_captions(self.chinese,'srt'),encoding='utf-8')

    def snapshot(self):
        with db() as c:
            return ([dict(row) for row in c.execute('SELECT * FROM video')],
                    [dict(row) for row in c.execute('SELECT * FROM caption_track')])

    def test_repair_removes_only_source_backed_display_frames_without_retiming(self):
        result=repair_cues(self.chinese,RAW,SOURCE)
        self.assertEqual(result,[[26640,28910,'我很想知道','',SOURCE],[28920,31750,'你理解多少。','',SOURCE]])
        edited=[self.chinese[0][:],self.chinese[1][:]]
        edited[0][2]='人工校对后的文字'
        self.assertEqual(repair_cues(edited,RAW,SOURCE)[0],edited[0])
        different_translation=[self.chinese[0][:],self.chinese[1][:]]
        different_translation[1][3]='人工添加的译文'
        self.assertEqual(len(repair_cues(different_translation,RAW,SOURCE)),2)

    def test_dry_run_then_apply_backups_exports_timestamps_and_idempotency(self):
        self.prepare()
        before=self.snapshot()
        raw_files={path:path.read_bytes() for path in media_dir().glob('*.source.vtt')}
        result=repair_downloaded_captions()
        self.assertEqual(result['removed_display_frames'],2)
        self.assertFalse(result['applied'])
        self.assertEqual(self.snapshot(),before)
        self.assertFalse((Path(self.directory.name)/'backups').exists())
        result=repair_downloaded_captions(apply=True)
        self.assertTrue(result['applied'])
        self.assertTrue((Path(result['backup'])/'linggua.sqlite3').is_file())
        self.assertTrue((Path(result['backup'])/'changes.json').is_file())
        after=self.snapshot()
        video=next(row for row in after[0] if row['id']==self.video_id)
        learning=json.loads(video['subtitle'])
        self.assertEqual([row[:3] for row in learning],[row[:3] for row in self.english])
        self.assertEqual([row[3] for row in learning],['我很想知道','你理解多少。'])
        self.assertEqual((video['position'],video['completed']),(29,1))
        chinese=json.loads(next(row for row in after[1] if row['language']=='zh-Hans')['subtitle'])
        self.assertEqual([row[:2] for row in chinese],[[26640,28910],[28920,31750]])
        export=(media_dir()/(self.video_id+'.automatic_captions.zh-Hans.srt')).read_text(encoding='utf-8')
        self.assertIn('00:00:26,640 --> 00:00:28,910',export)
        self.assertEqual(export.count('我很想知道'),1)
        self.assertTrue(all(path.read_bytes()==content for path,content in raw_files.items()))
        self.assertEqual(repair_downloaded_captions(apply=True)['records'],0)
        self.assertEqual(self.snapshot(),after)

    def test_preserves_individually_edited_chinese_translations(self):
        self.prepare()
        self.english[0][3]='AI 已重新校对的译文'
        with db() as c:
            c.execute('UPDATE video SET subtitle=? WHERE id=?',(json.dumps(self.english),self.video_id))
        repair_downloaded_captions(apply=True)
        with db() as c:
            cues=json.loads(c.execute('SELECT subtitle FROM video WHERE id=?',(self.video_id,)).fetchone()[0])
        self.assertEqual(cues[0][3],'AI 已重新校对的译文')
        self.assertEqual(cues[1][3],'你理解多少。')

    def test_missing_source_is_left_unchanged(self):
        self.prepare()
        (media_dir()/(self.video_id+'.automatic_captions.zh-Hans.source.vtt')).unlink()
        before=self.snapshot()
        self.assertEqual(repair_downloaded_captions(apply=True)['records'],0)
        self.assertEqual(self.snapshot(),before)

    def test_export_failure_rolls_back_database_and_existing_export(self):
        self.prepare()
        before=self.snapshot()
        export=media_dir()/(self.video_id+'.automatic_captions.zh-Hans.srt')
        original=export.read_bytes()
        write=Path.write_bytes
        failed=False
        def fail_once(path,data):
            nonlocal failed
            if path==export and not failed:
                failed=True
                raise OSError('fixture disk failure')
            return write(path,data)
        with patch.object(Path,'write_bytes',fail_once),self.assertRaises(OSError):
            repair_downloaded_captions(apply=True)
        self.assertEqual(self.snapshot(),before)
        self.assertEqual(export.read_bytes(),original)
