"""Check catalog HTTPS citations only. Use a local cache to avoid repeated requests."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urldefrag, urlsplit
import html
import json
import re
import time
import threading
import sys
from urllib.request import Request, urlopen
from urllib.error import HTTPError

root = Path(__file__).resolve().parents[1]
dest = root / 'artifacts' / 'citations.json'
dest.parent.mkdir(exist_ok=True)
cache = json.loads(dest.read_text(encoding='utf8')) if dest.exists() else {}
urls = set()
for filename in (root / 'src/data').rglob('*.ts'):
    for item in re.findall(r"""['"](https://[^'"\s]+)['"]""",filename.read_text(encoding='utf-8')):
        urls.add(urldefrag(item)[0])
locks={urlsplit(url).hostname:threading.Lock() for url in urls}
def check(url):
    h=urlsplit(url).hostname
    with locks[h]:
        if '--refresh' not in sys.argv and url in cache and cache[url]['status'] in (200,203,403):
            return
        try:
            req = Request(url, headers={'User-Agent':'FORMA citation validation / 1.0','Accept':'text/html, application/pdf'})
            with urlopen(req,timeout=15) as response:
                page=response.read(90000)
                match=re.search(rb'<title[^>]*>(.*?)</title>',page,re.S|re.I)
                title=html.unescape(match[1].decode('utf8',errors='ignore').strip()) if match else ''
                cache[url]={'status':response.status,'title':re.sub(r'\s+',' ',title)[:220], 'url':response.url}
        except HTTPError as e:
            cache[url]={'status':e.code}
        except Exception as e:
            cache[url]={'status':str(e)[:90]}
        time.sleep(0.55)
with ThreadPoolExecutor(max_workers=5) as pool:
    list(pool.map(check, sorted(urls)))
dest.write_text(json.dumps(cache,ensure_ascii=False,indent=2),encoding='utf8')
print('URLs:',len(urls),'HTTPS 200:',sum(cache[url]['status']==200 for url in urls))
for url in sorted(urls):
    if cache[url]['status']!=200: print(cache[url]['status'],url)
