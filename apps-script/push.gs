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
function fsGet_(path) { var r = UrlFetchApp.fetch(FS + path, { headers: { Authorization: 'Bearer ' + oauth_() }, muteHttpExceptions: true }); return r.getResponseCode() === 200 ? dec_(JSON.parse(r.getContentText())) : null; }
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
  try { checkSignup_(); checkRooms_(); } finally { lock.releaseLock(); }
}
/* 내전 신청 열림: 새 모집(ev)이 열려 있고 제목이 있을 때 한 번 (자정 자동 초기화처럼 제목 없는 모집은 알리지 않음) */
function checkSignup_() {
  var i = fsGet_('sgmeta/info'); if (!i || !i.ev || i.open === false || !String(i.title || '').trim()) return;
  var key = i.ev + '|' + i.title; if (prop_('SG_LAST') === key) return; prop_('SG_LAST', key);
  send_(function () { return { title: '📢 내전 신청이 열렸어요', body: String(i.title).trim() + ' · 지금 신청하세요', url: SITE + '?tab=su', tag: 'sg' }; }, 'sg');
}
/* 팀 확정 · 토토 마감 10분 전 (협곡 내전 방만, 칼바람·외전·이벤트 제외) */
function checkRooms_() {
  var now = Date.now(), done = JSON.parse(prop_('ROOM_DONE') || '{}'), R = fsList_('rooms');
  R.forEach(function (d) { var r = d.v, pk = r.pick; if (!pk || !pk.L || r.map) return; var pa = +r.pickAt || 0; if (!pa || now - pa > 864e5 * 8) return;
    var A = pk.L.map(function (x) { return String(x[0] || '').trim(); }), B = pk.L.map(function (x) { return String(x[4] || '').trim(); }), LN = ['탑', '정글', '미드', '원딜', '서폿'];
    var name = String(r.n || '내전'), k1 = d.id + '@' + pa + ':pick', k2 = d.id + '@' + pa + ':toto';
    if (!done[k1] && now - pa < 30 * 60000) { done[k1] = now;
      send_(function (s) { var me = String(s.n || '').trim(), ia = A.indexOf(me), ib = B.indexOf(me);
        return { title: '⚔️ 팀이 확정됐어요 · ' + name, body: ia >= 0 ? '블루팀 ' + LN[ia] + '로 출전해요' : ib >= 0 ? '레드팀 ' + LN[ib] + '로 출전해요' : '팀 구성을 확인하고 토토도 걸어 보세요', url: SITE + '?tab=room', tag: 'pk' + d.id }; }, 'pk'); }
    var gs = +r.gs || 0, dl = gs ? Math.max(gs, pa) : pa + TOTO_WIN, open = gs ? Math.max(pa, gs) : pa;
    if (!done[k2] && now >= open && now >= dl - TOTO_WARN && now < dl) { done[k2] = now;
      send_(function (s) { var me = String(s.n || '').trim(); if (A.indexOf(me) >= 0 || B.indexOf(me) >= 0) return null;
        return { title: '🎲 토토 마감 ' + Math.max(1, Math.round((dl - now) / 60000)) + '분 전', body: name + ' · 이길 팀에 포인트를 걸어 보세요', url: SITE + '?tab=toto', tag: 'to' + d.id }; }, 'to'); }
  });
  Object.keys(done).forEach(function (k) { if (now - done[k] > 864e5 * 9) delete done[k]; });
  prop_('ROOM_DONE', JSON.stringify(done));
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
    if (b.a === 'test') { var id = String(b.id || ''); if (!/^p-[0-9a-z]{6,24}$/.test(id)) return json_({ ok: false, msg: '기기를 찾지 못했어요' });
      var q = send_(function () { return { title: '🔔 알림 시험', body: '운영진이 보낸 시험 알림이에요', url: SITE, tag: 'test' }; }, null, id);
      return json_(q.ok ? { ok: true, r: q } : { ok: false, gone: q.gone, msg: q.all ? (q.gone ? '끊긴 기기라서 목록에서 지웠어요.' : '보내지 못했어요.') : '꺼져 있거나 없는 기기예요.' }); }
    return json_({ ok: false, msg: '알 수 없는 요청' });
  } catch (x) { return json_({ ok: false, msg: '보내지 못했어요: ' + x.message }); }
}
function doGet() { return json_({ ok: true, ver: 1 }); }

/* 처음 한 번 실행: 1분마다 tick 이 돌게 트리거 만들기 */
function setup() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tick') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('tick').timeBased().everyMinutes(1).create();
  Logger.log('받는 기기: ' + subs_().length + '대');
}
/* 시험: 모든 기기에 시험 알림 */
function testSend() { Logger.log(JSON.stringify(send_(function () { return { title: '🔔 알림 시험', body: '기사단 내전 알림이 잘 와요', url: SITE }; }))); }
