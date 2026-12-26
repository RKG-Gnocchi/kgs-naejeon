"""실제 공개 저장본(pub/snap)을 받아 index.html 에 넣은 공개 화면을 만든다.
python3 tests/site/live.py  →  tests/site/out/index-live.html , tests/site/out/live.json"""
import json, os, urllib.request
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'tests', 'site', 'out'); os.makedirs(OUT, exist_ok=True)
URL = 'https://firestore.googleapis.com/v1/projects/rkg-lol/databases/(default)/documents/pub/snap'
j = json.load(urllib.request.urlopen(URL))['fields']['j']['stringValue']
open(os.path.join(OUT, 'live.json'), 'w').write(j)
S = open(os.path.join(ROOT, 'index.html')).read()
k = 'const SNAP=(()=>{const F='; i = S.index(k) + len(k); _, e = json.JSONDecoder().raw_decode(S[i:])
open(os.path.join(OUT, 'index-live.html'), 'w').write(S[:i] + j.replace('<', '\\u003c') + S[i + e:])
print('공개 저장본', json.loads(j).get('at'), '→', os.path.join(OUT, 'index-live.html'))
