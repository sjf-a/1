"""从维基共享资源下载指定文件（按标题），保存缩略图与许可信息。
用法：python fetch_commons.py <输出目录> <宽度> <标题1> [标题2 ...]
"""
import json
import os
import re
import sys
import urllib.parse
import urllib.request

UA = 'SolarSystemSimulatorBuild/1.0 (local educational build; no contact)'
out_dir, width = sys.argv[1], int(sys.argv[2])
titles = sys.argv[3:]
os.makedirs(out_dir, exist_ok=True)


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


q = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({
    'action': 'query', 'titles': '|'.join(titles), 'prop': 'imageinfo',
    'iiprop': 'url|size|mime|extmetadata', 'iiurlwidth': width, 'format': 'json',
})
data = json.loads(get(q))
for page in data['query']['pages'].values():
    if 'imageinfo' not in page:
        print('MISSING', page.get('title'))
        continue
    ii = page['imageinfo'][0]
    name = re.sub(r'[^A-Za-z0-9._-]', '_', page['title'].replace('File:', ''))
    path = os.path.join(out_dir, name)
    if not os.path.exists(path):
        with open(path, 'wb') as f:
            f.write(get(ii['thumburl']))
    em = ii.get('extmetadata', {})
    clean = lambda s: re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', '', s or '')).strip()
    print(name, ii['thumbwidth'], ii['thumbheight'], '|', clean(em.get('LicenseShortName', {}).get('value')),
          '|', clean(em.get('Artist', {}).get('value')), '|', clean(em.get('Credit', {}).get('value'))[:160])
