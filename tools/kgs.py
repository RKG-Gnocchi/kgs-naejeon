"""index.html 고치기 도우미 (파이썬). 모든 바꾸기가 성공해야만 파일에 씀.

    import sys; sys.path.insert(0,'tools'); from kgs import Site
    s = Site()                                  # index.html 읽기
    s.rep('찾을 문자열', '바꿀 문자열')          # 정확히 1번 있어야 함(아니면 오류, 파일 안 바뀜)
    s.rep_all('찾을', '바꿀', n=2)               # 정확히 n번
    with s.rel() as r: r.rep('…', '…')          # 기록실 iframe(REL_T) 안 고치기
    s.patch('🆕 <b>무엇</b>: 설명', md='🆕 **무엇**: 설명')   # 패치 노트 두 곳(PATCH·패치노트.md)에 오늘 버전으로 추가
    s.patch('🛡️ 운영진 전용 …', public=False)   # 패치노트.md 에만
    s.save()                                    # 여기서만 파일에 씀
"""
import json, os, re, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = os.path.join(ROOT, 'index.html'); MD = os.path.join(ROOT, '패치노트.md')

def _enc(o): return json.dumps(o, ensure_ascii=False).replace('<', '\\u003c')

class _Rel:
    def __init__(self, site): self.site = site
    def __enter__(self):
        S = self.site.S; self.i = S.index('const REL_T=') + len('const REL_T=')
        self.t, self.e = json.JSONDecoder().raw_decode(S[self.i:]); return self
    def rep(self, a, b, n=1):
        c = self.t.count(a)
        if c != n: raise AssertionError(f'REL_T 안에 {c}번 있음(기대 {n}): {a[:80]!r}')
        self.t = self.t.replace(a, b)
    def __exit__(self, et, *_):
        if et is None: S = self.site.S; self.site.S = S[:self.i] + _enc(self.t) + S[self.i + self.e:]

class Site:
    def __init__(self):
        self.S = open(P, encoding='utf-8').read(); self.md = open(MD, encoding='utf-8').read(); self._md0 = self.md
    def rep(self, a, b): self.rep_all(a, b, 1)
    def rep_all(self, a, b, n):
        c = self.S.count(a)
        if c != n: raise AssertionError(f'{c}번 있음(기대 {n}): {a[:80]!r}')
        self.S = self.S.replace(a, b)
    def rel(self): return _Rel(self)
    def has(self, a): return self.S.count(a)
    def patch(self, html, md=None, public=True, title=''):
        """오늘(한국 시각) 버전에 항목 추가. 오늘 버전이 없으면 새 버전(v1.N+1)을 맨 앞에 만듦."""
        k = datetime.datetime.utcnow() + datetime.timedelta(hours=9); day = f'{k.month}/{k.day}'
        md = md or re.sub(r'<b>(.*?)</b>', r'**\1**', re.sub(r'<(?!/?b>)[^>]+>', '', html))
        k0 = 'const PATCH='; i = self.S.index(k0) + len(k0); arr, e = json.JSONDecoder().raw_decode(self.S[i:])
        if arr and day in arr[0][1]:
            if public: arr[0][3].append(html)
            ver = arr[0][0]
        else:
            m = re.match(r'v(\d+)\.(\d+)', arr[0][0]); ver = f'v{m.group(1)}.{int(m.group(2)) + 1}'
            if public: arr.insert(0, [ver, day, title, [html]])   # 운영진 전용뿐이면 공개 화면에 빈 버전을 만들지 않음
            if not re.search(r'^## ' + re.escape(ver) + r' ', self.md, re.M): self.md = self.md.replace('\n---\n', f'\n---\n\n## {ver} — {day}\n**{title}**\n', 1) if title else self.md.replace('\n---\n', f'\n---\n\n## {ver} — {day}\n', 1)
        self.S = self.S[:i] + _enc(arr) + self.S[i + e:]
        h = re.search(r'^## ' + re.escape(ver) + r' .*$', self.md, re.M)
        if not h: raise AssertionError(f'패치노트.md 에 {ver} 제목이 없음')
        nxt = self.md.find('\n## ', h.end()); nxt = len(self.md) if nxt < 0 else nxt
        body = self.md[h.end():nxt].rstrip('\n'); self.md = self.md[:h.end()] + body + '\n- ' + md + '\n\n' + self.md[nxt:].lstrip('\n')
    def save(self):
        open(P, 'w', encoding='utf-8').write(self.S)
        if self.md != self._md0: open(MD, 'w', encoding='utf-8').write(self.md)
        print('저장했어요: index.html' + (' · 패치노트.md' if self.md != self._md0 else ''))
