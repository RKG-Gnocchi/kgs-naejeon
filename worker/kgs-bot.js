/* 기사단 내전 디스코드 봇 서버 (Cloudflare Worker)
 * - 디스코드 [내 팀 보기] 버튼 · /내팀 명령어 → 누른 사람에게만 보이는 답장(ephemeral)
 * - 디스코드 계정 ↔ 사이트 이름 연결은 Firestore dclink/dc_<디스코드ID> 의 a(운영진이 승인한 이름)
 * - 팀은 Firestore rooms 의 pick(L: [블루 이름, …, 레드 이름] 줄) 에서 찾음 (알림 서버 push.gs 와 같은 방식)
 * 설정(Cloudflare → kgs-bot → 설정 → 변수 및 비밀):
 *   DC_PUBLIC_KEY (텍스트) = 디스코드 개발자 포털 General Information 의 PUBLIC KEY
 *   FB_SA        (비밀)   = Firebase 서비스 계정 JSON 전체
 * 디스코드 개발자 포털 → General Information → INTERACTIONS ENDPOINT URL 에 이 Worker 주소를 넣음 */
const SITE = 'https://rkg-gnocchi.github.io/kgs-naejeon/';
const PROJECT = 'rkg-lol';
const FS = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/`;
const LN = ['탑', '정글', '미드', '원딜', '서폿'];

export default {
  async fetch(req, env) {
    if (req.method !== 'POST') return new Response('기사단 내전 봇 서버가 켜져 있어요.', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    const sig = req.headers.get('x-signature-ed25519'), ts = req.headers.get('x-signature-timestamp'), body = await req.text();
    if (!sig || !ts || !(await verify(env.DC_PUBLIC_KEY, sig, ts + body))) return new Response('bad signature', { status: 401 });
    const it = JSON.parse(body);
    if (it.type === 1) return json({ type: 1 });                                   // PING
    const isMine = (it.type === 2 && it.data && it.data.name === '내팀') || (it.type === 3 && it.data && it.data.custom_id === 'myteam');
    if (!isMine) return reply('아직 모르는 명령이에요.');
    const uid = (it.member && it.member.user && it.member.user.id) || (it.user && it.user.id);
    try { return reply(await myTeam(env, uid)); }
    catch (e) { return reply('지금은 확인하지 못했어요. 잠시 뒤 다시 눌러 주세요.\n(' + String(e.message || e).slice(0, 120) + ')'); }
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

/* ---------- Firestore (서비스 계정) ---------- */
let TOKEN = null, TOKEN_EXP = 0;
async function gtoken(env) {
  if (TOKEN && Date.now() < TOKEN_EXP) return TOKEN;
  const sa = JSON.parse(env.FB_SA), now = Math.floor(Date.now() / 1000);
  const b64 = s => btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const u8 = s => new TextEncoder().encode(s), bin = b => { let s = ''; new Uint8Array(b).forEach(c => s += String.fromCharCode(c)); return s; };
  const head = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const body = b64(bin(u8(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/datastore', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }))));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''), der = Uint8Array.from(atob(pem), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = b64(bin(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, u8(head + '.' + body))));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + head + '.' + body + '.' + sig });
  const j = await r.json(); if (!j.access_token) throw new Error('구글 토큰 실패');
  TOKEN = j.access_token; TOKEN_EXP = Date.now() + 50 * 60000; return TOKEN;
}
async function fsGet(env, path) {
  const r = await fetch(FS + path, { headers: { Authorization: 'Bearer ' + await gtoken(env) } });
  return r.status === 200 ? r.json() : null;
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
