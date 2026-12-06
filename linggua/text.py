from html.parser import HTMLParser

class PlainText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, value):
        self.parts.append(value)

def plain(html):
    parser = PlainText()
    parser.feed(html or "")
    return " ".join(" ".join(parser.parts).split())


from urllib.parse import urlsplit

def safe_url(value):
    try:
        url = urlsplit(value)
        return url.scheme in {"http","https"} and bool(url.hostname) and not url.username
    except ValueError:
        return False
