import concurrent.futures
import xml.etree.ElementTree as ET
import httpx
from datetime import datetime, timedelta, timezone
from urllib.parse import quote
from ..text import plain, safe_url
from ..db import cache, cached

HN = "https://hacker-news.firebaseio.com/v0"
UA = {"User-Agent":"Linggua/1.0 (personal English learning; local application)"}
HN_RANKINGS={"top":"topstories","best":"beststories","new":"newstories","ask":"askstories","show":"showstories"}
def feed(source, ranking="top", day=None):
    with httpx.Client(timeout=12,headers=UA) as client:
        def get(url, params=None):
            return client.get(url,params=params).raise_for_status()

        if source == "nasa":
            xml = ET.fromstring(get("https://www.nasa.gov/news-release/feed/").content)
            items = [{"title": item.findtext("title",""),"url":item.findtext("link",""),
                      "summary":plain(item.findtext("description","")),"date":item.findtext("pubDate","")}
                     for item in xml.findall("./channel/item")[:15]]
        elif source == "hn":
            ids = get(f"{HN}/{HN_RANKINGS[ranking]}.json").json()[:18]
            def story(item_id):
                try:
                    item = get(f"{HN}/item/{item_id}.json").json()
                    when = datetime.fromtimestamp(item["time"],timezone.utc).date().isoformat()
                    return {"title":item["title"],"url":item.get("url") or f"https://news.ycombinator.com/item?id={item_id}",
                            "summary":plain(item.get("text","")),"date":when,
                            "score":item.get("score",0),"comments":item.get("descendants",0),"author":item.get("by",""),
                            "rank_date":datetime.now(timezone.utc).date().isoformat()}
                except (ValueError,KeyError,TypeError,httpx.HTTPError):
                    return None
            with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
                items = [item for item in pool.map(story,ids) if item]
        else:
            articles = []
            wanted = [day] if day else [datetime.now(timezone.utc).date()-timedelta(days=i) for i in range(1,5)]
            for day in wanted:
                date_path = day.strftime("%Y/%m/%d")
                response = client.get(f"https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia.org/all-access/{date_path}")
                if response.status_code != 404:
                    articles = response.raise_for_status().json()["items"][0]["articles"]
                    break
            names = [row["article"] for row in articles if ":" not in row["article"] and row["article"] != "Main_Page"][:16]
            extracts = get("https://en.wikipedia.org/w/api.php",{"action":"query","format":"json","formatversion":2,
                           "prop":"extracts","exintro":1,"explaintext":1,"exsentences":3,
                           "exlimit":len(names),"titles":"|".join(names)}).json()["query"]["pages"] if names else []
            lookup = {page["title"]:page.get("extract","") for page in extracts}
            items = [{"title":name.replace("_"," "),"url":"https://en.wikipedia.org/wiki/"+quote(name),
                      "summary":lookup.get(name.replace("_"," "),""),"date":day.isoformat()} for name in names]
    items = [item for item in items if item["title"] and safe_url(item["url"])]
    if not items:
        raise ValueError("来源未返回可用内容")
    return items


def discover(source, refresh, ranking="top", day=None):
    key = "feed:" + source + (":"+ranking if source=="hn" and ranking!="top" else "")
    snapshot = key + ":" + day.isoformat() if day else key
    old = cached(snapshot)
    if old and (not refresh or day):
        return old
    if day and source!="wiki":
        return {"data":[],"saved":"","warning":"这一天没有已保存的榜单快照。"}
    try:
        items = feed(source) if ranking=="top" and not day else feed(source,ranking,day)
        saved = cache(snapshot,items)
        if not day:
            rank_day = items[0]["date"] if source=="wiki" else datetime.now().date().isoformat()
            cache(key+":"+rank_day,items)
        return saved
    except httpx.HTTPStatusError as exc:
        warning = ("英文维基百科暂时拒绝了此网络的请求（403）。可以打开来源网站查看。"
                   if source=="wiki" and exc.response.status_code==403 else "刷新失败，请检查网络后重试。")
        return {**(old or {"data":[],"saved":""}),"warning":warning}
    except (httpx.HTTPError, ValueError, KeyError, TypeError, ET.ParseError):
        return {**(old or {"data":[],"saved":""}),"warning":"刷新失败，请检查网络后重试。"}
