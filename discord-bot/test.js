import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as L from './lib.js';

/* index.html 의 브라우저용 b64e/b64d 와 결과가 같아야 운영진 화면이 읽는다 */
const webB64e = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const webB64d = t => { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; return JSON.parse(decodeURIComponent(escape(atob(t)))); };
const su = { ev: 'emxtyi3hz', title: '' };

test('인코딩이 웹과 같음', () => {
  const o = { n: '뇨끼 테스트', r1: '서폿', memo: '한글?/+' };
  assert.equal(L.b64e(o), webB64e(o));
  assert.deepEqual(webB64d(L.b64e(o)), o);
});

test('#S1 신청 글을 웹 방식으로 읽을 수 있음', () => {
  const o = { n: '뇨끼', g: '뇨끼#KR1', t: '플래티넘2', pl: '뇨끼', map: '', r1: '서폿', r2: L.parseLines('미드, 서폿,전라인', '서폿'), h: L.parseHours('9시,10시'), m: '3', p: 'y', f: 1, dm: 'cap', memo: '', k: 'dcabc', at: 1 };
  assert.equal(o.r2, '전라인'); assert.equal(o.h, '21|22');
  const txt = L.suText(o, su), m = txt.match(/#S1:[A-Za-z0-9_-]+/g);
  assert.equal(m.length, 1);
  const d = webB64d(m[0].slice(4));
  assert.equal(d.ev, su.ev); assert.equal(d.n, '뇨끼'); assert.equal(d.r1, '서폿'); assert.equal(d.dm, 'cap');
  assert.match(txt, /시간: 오후 9시·10시 · 방식: 3판 2선승 \(피어리스\)/);
});

test('#C1, #T1 형식', () => {
  const c = webB64d(L.cxText({ n: 'a', g: 'a#1', k: 'k', at: 2 }, su).match(/#C1:([A-Za-z0-9_-]+)/)[1]);
  assert.deepEqual(c, { v: 1, ev: su.ev, n: 'a', g: 'a#1', k: 'k', at: 2 });
  const t = webB64d(L.repText({ n: 'a', k: '25', tag: 'KR1', at: 3 }, 'x').match(/#T1:([A-Za-z0-9_-]+)/)[1]);
  assert.deepEqual(t, { v: 1, n: 'a', k: '25', tag: 'KR1', at: 3 });
});

test('pubsu 문서 ID 가 규칙(c-[0-9a-z]{1,16})에 맞음', () => {
  assert.match(L.psuId({ n: '뇨끼', g: '뇨끼#KR1' }), /^c-[0-9a-z]{1,16}$/);
});

test('TTD 를 index.html 에서 읽음', () => {
  const T = L.loadTTD(fileURLToPath(new URL('../index.html', import.meta.url)));
  assert.ok(T.length > 50); assert.equal(T[0][0], '첫 발걸음');
  assert.equal(L.ttName([99, '설명', '전용칭호'], T), '전용칭호');
  assert.equal(L.ttKey([19, '', '갈리오']), '19:갈리오');
});

test('팀 보기', () => {
  const r = L.roomText({ n: '12/19 내전', mode: 1, pick: { L: [['A1', 0, 0, 0, 'B1'], ['A2', 0, 0, 0, 'B2']] } });
  assert.equal(r.A, '탑 A1\n정글 A2'); assert.equal(r.B, '탑 B1\n정글 B2');
});
