/* 기사단 내전 알림 서버 (Google Apps Script)
 * - 1분마다 Firestore 를 보고 자동 알림: 내전 신청 열림 · 팀 확정 · 토토 마감 10분 전
 * - 운영진 화면의 "알림 보내기"(직접 공지)를 받아서 보냄 (운영진 로그인 토큰으로 확인)
 * - 받는 사람: Firestore push/* (공개 화면에서 "알림 받기"를 켠 기기)
 * 스크립트 속성: SA_JSON = Firebase 서비스 계정 키 JSON 전체 (절대 다른 곳에 붙여넣지 말 것)
 * 설정 방법은 apps-script/README.md 의 "알림 서버" 참고 */
var PROJECT = 'rkg-lol';
var SITE = 'https://rkg-gnocchi.github.io/kgs-naejeon/';
var TOTO_WIN = 20 * 60000;   // 토토 마감: 팀 확정 + 20분 (예약 게임이면 게임 날 0시 기준은 사이트와 같게 gs 사용)
var TOTO_WARN = 10 * 60000;  // 마감 10분 전 알림

/* ---------- Firestore 읽기 줄이기 (무료 한도: 하루 읽기 5만) ---------- */
var BUSY_FROM = 18, BUSY_TO = 2;   // 저녁 6시 ~ 새벽 2시(한국): 1분마다 확인
var IDLE_MIN = 5;                  // 그 밖의 시간: 5분마다 확인(진행 중인 방이 있으면 1분마다). 1 로 바꾸면 하루 종일 1분마다
var ROOM_BACK = 3 * 36e5;          // 최근 3시간 안에 바뀐 방만 읽음(끝난 방이 남아 있어도 읽지 않게)

/* ---------- 디스코드 (봇 토큰·앱 비밀은 스크립트 속성 DC_BOT · DC_SECRET, 서버 ID 는 DC_GUILD) ---------- */
var DC_APP = '1583853604119519372';
var DC_CHANNEL = '1542043401988608050';   // 봇이 글을 올리는 채널(기본값. 운영진 화면 '디스코드' 탭에서 바꾸면 그 값)
var DC_GUILD0 = '993447947733835776';
var DC_REDIRECT = 'https://script.google.com/macros/s/AKfycbzD-ifUoGv6iARtp36-OmFTeTrR39ICa49v5Tl-JDk9LsEcBh08rmJPSo5D8bQhRAC-yA/exec';  // (예전 방식, 지금 로그인은 Worker /login)
var DC_API = 'https://discord.com/api/v10';
var SHORT_NEED = 10;                      // 한 방 인원
var GRADE_COLOR = [0x9aa1aa, 0x34b876, 0x4a90e2, 0xe3ad1c, 0xe8336d];  // 칭호 등급 색(일반·희귀·영웅·전설·전용)

function prop_(k, v) { var p = PropertiesService.getScriptProperties(); if (v === undefined) return p.getProperty(k); if (v === null) p.deleteProperty(k); else p.setProperty(k, v); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- 서비스 계정 OAuth 토큰 (FCM 보내기 + Firestore 읽기) ---------- */
function oauth_() {
  var c = CacheService.getScriptCache(), t = c.get('oauth'); if (t) return t;
  var sa = JSON.parse(prop_('SA_JSON') || '{}'); if (!sa.client_email || !sa.private_key) throw new Error('SA_JSON 스크립트 속성이 없어요');
  var now = Math.floor(Date.now() / 1000), b64 = function (o) { return Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, ''); };
  var head = b64({ alg: 'RS256', typ: 'JWT' }), body = b64({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging https://www.googleapis.com/auth/datastore',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 });
  var sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(head + '.' + body, sa.private_key)).replace(/=+$/, '');
  var r = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', { method: 'post', payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: head + '.' + body + '.' + sig } });
  t = JSON.parse(r.getContentText()).access_token; c.put('oauth', t, 3300); return t;
}
var FS = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/';
/* 사이트 문서는 {j: JSON 문자열} 로 저장됨 */
function dec_(d) { var f = (d && d.fields) || {}; try { return f.j && f.j.stringValue ? JSON.parse(f.j.stringValue) : {}; } catch (e) { return {}; } }
function fsList_(col) {
  var out = [], tok = '', h = { Authorization: 'Bearer ' + oauth_() };
  do { var r = JSON.parse(UrlFetchApp.fetch(FS + col + '?pageSize=300' + (tok ? '&pageToken=' + tok : ''), { headers: h, muteHttpExceptions: true }).getContentText() || '{}');
    (r.documents || []).forEach(function (d) { out.push({ id: d.name.split('/').pop(), v: dec_(d) }); }); tok = r.nextPageToken || ''; } while (tok);
  return out;
}
var FSC = 0;   // 마지막 fsGet_ 응답 코드(200 있음 · 404 없음 · 그 밖은 읽지 못함)
function fsGet_(path) { var r = UrlFetchApp.fetch(FS + path, { headers: { Authorization: 'Bearer ' + oauth_() }, muteHttpExceptions: true }); FSC = r.getResponseCode(); return FSC === 200 ? dec_(JSON.parse(r.getContentText())) : null; }
/* 최근에 바뀐 방만: 사이트가 저장할 때 넣는 u(저장 시각)로 거름. 마지막으로 읽은 뒤에 바뀐 방은 꼭 들어감. 읽지 못하면 null */
function roomsRecent_(now) {
  var last = +(prop_('LOOK_AT') || 0), from = Math.max(0, Math.min(now - ROOM_BACK, last - 10 * 60000));
  var r = UrlFetchApp.fetch(FS.slice(0, -1) + ':runQuery', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + oauth_() }, muteHttpExceptions: true,
    payload: JSON.stringify({ structuredQuery: { from: [{ collectionId: 'rooms' }], where: { fieldFilter: { field: { fieldPath: 'u' }, op: 'GREATER_THAN_OR_EQUAL', value: { integerValue: String(from) } } } } }) });
  if (r.getResponseCode() !== 200) { Logger.log('rooms ' + r.getResponseCode()); return null; }
  return JSON.parse(r.getContentText() || '[]').filter(function (x) { return x.document; }).map(function (x) { return { id: x.document.name.split('/').pop(), v: dec_(x.document) }; });
}
/* 문서 필드 그대로(j 는 풀어서 v, 나머지 문자열 필드는 f) */
function fsListRaw_(col) {
  var out = [], tok = '', h = { Authorization: 'Bearer ' + oauth_() };
  do { var q = UrlFetchApp.fetch(FS + col + '?pageSize=300' + (tok ? '&pageToken=' + tok : ''), { headers: h, muteHttpExceptions: true }); if (q.getResponseCode() !== 200) throw new Error(col + ' 을 읽지 못했어요 (' + q.getResponseCode() + ')');
    var r = JSON.parse(q.getContentText() || '{}');
    (r.documents || []).forEach(function (d) { var f = {}; Object.keys(d.fields || {}).forEach(function (k) { if (d.fields[k].stringValue != null) f[k] = d.fields[k].stringValue; });
      out.push({ id: d.name.split('/').pop(), v: dec_(d), f: f }); }); tok = r.nextPageToken || ''; } while (tok);
  return out;
}
function fsDel_(path) { UrlFetchApp.fetch(FS + path, { method: 'delete', headers: { Authorization: 'Bearer ' + oauth_() }, muteHttpExceptions: true }); }

/* ---------- 받는 기기 ---------- */
function subs_() { return fsList_('push').filter(function (d) { return d.v && d.v.tk && !d.v.off; }); }

/* ---------- FCM 보내기: msgFor(sub) → {title, body, url} 또는 null(이 기기는 건너뜀). 끊긴 기기는 지움 ---------- */
function send_(msgFor, kind, only) {
  var S = subs_(), reqs = [], ids = [], h = { Authorization: 'Bearer ' + oauth_() };
  S.forEach(function (s) { if (only && s.id !== only) return; if (kind && s.v.k && s.v.k.indexOf(kind) < 0) return; var m = msgFor(s.v); if (!m) return;
    reqs.push({ url: 'https://fcm.googleapis.com/v1/projects/' + PROJECT + '/messages:send', method: 'post', contentType: 'application/json', headers: h, muteHttpExceptions: true,
      payload: JSON.stringify({ message: { token: s.v.tk, webpush: { notification: { title: m.title, body: m.body || '', icon: SITE + 'ico/app-192.png', tag: m.tag || undefined },
        fcm_options: { link: m.url || SITE } } } }) });
    ids.push(s.id); });
  var ok = 0, gone = 0;
  for (var i = 0; i < reqs.length; i += 50) {
    UrlFetchApp.fetchAll(reqs.slice(i, i + 50)).forEach(function (r, j) { var c = r.getResponseCode();
      if (c === 200) ok++; else if (c === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(r.getContentText())) { fsDel_('push/' + ids[i + j]); gone++; } });
  }
  return { ok: ok, gone: gone, all: reqs.length };
}

/* ---------- 자동 알림 (1분마다) ---------- */
function tick() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return;
  try { var now = Date.now(); if (lookDue_(now)) { checkSignup_(); if (checkRooms_()) prop_('LOOK_AT', String(now)); }
    /* 인원 부족 알림(@here)은 꺼 둠. 다시 켜려면 스크립트 속성 DC_SHORT = on */
    if (prop_('DC_BOT')) { var g = dcGate_(); if (g.short) try { checkShort_(); } catch (x) { Logger.log('short ' + x); } if (g.nick) try { syncRoles_(); } catch (x) { Logger.log('roles ' + x); } }
  } finally { lock.releaseLock(); }
}
/* 지금 확인할 차례인지: 저녁이거나 진행 중인 방이 있으면 1분마다, 아니면 IDLE_MIN 분마다 */
function lookDue_(now) {
  var h = kstNow_().h; if (h >= BUSY_FROM || h < BUSY_TO || now < +(prop_('WATCH_TO') || 0)) return true;
  return now - +(prop_('LOOK_AT') || 0) >= IDLE_MIN * 60000 - 20000;
}
/* 내전 신청 열림: 새 모집(ev)이 열려 있고 제목이 있을 때 한 번 (자정 자동 초기화처럼 제목 없는 모집은 알리지 않음) */
function checkSignup_() {
  var i = fsGet_('sgmeta/info'); if (!i || !i.ev || i.open === false || !String(i.title || '').trim()) return;
  var key = i.ev + '|' + i.title; if (prop_('SG_LAST') === key) return; prop_('SG_LAST', key);
  send_(function () { return { title: '📢 내전 신청이 열렸어요', body: String(i.title).trim() + ' · 지금 신청하세요', url: SITE + '?tab=su', tag: 'sg' }; }, 'sg');
}
/* 팀 확정 · 토토 마감 10분 전 (협곡 내전 방만, 칼바람·외전·이벤트 제외) */
function checkRooms_() {
  var now = Date.now(), done0 = prop_('ROOM_DONE') || '{}', done = JSON.parse(done0), R = roomsRecent_(now); if (!R) return false;
  /* 아직 안 끝난 방이 있으면 낮에도 1분마다 봄 */
  if (R.some(function (d) { var r = d.v; return !r.map && !(r.end && +r.end.pa === +r.pickAt); })) prop_('WATCH_TO', String(now + 10 * 60000));
  R.forEach(function (d) { var r = d.v, pk = r.pick; if (!pk || !pk.L || r.map) return; var pa = +r.pickAt || 0; if (!pa || now - pa > 864e5 * 8) return;
    var A = pk.L.map(function (x) { return String(x[0] || '').trim(); }), B = pk.L.map(function (x) { return String(x[4] || '').trim(); }), LN = ['탑', '정글', '미드', '원딜', '서폿'];
    var name = String(r.n || '내전'), k1 = d.id + '@' + pa + ':pick', k2 = d.id + '@' + pa + ':toto';
    if (!done[k1] && now - pa < 30 * 60000) { done[k1] = now;
      send_(function (s) { var me = String(s.n || '').trim(), ia = A.indexOf(me), ib = B.indexOf(me);
        return { title: '⚔️ 팀이 확정됐어요 · ' + name, body: ia >= 0 ? '블루팀 ' + LN[ia] + '로 출전해요' : ib >= 0 ? '레드팀 ' + LN[ib] + '로 출전해요' : '팀 구성을 확인하고 토토도 걸어 보세요', url: SITE + '?tab=room', tag: 'pk' + d.id }; }, 'pk');
      if (prop_('DC_BOT') && dcCfg_().pickPost) try { dcPost_({ content: '⚔️ **팀이 확정됐어요 · ' + name + '**\n버튼을 누르면 내 팀·라인이 **나에게만** 보여요.',
        components: [{ type: 1, components: [{ type: 2, style: 1, label: '내 팀 보기', custom_id: 'myteam', emoji: { name: '⚔️' } }, { type: 2, style: 5, label: '사이트에서 보기', url: SITE + '?tab=room' }] }] }); } catch (x) { Logger.log('dc pick ' + x); }
      /* 운영진 디스코드 방에 음성 이동 버튼 글 */
      if (prop_('DC_BOT') && dcCfg_().staffChannel) try { dcCall_('post', '/channels/' + dcCfg_().staffChannel + '/messages', { content: '⚔️ **' + name + '** 팀이 확정됐어요 · 음성 이동',
        allowed_mentions: { parse: [] }, components: [{ type: 1, components: [{ type: 2, style: 1, label: '🔊 팀 음성방으로', custom_id: 'vc:t:' + d.id }, { type: 2, style: 2, label: '대기실로', custom_id: 'vc:l:' + d.id }] }] }); } catch (x) { Logger.log('staff vc ' + x); }
      if (prop_('DC_BOT') && dcCfg_().voiceAuto && dcCfg_().voice) try { voiceMove_(d.id, r, 'teams'); } catch (x) { Logger.log('voice ' + x); } }
    /* 결과를 다 기록해 방이 끝나면(end.pa = 확정 시각) 대기실 음성방으로 */
    var k3 = d.id + '@' + pa + ':lobby';
    if (!done[k3] && r.end && +r.end.pa === pa && now - pa < 864e5) { done[k3] = now; if (prop_('DC_BOT') && dcCfg_().voiceAuto && dcCfg_().lobby) try { voiceMove_(d.id, r, 'lobby'); } catch (x) { Logger.log('lobby ' + x); } }
    var gs = +r.gs || 0, dl = gs ? Math.max(gs, pa) : pa + TOTO_WIN, open = gs ? Math.max(pa, gs) : pa;
    if (!done[k2] && now >= open && now >= dl - TOTO_WARN && now < dl) { done[k2] = now;
      send_(function (s) { var me = String(s.n || '').trim(); if (A.indexOf(me) >= 0 || B.indexOf(me) >= 0) return null;
        return { title: '🎲 토토 마감 ' + Math.max(1, Math.round((dl - now) / 60000)) + '분 전', body: name + ' · 이길 팀에 포인트를 걸어 보세요', url: SITE + '?tab=toto', tag: 'to' + d.id }; }, 'to'); }
  });
  Object.keys(done).forEach(function (k) { if (now - done[k] > 864e5 * 9) delete done[k]; });
  var done1 = JSON.stringify(done); if (done1 !== done0) prop_('ROOM_DONE', done1);
  return true;
}

/* ---------- 운영진 직접 공지 · 받는 기기 수 ---------- */
function staff_(tok) {
  var c = CacheService.getScriptCache(), k = 'tk' + String(tok).slice(-60); if (c.get(k)) return true;
  var r = UrlFetchApp.fetch(FS + 'cfg/roles', { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true });
  var ok = r.getResponseCode() === 200; if (ok) c.put(k, '1', 300); return ok;
}
function doPost(e) {
  var b = {}; try { b = JSON.parse(e.postData.contents); } catch (x) {}
  if (!staff_(b.tok || '')) return json_({ ok: false, msg: '운영진 로그인을 확인하지 못했어요. 새로고침한 뒤 다시 시도해 주세요.' });
  try {
    if (b.a === 'count') { var S = subs_(); return json_({ ok: true, n: S.length, named: S.filter(function (s) { return s.v.n; }).length }); }
    if (b.a === 'send') { var t = String(b.title || '').trim().slice(0, 60), body = String(b.body || '').trim().slice(0, 200); if (!t) return json_({ ok: false, msg: '제목을 적어 주세요.' });
      var r = send_(function () { return { title: '📣 ' + t, body: body, url: SITE, tag: 'nt' + Date.now() }; }, 'nt');
      return json_({ ok: true, msg: r.ok + '대에 보냈어요' + (r.gone ? ' (끊긴 기기 ' + r.gone + '대 정리)' : '') + '.', r: r }); }
    /* 운영진 화면 '디스코드' 탭 */
    if (b.a === 'dcinfo') return json_({ ok: true, bot: !!prop_('DC_BOT'), worker: !!prop_('DC_WORKER'), cfg: dcCfg_(), props: { voice: prop_('DC_VOICE') || '', lobby: prop_('DC_LOBBY') || '', short: prop_('DC_SHORT') === 'on' } });
    if (/^dc(reg|sync|test|post)$/.test(b.a || '') && !prop_('DC_BOT')) return json_({ ok: false, msg: '디스코드 봇 토큰(DC_BOT)이 알림 서버에 없어요' });
    if (b.a === 'links') { CacheService.getScriptCache().remove('links'); prop_('ROLE_AT', null); return json_({ ok: true }); }   // 연결 승인·해제 뒤: 다음 tick 에서 바로 다시 읽음
    if (b.a === 'dcreg') { dcRegister(); return json_({ ok: true, msg: '명령어를 등록했어요. 디스코드를 다시 열면(Ctrl+R) 보여요.' }); }
    if (b.a === 'dcsync') { var sr = syncRoles_(true) || {}; return json_({ ok: true, msg: '칭호 닉네임: 바꿈 ' + (sr.ok || 0) + '명, 못 바꿈 ' + (sr.skip || 0) + '명(서버 주인·높은 역할)' }); }
    if (b.a === 'dctest') { dcTestPost(); return json_({ ok: true, msg: '채널에 시험 글을 보냈어요.' }); }
    if (b.a === 'dcpost') { var tt = String(b.title || '').trim().slice(0, 100), bd = String(b.body || '').trim().slice(0, 1800); if (!tt && !bd) return json_({ ok: false, msg: '제목이나 내용을 적어 주세요.' });
      dcPost_({ content: (b.everyone ? '@everyone\n' : '') + (tt ? '📣 **' + tt + '**\n' : '') + bd, allowed_mentions: { parse: b.everyone ? ['everyone'] : [] } });
      return json_({ ok: true, msg: '디스코드 채널에 올렸어요.' }); }
    if (b.a === 'voice') { var rid = String(b.room || ''); if (!/^[A-Za-z0-9_-]{4,40}$/.test(rid)) return json_({ ok: false, msg: '방을 찾지 못했어요' });
      var rv = fsGet_('rooms/' + rid); if (!rv) return json_({ ok: false, msg: '방을 찾지 못했어요' });
      if (!prop_('DC_BOT')) return json_({ ok: false, msg: '디스코드 봇이 설정되지 않았어요' });
      return json_(voiceMove_(rid, rv, b.to === 'lobby' ? 'lobby' : 'teams')); }
    if (b.a === 'test') { var id = String(b.id || ''); if (!/^p-[0-9a-z]{6,24}$/.test(id)) return json_({ ok: false, msg: '기기를 찾지 못했어요' });
      var q = send_(function () { return { title: '🔔 알림 시험', body: '운영진이 보낸 시험 알림이에요', url: SITE, tag: 'test' }; }, null, id);
      return json_(q.ok ? { ok: true, r: q } : { ok: false, gone: q.gone, msg: q.all ? (q.gone ? '끊긴 기기라서 목록에서 지웠어요.' : '보내지 못했어요.') : '꺼져 있거나 없는 기기예요.' }); }
    return json_({ ok: false, msg: '알 수 없는 요청' });
  } catch (x) { return json_({ ok: false, msg: '보내지 못했어요: ' + x.message }); }
}
function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.code || p.error) return dcLogin_(p);
  return json_({ ok: true, ver: 3 });
}

/* ======================= 디스코드 ======================= */
function dcH_() { return { Authorization: 'Bot ' + prop_('DC_BOT'), 'Content-Type': 'application/json' }; }
function dcGuild_() { return prop_('DC_GUILD') || DC_GUILD0; }
/* 구글 서버에서 디스코드로 바로 보내면 403(40333)으로 막혀서, Cloudflare Worker(/api)를 거쳐 보냄.
   스크립트 속성 DC_WORKER = Worker 주소, DC_KEY = Worker 의 DC_KEY 와 같은 문자열 */
function dcCall_(method, path, body) {
  var W = String(prop_('DC_WORKER') || '').replace(/\/+$/, ''), K = prop_('DC_KEY'), o;
  if (W && K) o = { url: W + '/api', method: 'post', contentType: 'application/json', headers: { 'x-key': K }, muteHttpExceptions: true, payload: JSON.stringify({ m: method, p: path, b: body == null ? null : body }) };
  else { o = { url: DC_API + path, method: method, headers: dcH_(), muteHttpExceptions: true }; if (body != null) o.payload = JSON.stringify(body); }
  var r = UrlFetchApp.fetch(o.url, o), c = r.getResponseCode();
  if (c === 429) { Utilities.sleep(1500); r = UrlFetchApp.fetch(o.url, o); c = r.getResponseCode(); }
  var t = r.getContentText(); if (c >= 300) throw new Error(method + ' ' + path + ' ' + c + ' ' + t.slice(0, 200));
  return t ? JSON.parse(t) : {};
}
function dcPost_(msg) { return dcCall_('post', '/channels/' + dcCfg_().channel + '/messages', Object.assign({ allowed_mentions: { parse: ['everyone'] } }, msg)); }
/* 디스코드 봇 설정: 운영진 화면 '디스코드' 탭 → Firestore meta/dcbot. 없으면 스크립트 속성(예전 방식) */
var DCCFG = null;
function dcCfg_() {
  if (DCCFG) return DCCFG; var c = fsGet_('meta/dcbot') || {}, on = function (k, d) { return c[k] == null ? d : !!+c[k]; };
  DCCFG = { channel: String(c.channel || DC_CHANNEL).trim(), staffChannel: String(c.staffChannel || '').trim(), short: on('short', prop_('DC_SHORT') === 'on'), pickPost: on('pickPost', true), voiceAuto: on('voiceAuto', true), nick: on('nick', true),
    voice: String(c.voice != null ? c.voice : (prop_('DC_VOICE') || '')).trim(), lobby: String(c.lobby != null ? c.lobby : (prop_('DC_LOBBY') || '')).trim() };
  return DCCFG;
}
/* 1분마다 보는 두 스위치(인원 부족 알림·칭호 닉네임)만 10분 동안 기억. 채널·음성방 설정은 쓸 때마다 새로 읽음 */
function dcGate_() {
  var c = CacheService.getScriptCache(), t = c.get('dcgate'); if (t) return JSON.parse(t);
  FSC = 0; var g = dcCfg_(), o = { short: g.short, nick: g.nick }; if (FSC === 200 || FSC === 404) c.put('dcgate', JSON.stringify(o), 600); return o;
}
function kstNow_() { var d = new Date(Date.now() + 9 * 36e5); return { y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes() }; }

/* ---- 디스코드 로그인(선택): 디스코드 → 여기(code) → Firebase 로그인 토큰 만들어 사이트로 ---- */
function dcLogin_(p) {
  var page = function (title, body, link) {
    var h = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><div style="font-family:sans-serif;max-width:420px;margin:60px auto;padding:0 20px;text-align:center">' +
      '<h2 style="margin:0 0 10px">' + title + '</h2><p style="color:#555;line-height:1.6">' + body + '</p>' +
      (link ? '<p><a id="go" href="' + link + '" target="_top" style="display:inline-block;background:#5865f2;color:#fff;font-weight:700;padding:12px 22px;border-radius:10px;text-decoration:none">사이트로 돌아가기</a></p>' +
        '<script>try{window.top.location.href=' + JSON.stringify(link) + ';}catch(e){}</script>' : '') + '</div>';
    return HtmlService.createHtmlOutput(h).setTitle('기사단 내전 · 디스코드 로그인').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  };
  if (p.error || !p.code) return page('로그인을 취소했어요', '사이트로 돌아가서 다시 시도해 주세요.', SITE);
  try {
    var r = UrlFetchApp.fetch(DC_API + '/oauth2/token', { method: 'post', muteHttpExceptions: true,
      payload: { client_id: DC_APP, client_secret: prop_('DC_SECRET'), grant_type: 'authorization_code', code: p.code, redirect_uri: DC_REDIRECT } });
    if (r.getResponseCode() !== 200) return page('로그인하지 못했어요', '디스코드 응답 오류 (' + r.getResponseCode() + '). 잠시 뒤 다시 시도해 주세요.', SITE);
    var at = JSON.parse(r.getContentText()).access_token, H = { headers: { Authorization: 'Bearer ' + at }, muteHttpExceptions: true };
    var me = JSON.parse(UrlFetchApp.fetch(DC_API + '/users/@me', H).getContentText());
    var mem = UrlFetchApp.fetch(DC_API + '/users/@me/guilds/' + dcGuild_() + '/member', H);
    if (mem.getResponseCode() !== 200) return page('기사단 서버 멤버만 로그인할 수 있어요', '기사단 디스코드 서버에 들어와 있는 계정인지 확인해 주세요.', SITE);
    var mj = {}; try { mj = JSON.parse(mem.getContentText()); } catch (x) {}
    var dn = String(mj.nick || me.global_name || me.username || '').slice(0, 40);
    var tok = fbCustomToken_('dc_' + me.id, { dc: me.id, dn: dn });
    return page('디스코드 로그인 완료', dn + ' 님, 사이트로 돌아가는 중이에요.', SITE + '#dctok=' + encodeURIComponent(tok) + '&st=' + encodeURIComponent(p.state || ''));
  } catch (x) { return page('로그인하지 못했어요', String(x.message || x).slice(0, 200), SITE); }
}
/* Firebase 사용자 지정 토큰(서비스 계정으로 서명, 1시간) */
function fbCustomToken_(uid, claims) {
  var sa = JSON.parse(prop_('SA_JSON') || '{}'), now = Math.floor(Date.now() / 1000), b64 = function (o) { return Utilities.base64EncodeWebSafe(JSON.stringify(o)).replace(/=+$/, ''); };
  var head = b64({ alg: 'RS256', typ: 'JWT' }), body = b64({ iss: sa.client_email, sub: sa.client_email, aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: now, exp: now + 3600, uid: uid, claims: claims });
  var sig = Utilities.base64EncodeWebSafe(Utilities.computeRsaSha256Signature(head + '.' + body, sa.private_key)).replace(/=+$/, '');
  return head + '.' + body + '.' + sig;
}

/* ---- 인원 부족 알림: 열린 모집(제목 있음)에서 시간대별 가능 인원이 10명 미만이면 그 시간 1시간 전에 채널에 한 번 ---- */
function checkShort_() {
  var k = kstNow_(); if (k.mi > 50 || k.h < 19 || k.h > 22) return;
  var cc = CacheService.getScriptCache(); if (cc.get('short')) return; cc.put('short', '1', 280);   // 5분마다
  var snapDoc = fsGet_('pub/snap'), S = snapDoc || {}, su = S.su || {};
  if (!su.ev || su.open === false || !String(su.title || '').trim()) return;
  var slot = String(k.h + 1); if (['20', '21', '22', '23'].indexOf(slot) < 0) return;
  var key = su.ev + '|' + k.y + k.mo + k.d + '|' + slot, done = JSON.parse(prop_('SHORT_DONE') || '{}'); if (done[key]) return;
  var nid = function (s) { return String(s || '').replace(/\s+/g, '').toLowerCase(); };
  var P0 = fsList_('pubsu').map(function (d) { return d.v; }).filter(function (x) { return x && x.ev === su.ev && x.n && x.ev !== 'apple'; });
  var X = {}; P0.forEach(function (x) { if (x.x) X[nid(x.n)] = 1; });
  var L = (S.sl || []).filter(function (x) { return !X[nid(x.n)]; }), byN = {};
  L.forEach(function (x) { byN[nid(x.n)] = x; }); P0.forEach(function (x) { if (!x.x) byN[nid(x.n)] = Object.assign({}, byN[nid(x.n)] || {}, x); });
  var all = Object.keys(byN).map(function (k2) { return byN[k2]; }).filter(function (x) { return x.map !== 'aram' && x.map !== 'ext'; });
  var at = function (x, h) { var a = String(x.h || 'any').split('|'); return a.indexOf('any') >= 0 || a.indexOf(h) >= 0; };
  /* 더 이른 시간대에 이미 10명이 찼으면(방이 생김) 알리지 않음 */
  for (var hh = 20; hh < +slot; hh++) if (all.filter(function (x) { return at(x, String(hh)); }).length >= SHORT_NEED) return;
  var A = all.filter(function (x) { return at(x, slot); }), n = A.length; if (!n || n >= SHORT_NEED) return;
  var LN = ['탑', '정글', '미드', '원딜', '서폿'], cnt = {}; LN.forEach(function (l) { cnt[l] = 0; });
  A.forEach(function (x) { var l = String(x.l || '').split('|')[0]; if (cnt[l] != null) cnt[l]++; });
  var need = LN.filter(function (l) { return cnt[l] < 2; });
  done[key] = Date.now(); Object.keys(done).forEach(function (q) { if (Date.now() - done[q] > 864e5 * 3) delete done[q]; }); prop_('SHORT_DONE', JSON.stringify(done));
  dcPost_({ content: '@here ⏰ **오늘 ' + (+slot - 12) + '시 내전 ' + (SHORT_NEED - n) + '명 부족해요!** (지금 ' + n + '명 가능 · ' + String(su.title).trim() + ')' +
    (need.length ? '\n부족한 라인: ' + need.join('·') : '') + '\n👉 ' + SITE + '?tab=su' });
}

/* ---- 칭호 닉네임: 디스코드와 연결(/등록)된 사람의 서버 닉네임을 "사이트이름 [대표 칭호]" 로. (예전 칭호 역할은 지움)
   바뀐 게 있으면 10분마다, 아니어도 1시간마다 다시 맞춤(본인이 닉네임을 바꿔도 다시 붙음). 서버 주인·봇보다 높은 역할은 디스코드 규칙상 못 바꿈 ---- */
function nickFor_(base, title) {
  base = String(base || '').trim(); if (!title) return base.slice(0, 32);
  var room = 32 - base.length - 3; if (room < 2) return base.slice(0, 32);
  var t = String(title); if (t.length > room) t = t.slice(0, room - 1) + '…';
  return base + ' [' + t + ']';
}
/* 승인된 디스코드 연결 [{u: 디스코드 ID, a: 사이트 이름}]. 1시간에 한 번(fresh)만 모두 읽고 그 사이엔 기억해 둔 목록. 운영진이 승인·해제하면 doPost 'links' 가 지움 */
function links_(fresh) {
  var c = CacheService.getScriptCache(), t = fresh ? null : c.get('links'); if (t) return JSON.parse(t);
  var L = fsListRaw_('dclink').filter(function (d) { return d.f.a && /^dc_\d+$/.test(d.id); }).map(function (d) { return { u: d.id.slice(3), a: d.f.a }; });
  try { c.put('links', JSON.stringify(L), 7200); } catch (x) {} return L;
}
function syncRoles_(force) {
  var last = +(prop_('ROLE_AT') || 0), lastFull = +(prop_('NICK_FULL') || 0), now = Date.now();
  if (!force && now - last < 10 * 60000) return; prop_('ROLE_AT', String(now));
  var full = force || now - lastFull > 60 * 60000;
  var S = fsGet_('pub/snap'); if (!S) throw new Error('공개 저장본을 읽지 못했어요 (' + FSC + ')');   // 못 읽었는데 이어 가면 칭호가 모두 떨어짐
  var RN = (S.tt && S.tt.rn) || {}, want = {};
  links_(full).forEach(function (d) { var r = RN[d.a]; want[d.u] = { base: d.a, nick: nickFor_(d.a, r ? r[0] : '') }; });
  var sig = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(want)));
  if (!full && prop_('ROLE_SIG') === sig) return;
  var G = dcGuild_();
  /* 예전 칭호 역할 정리(한 번) */
  var R = JSON.parse(prop_('DC_ROLES') || '{}');
  Object.keys(R).forEach(function (nm) { try { dcCall_('delete', '/guilds/' + G + '/roles/' + R[nm]); } catch (x) {} }); if (Object.keys(R).length) prop_('DC_ROLES', '{}');
  var ok = 0, skip = 0;
  Object.keys(want).forEach(function (uid) { var w = want[uid], m;
    try { m = dcCall_('get', '/guilds/' + G + '/members/' + uid); } catch (x) { return; }
    var cur = m.nick || '';
    /* 칭호가 없으면: 우리가 붙인 " [ … ]" 만 떼고, 원래 닉네임은 건드리지 않음 */
    var target = w.nick === w.base ? (/ \[[^\]]*\]$/.test(cur) ? cur.replace(/ \[[^\]]*\]$/, '') : cur) : w.nick;
    if (target === cur) return;
    try { dcCall_('patch', '/guilds/' + G + '/members/' + uid, { nick: target || null }); ok++; } catch (x) { skip++; Logger.log('nick ' + uid + ' ' + x); } });
  prop_('ROLE_SIG', sig); if (full) prop_('NICK_FULL', String(now));
  return { ok: ok, skip: skip };
}

/* ---- 음성 이동: 연결(/등록)된 사람 중 음성 채널에 있는 사람을 블루/레드(또는 대기실) 고정 방으로 ----
   스크립트 속성 DC_VOICE = "블루ID,레드ID" (동시 내전이 여럿이면 "블루1,레드1;블루2,레드2"), DC_LOBBY = 대기실 음성 채널 ID(선택) */
function voicePairs_() { return String(dcCfg_().voice || '').split(';').map(function (x) { return x.split(',').map(function (y) { return y.trim(); }); }).filter(function (p) { return p.length === 2 && p[0] && p[1]; }); }
function voiceMove_(rid, r, mode) {
  var pk = r.pick; if (!pk || !pk.L) return { ok: false, msg: '팀이 확정되지 않은 방이에요' };
  var pairs = voicePairs_(), lobby = dcCfg_().lobby;
  if (mode === 'lobby' ? !lobby : !pairs.length) return { ok: false, msg: mode === 'lobby' ? '대기실 음성방(DC_LOBBY)이 설정되지 않았어요' : '블루/레드 음성방(DC_VOICE)이 설정되지 않았어요' };
  /* 방마다 같은 음성방 짝을 쓰게: 지금 진행 중인 방들을 확정 순서로 줄 세워 번호대로 */
  var VP = JSON.parse(prop_('VOICE_PAIR') || '{}'), idx = VP[rid];
  if (idx == null) { var now = Date.now(), act = fsList_('rooms').filter(function (d) { var x = d.v; return x.pick && x.pickAt && now - x.pickAt < 8 * 36e5 && !(x.end && +x.end.pa === +x.pickAt); })
      .sort(function (a, b) { return a.v.pickAt - b.v.pickAt; }).map(function (d) { return d.id; });
    var used = {}; Object.keys(VP).forEach(function (k) { if (act.indexOf(k) >= 0) used[VP[k]] = 1; else delete VP[k]; });
    idx = 0; while (used[idx] && idx < pairs.length - 1) idx++; VP[rid] = idx; prop_('VOICE_PAIR', JSON.stringify(VP)); }
  var pair = pairs[idx % pairs.length] || pairs[0], G = dcGuild_();
  var ids = {}; links_(true).forEach(function (d) { ids[d.a] = d.u; });
  var teams = [{ nm: '🔵 블루', ch: mode === 'lobby' ? lobby : pair[0], L: pk.L.map(function (x) { return String(x[0] || '').trim(); }) },
               { nm: '🔴 레드', ch: mode === 'lobby' ? lobby : pair[1], L: pk.L.map(function (x) { return String(x[4] || '').trim(); }) }];
  var moved = 0, lines = [], mention = [];
  teams.forEach(function (t) { var out = [];
    t.L.filter(Boolean).forEach(function (n) { var u = ids[n]; if (!u) { out.push(n + '(연결 안 됨)'); return; }
      var inVoice = true; try { dcCall_('get', '/guilds/' + G + '/voice-states/' + u); } catch (x) { inVoice = false; }
      if (!inVoice) { out.push('<@' + u + '>(음성 없음)'); mention.push(u); return; }
      try { dcCall_('patch', '/guilds/' + G + '/members/' + u, { channel_id: t.ch }); out.push(n + ' ✓'); moved++; } catch (x) { out.push(n + '(이동 실패)'); } });
    lines.push(t.nm + (mode === 'lobby' ? '' : ' → <#' + t.ch + '>') + ': ' + out.join(', ')); });
  var title = mode === 'lobby' ? '🏁 **' + (r.n || '내전') + '** 끝! 대기실 <#' + lobby + '> 로 모였어요' : '🔊 **' + (r.n || '내전') + '** 음성방으로 이동했어요';
  dcCall_('post', '/channels/' + dcCfg_().channel + '/messages', { content: title + '\n' + lines.join('\n') + (mention.length && mode !== 'lobby' ? '\n음성 채널에 없는 분은 위 방으로 들어와 주세요!' : ''), allowed_mentions: { users: mention.slice(0, 100) } });
  return { ok: true, moved: moved, msg: moved + '명 옮겼어요' + (mention.length ? ' (음성 없음 ' + mention.length + '명)' : '') };
}

/* 처음 한 번 실행: 디스코드 슬래시 명령어(/내팀) 등록 */
function dcRegister() {
  var r = dcCall_('put', '/applications/' + DC_APP + '/guilds/' + dcGuild_() + '/commands', [
    { name: '내팀', description: '오늘 내 팀·라인 보기 (나에게만 보여요)', type: 1 },
    { name: '등록', description: '사이트 이름과 디스코드 연결 신청 (운영진 승인)', type: 1, options: [
      { type: 3, name: '이름', description: '기사단원 명단의 내 이름', required: true, autocomplete: true },
      { type: 3, name: '태그', description: '라이엇 태그 (# 뒤, 예: KR1)', required: true, max_length: 10 }] },
    { name: '등록해제', description: '사이트 이름 연결 끊기', type: 1 },
    { name: '내정보', description: '내 연결 상태 보기 (나에게만 보여요)', type: 1 },
    { name: '신청', description: '이번 내전 신청 (연결된 사람만)', type: 1, options: [
      { type: 3, name: '라인', description: '주 라인', required: true, choices: ['탑', '정글', '미드', '원딜', '서폿', '전라인'].map(function (x) { return { name: x, value: x }; }) },
      { type: 3, name: '시간', description: '시작 시간', required: true, choices: [['오후 8시', '20'], ['오후 9시', '21'], ['오후 10시', '22'], ['오후 11시', '23'], ['상관없음', 'any']].map(function (x) { return { name: x[0], value: x[1] }; }) },
      { type: 3, name: '방식', description: '희망 경기 방식', required: true, choices: [['단판', '1'], ['3판 2선승', '3'], ['5판 3선승', '5'], ['상관없음', 'any']].map(function (x) { return { name: x[0], value: x[1] }; }) },
      { type: 3, name: '부라인', description: '부 라인 (선택)', required: false, choices: ['탑', '정글', '미드', '원딜', '서폿', '전라인'].map(function (x) { return { name: x, value: x }; }) },
      { type: 3, name: '피어리스', description: '3·5판일 때 피어리스 (선택)', required: false, choices: [['피어리스', 'y'], ['일반', 'n'], ['상관없음', 'any']].map(function (x) { return { name: x[0], value: x[1] }; }) },
      { type: 3, name: '게임', description: '협곡(기본) / 칼바람', required: false, choices: [{ name: '협곡', value: 'sr' }, { name: '칼바람', value: 'aram' }] },
      { type: 5, name: '라인고정', description: '주 라인만 (선택)', required: false },
      { type: 3, name: '메모', description: '운영진에게 한마디 (선택)', required: false, max_length: 80 }] },
    { name: '신청취소', description: '디스코드로 한 이번 내전 신청 취소', type: 1 },
    { name: '결과', description: '내전 승패 입력 (내전 관리자 역할만)', type: 1, options: [
      { type: 3, name: '승리팀', description: '이긴 팀', required: true, choices: [{ name: '🔵 블루', value: 'b' }, { name: '🔴 레드', value: 'r' }] },
      { type: 3, name: '방', description: '내전 방 (비우면 가장 최근 방)', required: false, autocomplete: true }] },
    { name: '칭호', description: '받은 칭호 목록 (나에게만 보여요)', type: 1, options: [
      { type: 3, name: '이름', description: '다른 사람 이름 (비우면 나)', required: false, autocomplete: true }] },
    { name: '음성', description: '음성방 이동 버튼 (내전 관리자 역할만)', type: 1 },
    { name: '칭호달기', description: '대표 칭호 바꾸기 (디스코드 닉네임에도 붙어요)', type: 1, options: [
      { type: 3, name: '칭호', description: '내 칭호 중에서 고르기', required: true, autocomplete: true }] }]);
  Logger.log('등록 완료: ' + r.map(function (c) { return '/' + c.name; }).join(', '));
}
/* 시험: 채널에 [내 팀 보기] 버튼 글 / 칭호 닉네임 바로 맞추기 */
function dcTestPost() { dcPost_({ content: '🔧 기사단 내전 봇 시험이에요. 버튼을 눌러 보세요.', components: [{ type: 1, components: [{ type: 2, style: 1, label: '내 팀 보기', custom_id: 'myteam', emoji: { name: '⚔️' } }] }] }); Logger.log('보냈어요'); }
function dcSyncRoles() { var r = syncRoles_(true); Logger.log('칭호 닉네임: 바꿈 ' + (r ? r.ok : 0) + '명, 못 바꿈 ' + (r ? r.skip : 0) + '명(서버 주인·높은 역할)'); }

/* 처음 한 번 실행: 1분마다 tick 이 돌게 트리거 만들기 */
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(1).create();
  Logger.log('받는 기기: ' + subs_().length + '대');
}
/* 시험: 모든 기기에 시험 알림 */
function testSend() { Logger.log(JSON.stringify(send_(function () { return { title: '🔔 알림 시험', body: '기사단 내전 알림이 잘 와요', url: SITE }; }))); }
