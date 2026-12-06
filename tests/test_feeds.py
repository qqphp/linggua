import tempfile
import unittest
from datetime import date
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from linggua.app import create_app
from linggua.db import cache, storage_context
from linggua.integrations import feeds


class FeedTests(unittest.TestCase):
    def fetch(self, source, xml):
        client = httpx.Client
        transport = httpx.MockTransport(lambda request: httpx.Response(200, text=xml))
        with patch.object(feeds.httpx, 'Client', side_effect=lambda **kwargs: client(transport=transport, **kwargs)):
            return feeds.feed(source)

    def test_rss_uses_entire_body_not_description(self):
        tail = 'Last paragraph, retained in full.'
        body = '<p>First &amp; second.</p><p>' + 'English words. ' * 3500 + '</p><p>' + tail + '</p>'
        xml = f'''<rss xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item>
            <title>Full article</title><link>https://example.org/full</link><pubDate>today</pubDate>
            <description>Short teaser</description><content:encoded><![CDATA[{body}]]></content:encoded>
            </item><item><title>Only a teaser</title><link>https://example.org/teaser</link>
            <description>Do not treat this as a full article.</description></item></channel></rss>'''
        for source in ('nasa', 'freecodecamp'):
            with self.subTest(source=source):
                items = self.fetch(source, xml)
                self.assertEqual(len(items), 1)
                self.assertTrue(items[0]['summary'].startswith('First & second.\n'))
                self.assertTrue(items[0]['summary'].endswith(tail))
                self.assertGreater(len(items[0]['summary']), 40000)
                self.assertNotIn('Short teaser', items[0]['summary'])

    def test_atom_keeps_body_author_and_alternate_link(self):
        xml = '''<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Research &amp; news</title>
            <link rel="self" href="https://example.org/api"/><link href="https://example.org/news"/>
            <author><name>Jane Smith</name></author><published>2026-12-06T01:00:00Z</published>
            <summary>Teaser</summary><content type="html">&lt;p&gt;First.&lt;/p&gt;&lt;p&gt;Last.&lt;/p&gt;</content>
            </entry></feed>'''
        item = self.fetch('conversation', xml)[0]
        self.assertEqual(item['summary'], 'First.\nLast.')
        self.assertEqual(item['author'], 'Jane Smith')
        self.assertEqual(item['url'], 'https://example.org/news')

    def test_excerpt_feeds_are_rejected(self):
        for body in ('', '<p>Teaser.</p><a href="https://example.org">Read full article</a>'):
            xml = f'''<rss xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><item>
                <title>Excerpt</title><link>https://example.org</link><description>Summary</description>
                <content:encoded><![CDATA[{body}]]></content:encoded></item></channel></rss>'''
            with self.assertRaises(ValueError):
                self.fetch('nasa', xml)

    def test_old_summary_cache_is_ignored_and_full_snapshot_survives_failure(self):
        article = {'title':'Full', 'url':'https://example.org', 'summary':'First.\nLast.', 'date':'today'}
        with tempfile.TemporaryDirectory() as directory, TestClient(create_app(directory, start_worker=False)) as client:
            with storage_context(directory):
                cache('feed:nasa', [{'title':'Old summary'}])
            with patch.object(feeds, 'feed', side_effect=ValueError):
                self.assertEqual(client.get('/api/discover/nasa').json()['data'], [])
            with patch.object(feeds, 'feed', return_value=[article]):
                fresh = client.get('/api/discover/nasa?refresh=true').json()
            with patch.object(feeds, 'feed', side_effect=ValueError):
                fallback = client.get('/api/discover/nasa?refresh=true').json()
                snapshot = client.get('/api/discover/nasa?day='+date.today().isoformat()).json()
            self.assertEqual(fresh['data'], fallback['data'])
            self.assertEqual(fresh['saved'], fallback['saved'])
            self.assertEqual(snapshot['data'], fresh['data'])
            self.assertIn('warning', fallback)
            for source in ('wiki', 'hn'):
                self.assertEqual(client.get('/api/discover/'+source).status_code, 422)


if __name__ == '__main__':
    unittest.main()
