import unittest
from linggua.media import parse_vtt

class CaptionTests(unittest.TestCase):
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
