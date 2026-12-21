from urllib.parse import urlsplit

import httpx

from ..db import secret, settings


NETWORK_PREFERENCES = "network_preferences"
PROXY_KEYS = {"text_model": "text_model_proxy_url", "bailian": "bailian_proxy_url", "youtube": "youtube_proxy_url"}


def proxy_address(url):
    parsed = urlsplit(url)
    if (parsed.scheme not in {"http", "https", "socks5", "socks5h"}
            or not parsed.hostname or not parsed.port or parsed.path not in {"", "/"}
            or "?" in url or "#" in url or any(char.isspace() for char in url)):
        raise ValueError("Invalid proxy URL")
    httpx.Proxy(url)
    return f"{parsed.scheme}://{parsed.netloc.rsplit('@', 1)[-1]}"


def proxy_options(service):
    mode = settings(NETWORK_PREFERENCES).get(service, "system")
    if mode == "direct":
        return {"trust_env": False}
    if mode == "custom":
        url = secret(PROXY_KEYS[service])
        if not url:
            raise ValueError("Missing proxy URL")
        return {"proxy": url}
    return {}


def youtube_proxy_args():
    options = proxy_options("youtube")
    if "proxy" in options:
        return ["--proxy", options["proxy"]]
    if options.get("trust_env") is False:
        return ["--proxy", ""]
    return []
