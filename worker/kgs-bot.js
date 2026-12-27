/* 기사단 내전 디스코드 봇 서버 (Cloudflare Worker)
 * - 디스코드 [내 팀 보기] 버튼 · /내팀 명령어 → 누른 사람에게만 보이는 답장(ephemeral)
 * - /등록 이름 태그 → 사이트 이름 연결 신청(운영진 승인), /등록해제, /내정보. 이름은 기사단원 명단에서 자동완성
 * - /신청 라인 시간 방식 … → 사이트 신청과 같은 #S1 코드로 접수함(inbox) + 실시간 목록(pubsu), /신청취소 → #C1 (연결된 사람만)
 * - /결과 승리팀 [방] (내전 관리자 역할 DC_STAFF_ROLE 또는 서버 관리 권한) → #R1 결과 코드(챔피언 없이 승패만) → 운영진 화면이 기록
 * - /음성 (내전 관리자) → 최근 확정 방마다 [🔊 팀 음성방으로][대기실로] 버튼(나에게만). 운영진 채널 글의 같은 버튼(vc:t:방 / vc:l:방)도 여기서 처리
 * - /칭호 [이름] → 받은 칭호 목록, /칭호달기 칭호 → #T1 대표 칭호 신청(운영진 화면이 처리 → 디스코드 닉네임 "이름 [칭호]")
 * - 디스코드 계정 ↔ 사이트 이름 연결은 Firestore dclink/dc_<디스코드ID> 의 a(운영진이 승인한 이름)
 * - 팀은 Firestore rooms 의 pick(L: [블루 이름, …, 레드 이름] 줄) 에서 찾음 (알림 서버 push.gs 와 같은 방식)
 * - GET /login : 디스코드 로그인 돌아오는 곳(Redirect). 서버 멤버인지 확인 → Firebase 로그인 토큰을 만들어 사이트로(#dctok=)
 * - POST /api  : 알림 서버(Apps Script)의 디스코드 API 대리 호출(구글 서버에서 디스코드로 직접 보내면 403 40333 으로 막혀서). 헤더 x-key = DC_KEY
 * 설정(Cloudflare → kgs-bot → 설정 → 변수 및 비밀):
 *   DC_PUBLIC_KEY (텍스트) = 디스코드 개발자 포털 General Information 의 PUBLIC KEY
 *   FB_SA        (비밀)   = Firebase 서비스 계정 JSON 전체
 *   DC_BOT       (비밀)   = 디스코드 Bot Token
 *   DC_SECRET    (비밀)   = 디스코드 OAuth2 Client Secret
 *   DC_KEY       (비밀)   = 알림 서버와 같이 쓰는 아무 긴 문자열(Apps Script 속성 DC_KEY 와 같게)
 *   DC_STAFF_ROLE (텍스트) = /결과 를 쓸 수 있는 디스코드 역할 ID(예: 내전 관리자). 여러 개면 쉼표
 * 디스코드 개발자 포털 → General Information → INTERACTIONS ENDPOINT URL 에 이 Worker 주소를 넣음 */
const SITE = 'https://rkg-gnocchi.github.io/kgs-naejeon/';
const PROJECT = 'rkg-lol';
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/`;
const LN = ['탑', '정글', '미드', '원딜', '서폿'];
const DC_APP = '1583853604119519372', DC_GUILD = '993447947733835776', DC_API = 'https://discord.com/api/v10';
const UA = 'DiscordBot (https://rkg-gnocchi.github.io/kgs-naejeon, 1)';

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (req.method === 'GET' && url.pathname === '/login') return login(url, env);
    if (req.method === 'POST' && url.pathname === '/api') return api(req, env);
    if (req.method !== 'POST') return new Response('기사단 내전 봇 서버가 켜져 있어요.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const sig = req.headers.get('x-signature-ed25519'), ts = req.headers.get('x-signature-timestamp'), body = await req.text();
    if (!env.DC_PUBLIC_KEY) { console.log('DC_PUBLIC_KEY 변수가 없어요'); return new Response('no public key', { status: 401 }); }
    if (!sig || !ts || !(await verify(String(env.DC_PUBLIC_KEY).trim(), sig, ts + body))) { console.log('서명 확인 실패'); return new Response('bad signature', { status: 401 }); }
    const it = JSON.parse(body);
    if (it.type === 1) return json({ type: 1 });                                   // PING
    const user = (it.member && it.member.user) || it.user || {}, uid = user.id;
    if (it.type === 4) return autocomplete(env, it, uid);                          // 자동완성(이름·방·칭호)
    const cid = it.type === 3 ? String((it.data && it.data.custom_id) || '') : '';
    const cmd = it.type === 3 ? (cid === 'myteam' ? '내팀' : /^vc:[tl]:/.test(cid) ? '음성버튼' : '') : (it.data && it.data.name) || '';
    const run = { '내팀': () => myTeam(env, uid), '등록': () => register(env, it, user), '등록해제': () => unregister(env, uid), '내정보': () => myInfo(env, uid), '신청': () => signup(env, it, uid), '신청취소': () => cancel(env, uid),
      '결과': () => result(env, it), '칭호': () => titles(env, it, uid), '칭호달기': () => setRep(env, it, uid),
      '음성': () => voicePanel(env, it), '음성버튼': () => voiceButton(env, it, cid) }[cmd];
    if (!run) return reply('아직 모르는 명령이에요.');
    /* 디스코드는 3초 안에 답을 받아야 해서, 먼저 '생각 중…'(나에게만)으로 답하고 다 찾으면 그 메시지를 고침 */
    const work = (async () => {
      let content; try { content = await run(); } catch (e) { content = '지금은 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요.\n(' + String(e.message || e).slice(0, 120) + ')'; }
      await fetch(`${DC_API}/webhooks/${it.application_id}/${it.token}/messages/@original`, { method: 'PATCH', headers: { 'content-type': 'application/json', 'User-Agent': UA },
        body: JSON.stringify(Object.assign({ allowed_mentions: { parse: [] } }, typeof content === 'object' ? content : { content })) });
    })();
    if (ctx && ctx.waitUntil) ctx.waitUntil(work);
    return json({ type: 5, data: { flags: 64 } });
  }
};

const json = o => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
/* 나에게만 보여요(flags 64) */
const reply = content => json({ type: 4, data: { content, flags: 64, allowed_mentions: { parse: [] } } });

async function myTeam(env, uid) {
  const link = await fsGet(env, 'dclink/dc_' + uid);
  const me = link && link.fields && link.fields.a && link.fields.a.stringValue;
  if (!me) return '아직 사이트 이름과 연결되지 않았어요.\n👉 ' + SITE + ' 에서 **디스코드 로그인 → 내 이름 연결 신청** 후 운영진 승인을 기다려 주세요.';
  const now = Date.now(), out = [];
  for (const d of await fsList(env, 'rooms')) {
    const r = dec(d), pk = r.pick; if (!pk || !pk.L) continue;
    const pa = +r.pickAt || 0; if (!pa || now - pa > 18 * 36e5) continue;          // 최근 18시간 안에 확정된 방
    const A = pk.L.map(x => String(x[0] || '').trim()), B = pk.L.map(x => String(x[4] || '').trim());
    const ia = A.indexOf(me), ib = B.indexOf(me); if (ia < 0 && ib < 0) continue;
    const blue = ia >= 0, i = blue ? ia : ib, T = blue ? A : B, O = blue ? B : A;
    out.push(`⚔️ **${r.n || '내전'}**${r.map === 'aram' ? ' (칼바람)' : ''}\n` +
      `${blue ? '🔵 블루팀' : '🔴 레드팀'} **${r.map === 'aram' ? (i + 1) + '번' : LN[i]}**로 출전해요\n` +
      `같은 팀: ${T.filter((n, j) => j !== i && n).join(', ') || '-'}\n` +
      (r.map === 'aram' ? '' : `상대 ${LN[i]}: ${O[i] || '-'}`));
  }
  return out.length ? `**${me}** 님의 팀이에요\n\n` + out.join('\n\n') + '\n\n👉 ' + SITE + '?tab=room'
    : `**${me}** 님은 최근 확정된 팀이 없어요.\n👉 ${SITE}?tab=room`;
}

/* ---------- /등록 · /등록해제 · /내정보 (사이트 이름 연결: dclink/dc_<디스코드ID>, a = 운영진이 승인한 이름) ---------- */
let POOL = null, POOL_AT = 0;
async function pool(env) {
  if (POOL && Date.now() - POOL_AT < 5 * 60000) return POOL;
  POOL = (await fsList(env, 'pool')).map(dec).filter(p => p && p.n).map(p => ({ n: String(p.n).trim(), g: String(p.g || ''), t: String(p.t || '') }));
  POOL_AT = Date.now(); return POOL;
}
const opt = (it, k) => { const o = ((it.data && it.data.options) || []).find(x => x.name === k); return o ? String(o.value || '').trim() : ''; };
const tagOf = g => String(g || '').split('#')[1] || '';
const nid = s => String(s || '').replace(/\s+/g, '').toLowerCase();
async function autocomplete(env, it, uid) {
  const cmd = it.data && it.data.name, foc = ((it.data && it.data.options) || []).find(o => o.focused) || {};
  const ch = c => json({ type: 8, data: { choices: c.slice(0, 25).map(x => ({ name: String(x[0]).slice(0, 100), value: String(x[1]).slice(0, 100) })) } });
  try {
    if (cmd === '결과' && foc.name === '방') return ch((await recentRooms(env)).map(r => [r.n + ' · ' + hm(r.pickAt), r.id]));
    if (cmd === '칭호달기' && foc.name === '칭호') { const L = await linkedPlayer(env, uid); if (L.err) return ch([]); const T = await snapTitles(env, L.p.n), q = nid(foc.value);
      return ch([['(대표 칭호 내리기)', '-']].concat(T.list.filter(e => !q || nid(e.nm).includes(q)).map(e => [(e.rep ? '★ ' : '') + e.nm + ' · ' + GR[e.g], e.k]))); }
  } catch (_) { return ch([]); }
  let L = []; try { L = await pool(env); } catch (_) {}
  const q = nid(opt(it, '이름')), hit = L.filter(p => !q || nid(p.n).includes(q)).sort((a, b) => a.n.localeCompare(b.n, 'ko')).slice(0, 25);
  return json({ type: 8, data: { choices: hit.map(p => ({ name: p.n.slice(0, 100), value: p.n.slice(0, 100) })) } });
}
async function register(env, it, user) {
  /* 띄어쓰기·대소문자가 달라도 같은 사람으로 찾음(정확히 같은 이름이 먼저). 라이엇 이름(# 앞)으로 적어도 찾음 */
  const n0 = opt(it, '이름'), tag = opt(it, '태그').replace(/^#/, '').trim(), P = await pool(env), k = nid(n0);
  let p = P.find(x => x.n === n0) || P.find(x => nid(x.n) === k);
  if (!p) { const byG = P.filter(x => nid(String(x.g || '').split('#')[0]) === k); if (byG.length === 1) p = byG[0];
    else if (byG.length > 1 && tag) p = byG.find(x => nid(tagOf(x.g)) === nid(tag)); }
  if (!p) { const near = P.filter(x => k && (nid(x.n).includes(k) || k.includes(nid(x.n)))).slice(0, 5).map(x => x.n);
    return `**${n0}** 은(는) 기사단원 명단에 없어요.` + (near.length ? `\n혹시 이 중에 있나요? ${near.join(', ')} — 이름 칸에서 자동완성으로 골라 주세요.` : '\n처음이면 사이트에서 **참가자 등록 신청**을 먼저 해 주세요. 👉 ' + SITE + '?tab=su'); }
  const n = p.n;
  const id = 'dc_' + user.id, cur = await fsGet(env, 'dclink/' + id), curA = cur && cur.fields && cur.fields.a && cur.fields.a.stringValue;
  if (curA === n) return `이미 **${n}** 이름과 연결돼 있어요. ✔`;
  const ok = !!tagOf(p.g) && tagOf(p.g).toLowerCase() === tag.toLowerCase();
  const j = { n, g: tag, ok: ok ? 1 : 0, dn: String((it.member && it.member.nick) || user.global_name || user.username || '').slice(0, 40), via: 'bot', at: Date.now() };
  await fsSet(env, 'dclink/' + id, { j: { stringValue: JSON.stringify(j) }, t: { timestampValue: new Date().toISOString() }, o: { stringValue: id } });
  return `✅ **${n}** (태그 ${tag || '-'}) 이름으로 연결 신청을 보냈어요.\n운영진이 확인하면 연결되고, 그 뒤로 **[내 팀 보기]·/내팀** 과 **닉네임 칭호**가 동작해요.` +
    (ok ? '' : '\n⚠️ 입력한 태그가 명단의 태그와 달라요. 운영진이 확인할 거예요.');
}
async function unregister(env, uid) {
  const r = await fetch(FS + 'dclink/dc_' + uid, { method: 'DELETE', headers: { Authorization: 'Bearer ' + await gtoken(env) } });
  return r.ok ? '연결을 해제했어요. 다시 연결하려면 **/등록** 을 해 주세요.' : '해제하지 못했어요. 잠시 뒤 다시 시도해 주세요.';
}
async function myInfo(env, uid) {
  const d = await fsGet(env, 'dclink/dc_' + uid); if (!d) return '아직 연결 신청이 없어요. **/등록** 으로 내 이름을 연결해 주세요.';
  const a = d.fields && d.fields.a && d.fields.a.stringValue; let j = {}; try { j = JSON.parse(d.fields.j.stringValue); } catch (_) {}
  return a ? `✔ **${a}** 이름과 연결돼 있어요.` : `⏳ **${j.n || '-'}** 이름으로 연결 신청을 보냈어요. 운영진 승인을 기다리는 중이에요.`;
}

/* ---------- /신청 · /신청취소 : 사이트 신청 화면과 같은 코드로 접수 ---------- */
const sgHash = s => { let h = 5381; for (const c of s) h = (h * 33 + c.codePointAt(0)) >>> 0; return h.toString(36); };
const b64e = o => { const u = new TextEncoder().encode(JSON.stringify(o)); let s = ''; u.forEach(c => s += String.fromCharCode(c)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const HN = { '20': '8시', '21': '9시', '22': '10시', '23': '11시' }, MN = { '1': '단판', '3': '3판 2선승', '5': '5판 3선승', any: '상관없음' }, PN = { y: '피어리스', n: '일반', any: '상관없음' };
async function linkedPlayer(env, uid) {
  const d = await fsGet(env, 'dclink/dc_' + uid), a = d && d.fields && d.fields.a && d.fields.a.stringValue;
  if (!a) return { err: '먼저 **/등록** 으로 내 이름을 연결하고 운영진 승인을 받아 주세요. (/내정보 로 확인)' };
  const p = (await pool(env)).find(x => x.n === a); return p ? { p, a } : { err: `**${a}** 이(가) 기사단원 명단에 없어요. 운영진에게 알려 주세요.` };
}
async function suNow(env) { const s = dec(await fsGet(env, 'pub/snap') || {}); return Object.assign({ ev: 'base', title: '', open: true }, s.su || {}); }
async function signup(env, it, uid) {
  const L = await linkedPlayer(env, uid); if (L.err) return L.err;
  const S = await suNow(env); if (!S.open) return '지금은 내전 신청을 받지 않아요(모집 마감).';
  const map = opt(it, '게임') === 'aram' ? 'aram' : '', r1 = map ? '' : opt(it, '라인'), r2x = map ? '' : opt(it, '부라인');
  const r2 = r1 === '전라인' || r2x === r1 ? '' : r2x, h = opt(it, '시간') || 'any', m = opt(it, '방식') || 'any';
  const p = !map && m !== '1' ? (opt(it, '피어리스') || 'any') : '', f = !map && opt(it, '라인고정') === 'true' ? 1 : 0, memo = opt(it, '메모').slice(0, 80);
  if (!map && !r1) return '주 라인을 골라 주세요.';
  const P = L.p, o = { v: 1, ev: S.ev, n: P.n, g: P.g, t: P.t || '', pl: P.n, ...(map ? { map } : {}), r1, r2, h, m, p, f, memo, k: 'dc_' + uid, at: Date.now() };
  const lines = [r1, r2].filter(Boolean).join('|'), hName = h === 'any' ? '상관없음' : '오후 ' + h.split('|').map(x => HN[x] || x).join('·');
  const txt = '[내전 신청] ' + (S.title || '다음 내전') + '\n이름: ' + P.n + (P.g ? ' (' + P.g + ')' : '') + (map ? ' · 게임: 칼바람' : ' · 라인: ' + lines) + (P.t ? ' · 티어: ' + P.t : '') +
    ' · 시간: ' + hName + ' · 방식: ' + (MN[m] || '상관없음') + (p && m !== '1' ? ' (' + (PN[p] || '상관없음') + ')' : '') + (f ? ' · 라인 고정' : '') + (memo ? '\n메모: ' + memo : '') + '\n(디스코드 /신청)\n#S1:' + b64e(o);
  await fsAdd(env, 'inbox', { c: { stringValue: txt }, t: { timestampValue: new Date().toISOString() } });
  const e = { ev: S.ev, ...(map ? { map } : {}), n: P.n.slice(0, 20), l: lines, t: String(P.t || '').slice(0, 20), h, m, p: p || 'any', f, at: o.at };
  const nid2 = s => String(s || '').replace(/\s+/g, '').toLowerCase();
  try { await fsSet(env, 'pubsu/c-' + sgHash(nid2(P.g) || nid2(P.n)), { j: { stringValue: JSON.stringify(e) }, t: { timestampValue: new Date().toISOString() }, o: { stringValue: 'dc_' + uid } }); } catch (_) {}
  return `✅ **${P.n}** 님 신청했어요 · ${S.title || '다음 내전'}\n${map ? '칼바람' : '라인 ' + lines.replace('|', '·')} · 시간 ${hName} · ${MN[m] || '상관없음'}${f ? ' · 라인 고정' : ''}\n👉 ${SITE}?tab=su (신청자 목록에 바로 나와요)`;
}
async function cancel(env, uid) {
  const L = await linkedPlayer(env, uid); if (L.err) return L.err;
  const S = await suNow(env), P = L.p, o = { v: 1, ev: S.ev, n: P.n, g: P.g || '', k: 'dc_' + uid, at: Date.now() };
  await fsAdd(env, 'inbox', { c: { stringValue: '[내전 신청 취소] ' + (S.title || '다음 내전') + '\n이름: ' + P.n + (P.g ? ' (' + P.g + ')' : '') + '\n(디스코드 /신청취소)\n#C1:' + b64e(o) }, t: { timestampValue: new Date().toISOString() } });
  const nid2 = s => String(s || '').replace(/\s+/g, '').toLowerCase();
  try { await fsSet(env, 'pubsu/c-' + sgHash(nid2(P.g) || nid2(P.n)), { j: { stringValue: JSON.stringify({ ev: S.ev, n: P.n, x: 1, at: o.at }) }, t: { timestampValue: new Date().toISOString() }, o: { stringValue: 'dc_' + uid } }); } catch (_) {}
  return `**${P.n}** 님 신청을 취소했어요. (디스코드로 한 신청만 여기서 취소돼요. 사이트에서 한 신청은 사이트에서 취소해 주세요)`;
}

/* ---------- /결과 (운영진) ---------- */
const hm = t => { const d = new Date(+t + 9 * 36e5); return (d.getUTCMonth() + 1) + '/' + d.getUTCDate() + ' ' + String(d.getUTCHours()).padStart(2, '0') + ':' + String(d.getUTCMinutes()).padStart(2, '0'); };
async function recentRooms(env) {
  const now = Date.now(); return (await fsList(env, 'rooms')).map(d => Object.assign({ id: d.name.split('/').pop() }, dec(d)))
    .filter(r => r.pick && r.pick.L && +r.pickAt && now - r.pickAt < 24 * 36e5).sort((a, b) => b.pickAt - a.pickAt);
}
/* 결과 입력 허용: Worker 변수 DC_STAFF_ROLE(디스코드 역할 ID, 여러 개면 쉼표) 역할이 있는 사람 + 관리자·서버 관리 권한 */
/* 역할 ID 는 운영진 화면 '디스코드' 탭(meta/dcbot.staffRole)이 먼저, 없으면 Worker 변수 DC_STAFF_ROLE */
let DCB = null, DCB_AT = 0;
async function dcbot(env) { if (DCB && Date.now() - DCB_AT < 60000) return DCB; try { DCB = dec(await fsGet(env, 'meta/dcbot') || {}); } catch (_) { DCB = {}; } DCB_AT = Date.now(); return DCB; }
const isStaffMember = (it, env, cfg) => { const m = it.member || {}, R = String((cfg && cfg.staffRole) || (env && env.DC_STAFF_ROLE) || '').split(',').map(s => s.trim()).filter(Boolean);
  if (R.length && (m.roles || []).some(r => R.includes(r))) return true;
  try { const p = BigInt(m.permissions || '0'); return (p & 0x8n) !== 0n || (p & 0x20n) !== 0n; } catch (_) { return false; } };
async function result(env, it) {
  if (!isStaffMember(it, env, await dcbot(env))) return '결과 입력은 **내전 관리자** 역할이 있는 사람만 할 수 있어요.';
  const R = await recentRooms(env), rid = opt(it, '방'), r = rid ? R.find(x => x.id === rid) : R[0];
  if (!r) return '최근 24시간 안에 팀이 확정된 방이 없어요.';
  const win = opt(it, '승리팀') === 'r' ? 'r' : 'b', P = await pool(env), ps = [];
  ['b', 'r'].forEach(t => r.pick.L.forEach((row, i) => { const nm = String((t === 'b' ? row[0] : row[4]) || '').trim(); if (!nm) return;
    const p = P.find(x => x.n === nm), g = String((p && p.g) || ''), j = g.indexOf('#');
    ps.push({ gn: j > 0 ? g.slice(0, j) : (g || nm), tag: j > 0 ? g.slice(j + 1) : '', ch: '', team: t, win: t === win, pos: i }); }));
  if (ps.length !== 10) return `**${r.n || '내전'}** 방은 10명이 아니라서(지금 ${ps.length}명) 디스코드로 기록할 수 없어요. 사이트에서 기록해 주세요.`;
  const o = { rid: 'dc' + Date.now().toString(36), t: Date.now(), room: r.id, file: '', len: 0, end: 0, ps, bans: { b: ['', '', '', '', ''], r: ['', '', '', '', ''] } };
  await fsAdd(env, 'inbox', { c: { stringValue: '[내전 결과] ' + (r.n || '내전') + ' · ' + (win === 'b' ? '블루' : '레드') + ' 승\n(디스코드 /결과 · 챔피언 없음)\n#R1:' + b64e(o) }, t: { timestampValue: new Date().toISOString() } });
  return `🏆 **${r.n || '내전'}** · **${win === 'b' ? '🔵 블루' : '🔴 레드'} 승** 으로 보냈어요.\n운영진 화면이 곧 기록해요. 챔피언·KDA 는 비어 있으니 필요하면 사이트에서 채워 주세요.`;
}

/* ---------- 음성 이동 (운영진 디스코드 방 버튼 · /음성) ---------- */
async function dcApi(env, method, path, body) {
  const r = await fetch(DC_API + path, { method, headers: { Authorization: 'Bot ' + env.DC_BOT, 'content-type': 'application/json', 'User-Agent': UA }, body: body == null ? undefined : JSON.stringify(body) });
  if (!r.ok) { const e = new Error(method + ' ' + r.status); e.status = r.status; throw e; } const t = await r.text(); return t ? JSON.parse(t) : {};
}
async function voicePanel(env, it) {
  const cfg = await dcbot(env); if (!isStaffMember(it, env, cfg)) return '음성 이동은 **내전 관리자** 역할이 있는 사람만 할 수 있어요.';
  const R = (await recentRooms(env)).slice(0, 5); if (!R.length) return '최근 24시간 안에 팀이 확정된 방이 없어요.';
  return { content: '🔊 **음성 이동** · 방을 골라 눌러 주세요 (음성 채널에 있고 /등록으로 연결된 사람만 옮겨져요)',
    components: R.map(r => ({ type: 1, components: [
      { type: 2, style: 1, label: ('🔊 ' + (r.n || '내전')).slice(0, 70) + ' → 팀 음성방', custom_id: 'vc:t:' + r.id },
      { type: 2, style: 2, label: '대기실로', custom_id: 'vc:l:' + r.id }] })) };
}
async function voiceButton(env, it, cid) {
  const cfg = await dcbot(env); if (!isStaffMember(it, env, cfg)) return '음성 이동은 **내전 관리자** 역할이 있는 사람만 할 수 있어요.';
  const mode = cid[3] === 'l' ? 'lobby' : 'teams', rid = cid.slice(5), all = await recentRooms(env), r = all.find(x => x.id === rid);
  if (!r) return '방을 찾지 못했어요(24시간이 지났거나 지워진 방).';
  const pairs = String(cfg.voice || '').split(';').map(x => x.split(',').map(y => y.trim())).filter(p => p.length === 2 && p[0] && p[1]), lobby = String(cfg.lobby || '').trim();
  if (mode === 'lobby' ? !lobby : !pairs.length) return mode === 'lobby' ? '대기실 음성방이 설정되지 않았어요(운영진 화면 디스코드 탭).' : '블루/레드 음성방이 설정되지 않았어요(운영진 화면 디스코드 탭).';
  const act = all.filter(x => !(x.end && +x.end.pa === +x.pickAt)).sort((a, b) => a.pickAt - b.pickAt), idx = Math.max(0, act.findIndex(x => x.id === rid)), pair = pairs[idx % pairs.length];
  const ids = {}; (await fsList(env, 'dclink')).forEach(d => { const a = d.fields && d.fields.a && d.fields.a.stringValue, id = d.name.split('/').pop(); if (a && /^dc_\d+$/.test(id)) ids[a] = id.slice(3); });
  let moved = 0; const lines = [], mention = [];
  for (const t of [{ nm: '🔵 블루', ch: mode === 'lobby' ? lobby : pair[0], k: 0 }, { nm: '🔴 레드', ch: mode === 'lobby' ? lobby : pair[1], k: 4 }]) {
    const out = [];
    for (const row of r.pick.L) { const n = String(row[t.k] || '').trim(); if (!n) continue; const u = ids[n]; if (!u) { out.push(n + '(연결 안 됨)'); continue; }
      try { await dcApi(env, 'GET', `/guilds/${DC_GUILD}/voice-states/${u}`); } catch (_) { out.push(`<@${u}>(음성 없음)`); mention.push(u); continue; }
      try { await dcApi(env, 'PATCH', `/guilds/${DC_GUILD}/members/${u}`, { channel_id: t.ch }); out.push(n + ' ✓'); moved++; } catch (_) { out.push(n + '(이동 실패)'); } }
    lines.push(t.nm + (mode === 'lobby' ? '' : ` → <#${t.ch}>`) + ': ' + out.join(', '));
  }
  const title = mode === 'lobby' ? `🏁 **${r.n || '내전'}** 대기실 <#${lobby}> 로 모았어요` : `🔊 **${r.n || '내전'}** 음성방으로 이동했어요`;
  try { await dcApi(env, 'POST', `/channels/${String(cfg.channel || '1542043401988608050').trim()}/messages`, { content: title + '\n' + lines.join('\n') + (mention.length && mode !== 'lobby' ? '\n음성 채널에 없는 분은 위 방으로 들어와 주세요!' : ''), allowed_mentions: { users: mention.slice(0, 100) } }); } catch (_) {}
  return `✅ ${moved}명 옮겼어요` + (mention.length ? ` (음성 없음 ${mention.length}명은 채널에 멘션했어요)` : '') + '\n' + lines.join('\n');
}

/* ---------- /칭호 · /칭호달기 ---------- */
const GR = ['일반', '희귀', '영웅', '전설', '전용'], GE = ['⚪', '🟢', '🔵', '🟡', '🌸'];
async function snapTitles(env, n) {
  const s = dec(await fsGet(env, 'pub/snap') || {}), tt = s.tt || {}, C = tt.c || [], rep = (tt.r || {})[n] || '';
  const list = ((tt.t || {})[n] || []).map(e => { const k = e[2] != null ? e[0] + ':' + e[2] : String(e[0]);
    const nm = e[0] === 19 ? e[2] + ' 장인' : e[0] === 99 ? String(e[2]) : (C[e[0]] ? C[e[0]][0] : '칭호 #' + e[0]), g = e[0] === 99 ? (+e[3] || 0) : (C[e[0]] ? +C[e[0]][1] : 0);
    return { k, nm, g, note: e[1] || '', rep: k === rep }; }).sort((a, b) => b.g - a.g || a.nm.localeCompare(b.nm, 'ko'));
  return { list, rep };
}
async function titles(env, it, uid) {
  let n = opt(it, '이름');
  if (!n) { const L = await linkedPlayer(env, uid); if (L.err) return '이름을 적거나, **/등록** 으로 내 이름을 먼저 연결해 주세요.'; n = L.p.n; }
  const T = await snapTitles(env, n); if (!T.list.length) return `**${n}** 님은 아직 받은 칭호가 없어요.`;
  const lines = T.list.map(e => GE[e.g] + ' ' + (e.rep ? '**★ ' + e.nm + '** (대표)' : e.nm) + (e.note ? ' · ' + e.note : ''));
  let out = `🏅 **${n}** 님의 칭호 ${T.list.length}개\n` + lines.join('\n'); if (out.length > 1900) out = out.slice(0, 1880) + '\n…';
  return out + '\n대표 칭호 바꾸기: **/칭호달기**';
}
async function setRep(env, it, uid) {
  const L = await linkedPlayer(env, uid); if (L.err) return L.err;
  const P = L.p, k0 = opt(it, '칭호'), k = k0 === '-' ? '' : k0, T = await snapTitles(env, P.n), e = T.list.find(x => x.k === k);
  if (k && !e) return '그 칭호는 받은 칭호 목록에 없어요. 칭호 칸에서 자동완성으로 골라 주세요.';
  const tag = String(P.g || '').split('#')[1] || ''; if (!tag) return '명단에 라이엇 태그가 없어서 바꿀 수 없어요. 운영진에게 알려 주세요.';
  await fsAdd(env, 'inbox', { c: { stringValue: '[대표 칭호] ' + P.n + ' → ' + (e ? e.nm : '내리기') + '\n(디스코드 /칭호달기)\n#T1:' + b64e({ v: 1, n: P.n, k, tag, at: Date.now() }) }, t: { timestampValue: new Date().toISOString() } });
  return e ? `🏅 대표 칭호를 **${e.nm}** 으로 바꿔 달라고 보냈어요.\n운영진 화면이 처리하면 사이트와 디스코드 닉네임(이름 [칭호])에 반영돼요(보통 10분 안).` : '대표 칭호를 내려 달라고 보냈어요. 운영진 화면이 처리하면 반영돼요.';
}

/* ---------- 디스코드 로그인(선택): code → 서버 멤버 확인 → Firebase 사용자 지정 토큰 → 사이트 ---------- */
const page = (title, body) => new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div style="font-family:sans-serif;max-width:420px;margin:60px auto;padding:0 20px;text-align:center"><h2>' + title + '</h2><p style="color:#555;line-height:1.6">' + body + '</p><p><a href="' + SITE + '" style="display:inline-block;background:#5865f2;color:#fff;font-weight:700;padding:12px 22px;border-radius:10px;text-decoration:none">사이트로 돌아가기</a></p></div>',
  { headers: { 'content-type': 'text/html; charset=utf-8' } });
async function login(url, env) {
  const code = url.searchParams.get('code'), st = url.searchParams.get('state') || '';
  if (!code) return page('로그인을 취소했어요', '사이트로 돌아가서 다시 시도해 주세요.');
  try {
    const tr = await fetch(DC_API + '/oauth2/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded', 'User-Agent': UA },
      body: new URLSearchParams({ client_id: DC_APP, client_secret: env.DC_SECRET, grant_type: 'authorization_code', code, redirect_uri: url.origin + '/login' }) });
    if (tr.status !== 200) return page('로그인하지 못했어요', '디스코드 응답 오류 (' + tr.status + '). 잠시 뒤 다시 시도해 주세요.');
    const at = (await tr.json()).access_token, H = { headers: { Authorization: 'Bearer ' + at, 'User-Agent': UA } };
    const me = await (await fetch(DC_API + '/users/@me', H)).json();
    const mr = await fetch(DC_API + '/users/@me/guilds/' + DC_GUILD + '/member', H);
    if (mr.status !== 200) return page('기사단 서버 멤버만 로그인할 수 있어요', '기사단 디스코드 서버에 들어와 있는 계정인지 확인해 주세요.');
    const mj = await mr.json(), dn = String(mj.nick || me.global_name || me.username || '').slice(0, 40);
    const tok = await customToken(env, 'dc_' + me.id, { dc: me.id, dn });
    return Response.redirect(SITE + '#dctok=' + encodeURIComponent(tok) + '&st=' + encodeURIComponent(st), 302);
  } catch (e) { return page('로그인하지 못했어요', String(e.message || e).slice(0, 200)); }
}
async function customToken(env, uid, claims) {
  const sa = JSON.parse(env.FB_SA), now = Math.floor(Date.now() / 1000);
  return signJwt(sa, { iss: sa.client_email, sub: sa.client_email, aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit', iat: now, exp: now + 3600, uid, claims });
}

/* ---------- 알림 서버의 디스코드 API 대리 호출 ---------- */
async function api(req, env) {
  if (!env.DC_KEY || req.headers.get('x-key') !== env.DC_KEY) return new Response('forbidden', { status: 403 });
  const o = await req.json(), m = String(o.m || 'get').toUpperCase(), p = String(o.p || '');
  if (!/^\/(channels|guilds|applications)\//.test(p)) return new Response('bad path', { status: 400 });
  const r = await fetch(DC_API + p, { method: m, headers: { Authorization: 'Bot ' + env.DC_BOT, 'content-type': 'application/json', 'User-Agent': UA },
    body: o.b == null || m === 'GET' ? undefined : JSON.stringify(o.b) });
  return new Response(await r.text(), { status: r.status, headers: { 'content-type': 'application/json' } });
}

/* ---------- Firestore (서비스 계정) ---------- */
let TOKEN = null, TOKEN_EXP = 0;
async function gtoken(env) {
  if (TOKEN && Date.now() < TOKEN_EXP) return TOKEN;
  const sa = JSON.parse(env.FB_SA), now = Math.floor(Date.now() / 1000);
  const jwt = await signJwt(sa, { iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + jwt });
  const j = await r.json(); if (!j.access_token) throw new Error('구글 토큰 실패');
  TOKEN = j.access_token; TOKEN_EXP = Date.now() + 50 * 60000; return TOKEN;
}
async function signJwt(sa, payload) {
  const b64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const u8 = s => new TextEncoder().encode(s), bin = b => { let s = ''; new Uint8Array(b).forEach(c => s += String.fromCharCode(c)); return s; };
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })), body = b64(bin(u8(JSON.stringify(payload))));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''), der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  return head + '.' + body + '.' + b64(bin(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, u8(head + '.' + body))));
}
async function fsGet(env, path) {
  const r = await fetch(FS + path, { headers: { Authorization: 'Bearer ' + await gtoken(env) } });
  return r.status === 200 ? r.json() : null;
}
async function fsSet(env, path, fields) {
  const r = await fetch(FS + path, { method: 'PATCH', headers: { Authorization: 'Bearer ' + await gtoken(env), 'content-type': 'application/json' }, body: JSON.stringify({ fields }) });
  if (!r.ok) throw new Error('저장 실패 ' + r.status);
}
async function fsAdd(env, col, fields) {
  const r = await fetch(FS + col, { method: 'POST', headers: { Authorization: 'Bearer ' + await gtoken(env), 'content-type': 'application/json' }, body: JSON.stringify({ fields }) });
  if (!r.ok) throw new Error('접수 실패 ' + r.status);
}
async function fsList(env, col) {
  const out = []; let tok = '';
  do { const r = await (await fetch(FS + col + '?pageSize=300' + (tok ? '&pageToken=' + tok : ''), { headers: { Authorization: 'Bearer ' + await gtoken(env) } })).json();
    (r.documents || []).forEach(d => out.push(d)); tok = r.nextPageToken || ''; } while (tok);
  return out;
}
const dec = d => { try { const j = d.fields && d.fields.j && d.fields.j.stringValue; return j ? JSON.parse(j) : {}; } catch (_) { return {}; } };

/* ---------- 디스코드 서명 확인(Ed25519) ---------- */
const hex = h => new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16)));
async function verify(pub, sig, msg) {
  try {
    let key;
    try { key = await crypto.subtle.importKey('raw', hex(pub), { name: 'Ed25519' }, false, ['verify']);
      return await crypto.subtle.verify({ name: 'Ed25519' }, key, hex(sig), new TextEncoder().encode(msg)); }
    catch (_) { key = await crypto.subtle.importKey('raw', hex(pub), { name: 'NODE-ED25519', namedCurve: 'NODE-ED25519' }, false, ['verify']);
      return await crypto.subtle.verify('NODE-ED25519', key, hex(sig), new TextEncoder().encode(msg)); }
  } catch (_) { return false; }
}
