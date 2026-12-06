import re
import xml.etree.ElementTree as ET
from datetime import datetime

import httpx

from ..text import plain, safe_url
from ..db import cache, cached

UA = {"User-Agent":"Linggua/1.0 (personal English learning; local application)"}
SOURCES = {
    "nasa": "https://www.nasa.gov/news-release/feed/",
    "conversation": "https://theconversation.com/us/articles.atom",
    "freecodecamp": "https://www.freecodecamp.org/news/rss/",
}
ATOM = "{http://www.w3.org/2005/Atom}"
CONTENT = "{http://purl.org/rss/1.0/modules/content/}encoded"


def article_text(html):
    html = re.sub(r"<(script|style)\b[^>]*>.*?</\1\s*>", "", html, flags=re.I | re.S)
    html = re.sub(r"</?(?:p|div|h[1-6]|li|blockquote|pre|br|tr|figcaption)\b[^>]*>", "\n", html, flags=re.I)
    return "\n".join(text for line in html.splitlines() if (text := plain(line)))


def feed(source):
    with httpx.Client(timeout=20, headers=UA, follow_redirects=True) as client:
        root = ET.fromstring(client.get(SOURCES[source]).raise_for_status().content)
    atom = root.tag == ATOM + "feed"
    entries = root.findall(ATOM + "entry" if atom else "./channel/item")
    items = []
    for item in entries[:15]:
        body = item.findtext(ATOM + "content" if atom else CONTENT, "")
        # shortcut: these sources publish full feed bodies; reject excerpt links if their feed policy changes.
        if not body or re.search(r">\s*(?:Read (?:the )?full article|Continue reading)\s*(?:[.…]+)?\s*</a>", body, re.I):
            continue
        text = article_text(body)
        if atom:
            url = next((link.get("href", "") for link in item.findall(ATOM + "link")
                        if link.get("rel", "alternate") == "alternate"), "")
            title = item.findtext(ATOM + "title", "")
            date = item.findtext(ATOM + "published", "") or item.findtext(ATOM + "updated", "")
            author = item.findtext(ATOM + "author/" + ATOM + "name", "")
        else:
            url = item.findtext("link", "")
            title = item.findtext("title", "")
            date = item.findtext("pubDate", "")
            author = item.findtext("{http://purl.org/dc/elements/1.1/}creator", "")
        if title and text and safe_url(url):
            items.append({"title":plain(title), "url":url, "summary":text, "date":date, "author":author})
    if not items:
        raise ValueError("来源未返回完整正文")
    return items


def discover(source, refresh, day=None):
    key = "feed:full:v1:" + source
    snapshot = key + ":" + day.isoformat() if day else key
    old = cached(snapshot)
    if old and (not refresh or day):
        return old
    if day:
        return {"data":[],"saved":"","warning":"这一天没有已保存的全文快照。"}
    try:
        items = feed(source)
        saved = cache(snapshot,items)
        cache(key+":"+datetime.now().date().isoformat(),items)
        return saved
    except (httpx.HTTPError, ValueError, KeyError, TypeError, ET.ParseError):
        return {**(old or {"data":[],"saved":""}),"warning":"完整正文获取失败，请稍后重试。"}
