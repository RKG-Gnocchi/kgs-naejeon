/* 운영실(index.html)과 똑같은 규칙의 도우미들. 웹 쪽을 바꾸면 여기도 맞출 것. */
import { readFileSync } from 'node:fs';

export const LINES = ['탑', '정글', '미드', '원딜', '서폿'];
export const LINES_ALL = LINES.concat(['전라인']);
export const HOURS = ['20', '21', '22', '23'];
export const MODES = { '1': '단판', '3': '3판 2선승', '5': '5판 3선승', any: '상관없음' };
export const PEERS = { y: '피어리스', n: '일반', any: '상관없음' };

/* index.html: b64e / b64d (base64url JSON) */
export const b64e = o => Buffer.from(JSON.stringify(o), 'utf8').toString('base64url');
export const b64d = t => JSON.parse(Buffer.from(t, 'base64url').toString('utf8'));

/* index.html: nid / sgHash / psuId */
export const nid = s => String(s || '').replace(/\s+/g, '').toLowerCase();
export const sgHash = s => { let h = 5381; for (const c of s) h = (h * 33 + c.codePointAt(0)) >>> 0; return h.toString(36); };
export const psuId = o => 'c-' + sgHash(nid(o.g) || nid(o.n));

/* index.html: hClean / hName / r2Clean / sgLines */
export const hClean = v => {
  const a = String(v || '').split('|');
  if (a.includes('any')) return 'any';
  const r = HOURS.filter(x => a.includes(x));
  return r.length === HOURS.length ? 'any' : r.join('|');
};
export const hName = h => { const c = hClean(h); return !c || c === 'any' ? '상관없음' : '오후 ' + c.split('|').map(x => (x - 12) + '시').join('·'); };
export const r2Clean = (r2, r1) => {
  if (r1 === '전라인') return '';
  const a = [...new Set(String(r2 || '').split('|'))].filter(x => LINES_ALL.includes(x) && x !== r1);
  return a.includes('전라인') ? '전라인' : a.join('|');
};
export const sgLines = s => [s.r1, s.r2].filter(Boolean).join('|');

/* "21,22" / "9시 10시" / "상관없음" → "21|22" / "any" */
export function parseHours(txt) {
  const s = String(txt || '').trim();
  if (!s || /상관|any|아무/.test(s)) return 'any';
  const out = [];
  for (const m of s.matchAll(/\d+/g)) { let h = +m[0]; if (h < 12) h += 12; if (HOURS.includes(String(h))) out.push(String(h)); }
  return hClean(out.join('|'));
}
/* "미드,서폿" → "미드|서폿" (주 라인 빼고) */
export const parseLines = (txt, r1) => r2Clean(String(txt || '').split(/[\s,|/·]+/).filter(Boolean).join('|'), r1);

/* 기사단원 명단(pub/snap 의 bp) — index.html bdPool */
export const pool = snap => ((snap && snap.bp) || []).map(x => ({ n: String(x[0] || ''), t: String(x[1] || ''), r: String(x[2] || ''), g: String(x[8] || '') })).filter(p => p.n);
export const tagOf = g => String(g || '').split('#')[1] || '';

/* ---------- 접수함(inbox)에 넣을 글: 공개 화면과 같은 형식 ---------- */
/* index.html suCode */
export function suText(o, su) {
  const title = (su && su.title) || '다음 내전';
  const head = '[내전 신청] ' + title + '\n이름: ' + o.n + (o.g ? ' (' + o.g + ')' : '') +
    (o.map === 'aram' ? ' · 게임: 칼바람' : (o.map === 'ext' ? ' · 게임: 외전' : '') + ' · 라인: ' + sgLines(o)) +
    (o.t ? ' · 티어: ' + o.t : '') + ' · 시간: ' + hName(o.h) + ' · 방식: ' + (MODES[o.m] || '상관없음') +
    (o.p && o.m !== '1' ? ' (' + (PEERS[o.p] || '상관없음') + ')' : '') + (o.f ? ' · 라인 고정' : '') +
    (o.dm === 'cap' ? ' · 팀장 팀뽑기' : '') + (o.memo ? '\n메모: ' + o.memo : '');
  return head + '\n#S1:' + b64e({
    v: 1, ev: su.ev, n: o.n, g: o.g, t: o.t, ...(o.pl ? { pl: o.pl } : {}), ...(o.dm === 'cap' ? { dm: 'cap' } : {}),
    ...(o.map === 'aram' || o.map === 'ext' ? { map: o.map } : {}), r1: o.r1, r2: o.r2, h: o.h, m: o.m, p: o.p || '',
    f: o.f ? 1 : 0, memo: o.memo || '', k: o.k, at: o.at
  });
}
/* index.html cxCode */
export function cxText(o, su) {
  return '[내전 신청 취소] ' + ((su && su.title) || '다음 내전') + '\n이름: ' + o.n + (o.g ? ' (' + o.g + ')' : '') +
    '\n#C1:' + b64e({ v: 1, ev: su.ev, n: o.n, g: o.g || '', k: o.k, at: o.at });
}
/* index.html ttCheck: 대표 칭호(k 가 비면 내리기) */
export function repText(o, label) {
  return '[대표 칭호] ' + o.n + ' → ' + (label || '내리기') + '\n#T1:' + b64e({ v: 1, n: o.n, k: o.k || '', tag: o.tag, at: o.at });
}
/* index.html psuPut: 신청자 목록에 바로 보이게 하는 pubsu 한 줄 */
export function psuEntry(o, su) {
  if (o.cancel) return { ev: su.ev, n: o.n, x: 1, at: o.at };
  return {
    ev: su.ev, ...(o.map === 'aram' || o.map === 'ext' ? { map: o.map } : {}), n: String(o.n).slice(0, 20),
    l: o.map === 'aram' ? '' : sgLines({ r1: o.r1, r2: r2Clean(o.r2, o.r1) }), t: String(o.t || '').slice(0, 20),
    h: hClean(o.h) || 'any', m: MODES[o.m] ? o.m : 'any', p: PEERS[o.p] ? o.p : 'any', f: o.f ? 1 : 0,
    ...(o.dm === 'cap' ? { dm: 'cap' } : {}), at: o.at
  };
}

/* ---------- 칭호: TTD 카탈로그는 index.html 에서 그대로 읽는다(인덱스 = ID) ---------- */
export function loadTTD(file) {
  const src = readFileSync(file, 'utf8');
  const i = src.indexOf('var TTD=[');
  if (i < 0) throw new Error('index.html 에서 TTD 를 찾지 못했어요');
  let d = 0, j = i + 8, q = null;
  for (; j < src.length; j++) {
    const c = src[j];
    if (q) { if (c === '\\') j++; else if (c === q) q = null; continue; }
    if (c === "'" || c === '"' || c === '`') q = c;
    else if (c === '[') d++;
    else if (c === ']' && --d === 0) break;
  }
  return Function('"use strict";return ' + src.slice(i + 8, j + 1))();
}
/* index.html ttKey / ttName */
export const ttKey = e => e[2] != null ? e[0] + ':' + e[2] : String(e[0]);
export const ttName = (e, TTD) => e[0] === 19 ? e[2] + ' 장인' : e[0] === 99 ? e[2] : ((TTD[e[0]] || [])[0] || '칭호 ' + e[0]);

/* ---------- 팀 보기: pub/snap rooms[].pick.L = [A이름,…,…,…,B이름,…] (라인 순서 탑·정글·미드·원딜·서폿) ---------- */
export function roomText(r) {
  const L = (r.pick && r.pick.L) || [];
  const A = L.map(x => String(x[0] || '').trim()), B = L.map(x => String(x[4] || '').trim());
  const lane = i => r.map === 'aram' ? '' : (LINES[i] || '') + ' ';
  const col = T => T.map((n, i) => lane(i) + (n || '-')).join('\n') || '-';
  const game = r.map === 'aram' ? '칼바람' : r.map === 'ext' ? '외전' : '협곡';
  const head = '**' + (r.n || '내전') + '** · ' + game + ' · ' + (MODES[String(r.mode || 1)] || r.mode + '판') + (r.end ? ' · 끝남' : '');
  return { head, A: col(A), B: B.some(Boolean) ? col(B) : null };
}
