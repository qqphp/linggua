import unittest
from linggua.media import parse_vtt

class CaptionTests(unittest.TestCase):
    def test_inline_tags_preserve_script_spacing_and_deduplicate_display_frames(self):
        samples=[
            ('我很想知道','我<00:00:00.300><c>很</c><00:00:00.600><c>想知道</c>'),
            ('どれだけ理解できるか','どれだけ<00:00:00.300><c>理解</c><00:00:00.600><c>できるか</c>'),
            ('이해하는지','이해<00:00:00.300><c>하는</c><00:00:00.600><c>지</c>'),
            ('J’aimerais savoir','J’<00:00:00.300><c>aimerais</c><00:00:00.600><c> savoir</c>'),
            ('I would love to know','I<00:00:00.300><c> would</c><00:00:00.600><c> love to know</c>'),
            ('Quiero saber','Quiero<00:00:00.300><c> saber</c>'),
            ('أريد أن أعرف','أريد<00:00:00.300><c> أن أعرف</c>'),
        ]
        for text,tagged in samples:
            with self.subTest(text=text):
                raw=f'WEBVTT\n\n00:00:00.000 --> 00:00:01.990\n{tagged}\n\n00:00:01.990 --> 00:00:02.000\n{text}\n'
                self.assertEqual(parse_vtt(raw,'YouTube 自动字幕'),[[0,2000,text,'','YouTube 自动字幕']])

    def test_cjk_rolling_lines_keep_new_sentence_and_real_repetitions_after_pause(self):
        text='''WEBVTT

00:00:26.640 --> 00:00:28.910
我<00:00:27.064><c>很</c><00:00:27.488><c>想知道</c>

00:00:28.910 --> 00:00:28.920
我很想知道

00:00:28.920 --> 00:00:31.750
我很想知道
你<00:00:29.173><c>理解</c><00:00:29.426><c>多少。</c>

00:00:31.750 --> 00:00:31.760
你理解多少。

00:00:40.000 --> 00:00:42.000
你理解多少。
'''
        self.assertEqual(parse_vtt(text,'YouTube 自动字幕'),[
            [26640,28920,'我很想知道','','YouTube 自动字幕'],
            [28920,31760,'你理解多少。','','YouTube 自动字幕'],
            [40000,42000,'你理解多少。','','YouTube 自动字幕'],
        ])

    def test_space_only_display_line_keeps_first_caption(self):
        text="WEBVTT\n\n00:00:00.300 --> 00:00:03.490 align:start position:0%\n \nMy<00:00:00.600><c> mom's</c><00:00:01.700><c> salary</c>\n\n00:00:03.490 --> 00:00:03.500 align:start position:0%\nMy mom's salary\n \n"
        self.assertEqual(parse_vtt(text,'YouTube 自动字幕'),[[300,3500,"My mom's salary",'', 'YouTube 自动字幕']])

    def test_authored_lines_entities_and_repetition_after_gap(self):
        text='WEBVTT\n\n00:00:00.000 --> 00:00:01.000\n<c>Hello &amp; welcome.</c>\nSecond line.\n\n00:00:05.000 --> 00:00:06.000\n<c>Hello &amp; welcome.</c>\nSecond line.\n'
        for source in ['作者字幕','YouTube 自动字幕']:
            cues=parse_vtt(text,source)
            self.assertEqual([c[2] for c in cues],['Hello & welcome. Second line.']*2)
            self.assertEqual([c[:2] for c in cues],[[0,1000],[5000,6000]])

    def test_youtube_word_timestamps_and_rolling_lines(self):
        text='''WEBVTT

00:00:03.490 --> 00:00:03.500 align:start position:0%
My mom's salary

00:00:03.500 --> 00:00:08.590 align:start position:0%
My mom's salary
was<00:00:04.099><c> much</c><00:00:05.300><c> lower.</c>

00:00:08.590 --> 00:00:08.600 align:start position:0%
was much lower.

00:00:08.600 --> 00:00:11.990 align:start position:0%
was much lower.
My<00:00:08.899><c> dad's</c><00:00:10.100><c> salary.</c>
'''
        cues=parse_vtt(text,'YouTube 自动字幕')
        self.assertEqual([c[2] for c in cues],["My mom's salary",'was much lower.',"My dad's salary."])
        self.assertTrue(all('<' not in c[2] for c in cues))
        self.assertTrue(all(a[1]<=b[0] for a,b in zip(cues,cues[1:])))

if __name__=='__main__':
    unittest.main()
