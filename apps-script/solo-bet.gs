/* 솔랭 챌린지 서버 — Google Apps Script (구글 시트에 붙어 있는 스크립트)
 *
 * 하는 일
 *  - 10분마다 참가자 솔로 랭크(티어·LP·승패)를 라이엇 API에서 읽어 'snaps' 시트에 쌓는다(바뀐 경우만).
 *  - bet.html 이 GET 으로 읽어 가는 JSON(규칙·참가자·기록)을 내준다.
 *  - bet.html 의 참가 등록(POST)을 받아 라이엇 ID → PUUID 를 찾아 'players' 시트에 넣는다.
 *  - bet.html 의 후원 신청(POST)을 'spons' 시트에 넣고, 운영진이 승인하면 후원 목록에 보인다.
 *
 * 라이엇 API 키는 코드에 넣지 말고 [프로젝트 설정 → 스크립트 속성]에 RIOT_KEY 로 넣는다.
 * 개인 키(Personal API Key)는 만료되지 않는다. 개발용 키를 쓸 때는 24시간마다 새 키로 RIOT_KEY 만 바꾸면 된다.
 */

/* ---------- 규칙 기본값: 처음 한 번만 쓰이고, 그 뒤로는 bet.html 의 [관리]에서 바꾼 값(스크립트 속성 RULE)을 씀 ---------- */
var CONFIG = {
  title: '12월 솔랭 챌린지',
  from: '2026-12-10T00:00:00+09:00',   // 시작(한국 시각)
  to: '2026-12-24T00:00:00+09:00',     // 끝(이 시각 직전까지)
  min: 10,                             // 순위에 들어가는 최소 판 수
  stake: '꼴찌가 다음 내전 피자',
  maxPlayers: 20,
  open: true,                          // 참가 등록 받기
  mode: 'lp',                          // 승부 기준: 'lp' = LP 변동, 'wl' = 승패(승−패)
  teamScore: 'sum',                    // 팀 점수: 'sum' = 팀원 합계, 'avg' = 팀원 평균
  kind: 'team'                         // 대결 방식: 'team' = 팀전(팀 순위도 냄), 'solo' = 개인전(팀 없이 개인 순위만)
};
var VER = '2026-12-14b 개인전·전체 삭제';
var GRACE = 10 * 60 * 1000;          // 끝 시각 뒤 이만큼 안에 잡힌 기록까지 정산에 넣음(10분마다 확인하므로)   // …/exec 응답의 "ver" 로 지금 도는 코드 확인
var CK = 'data-v6';                  // 응답 캐시 이름(코드가 바뀌면 같이 바꿔 예전 캐시를 안 씀)
var PLATFORM = 'kr', REGION = 'asia';
var FB_PROJECT = 'rkg-lol';   // 기사단 내전 사이트의 Firebase 프로젝트(운영진 확인용)
var KT = { IRON: '아이언', BRONZE: '브론즈', SILVER: '실버', GOLD: '골드', PLATINUM: '플래티넘', EMERALD: '에메랄드', DIAMOND: '다이아몬드', MASTER: '마스터', GRANDMASTER: '그랜드마스터', CHALLENGER: '챌린저' }, KR = { IV: '4', III: '3', II: '2', I: '1' };
function tierTxt_(x) { return (KT[x.tier] || x.tier) + (/MASTER|CHALLENGER/.test(x.tier) ? '' : ' ' + (KR[x.rank] || x.rank)) + ' ' + x.lp + 'LP'; }

/* ---------- 시트 ---------- */
var PH = ['name', 'riotId', 'puuid', 'registeredAt', 'team', 'dq'];
var SH = ['time', 'puuid', 'tier', 'rank', 'lp', 'wins', 'losses'];
var SPH = ['id', 'at', 'name', 'cond', 'body', 'st'];   // 후원: st = 'wait'(승인 대기) | 'ok'(승인)
var SPON_WAIT_MAX = 30;                                  // 승인 대기 중인 후원 신청 최대 개수(도배 막기)
function sheet_(name, head) {
  var ss = SpreadsheetApp.getActive(), s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.appendRow(head); s.setFrozenRows(1); }
  return s;
}
function rows_(name, head) { var v = sheet_(name, head).getDataRange().getValues(); v.shift(); return v; }
function players_() {
  return rows_('players', PH).filter(function (r) { return r[2]; })
    .map(function (r) { return { n: String(r[0]), g: String(r[1]), puuid: String(r[2]), at: +r[3] || 0, t: String(r[4] || '').trim(), dq: dqParse_(r[5]) }; });
}
function dqParse_(x) {
  var s = String(x || '').trim(); if (!s) return null;
  try { var o = JSON.parse(s); if (o && (o.t === 'lp' || o.t === 'wl')) return { t: o.t, v: Math.max(0, +o.v || 0) }; } catch (_) {}
  return { t: 'lp', v: 100 };
}
function spons_() {
  return rows_('spons', SPH).filter(function (r) { return r[0]; })
    .map(function (r) { return { id: String(r[0]), at: +r[1] || 0, n: String(r[2] || ''), c: String(r[3] || ''), b: String(r[4] || ''), ok: String(r[5]) === 'ok' ? 1 : 0 }; });
}
function snaps_() {
  return rows_('snaps', SH).map(function (r) {
    return { t: +r[0] || 0, puuid: String(r[1]), tier: String(r[2] || ''), rank: String(r[3] || ''), lp: +r[4] || 0, w: +r[5] || 0, l: +r[6] || 0 };
  });
}
function prop_(k, v) { var P = PropertiesService.getScriptProperties(); if (v === undefined) return P.getProperty(k); if (v === null) P.deleteProperty(k); else P.setProperty(k, String(v)); }

function rule_() {
  var r = {}; try { r = JSON.parse(prop_('RULE') || '{}') || {}; } catch (_) {}
  return { title: r.title || CONFIG.title, from: +r.from || Date.parse(CONFIG.from), to: +r.to || Date.parse(CONFIG.to),
    min: r.min != null ? +r.min : CONFIG.min, stake: r.stake != null ? r.stake : CONFIG.stake,
    note: r.note != null ? String(r.note) : '',
    max: r.max != null ? +r.max : CONFIG.maxPlayers, open: r.open != null ? !!r.open : CONFIG.open, mode: r.mode === 'wl' || r.mode === 'lp' ? r.mode : CONFIG.mode, ts: r.ts === 'avg' || r.ts === 'sum' ? r.ts : CONFIG.teamScore, kind: r.kind === 'solo' || r.kind === 'team' ? r.kind : CONFIG.kind };
}

/* ---------- 라이엇 API ---------- */
function riot_(url) {
  var key = prop_('RIOT_KEY');
  if (!key) { var e0 = new Error('라이엇 API 키(RIOT_KEY)가 스크립트 속성에 없어요.'); e0.code = 'NO_KEY'; throw e0; }
  var r = UrlFetchApp.fetch(url, { headers: { 'X-Riot-Token': key.trim() }, muteHttpExceptions: true });
  var c = r.getResponseCode();
  if (c === 200) return JSON.parse(r.getContentText());
  if (c === 404) return null;
  var e = new Error(c === 401 || c === 403 ? '라이엇 API 키가 만료됐거나 잘못됐어요. developer.riotgames.com 에서 키를 확인해 스크립트 속성 RIOT_KEY 를 바꿔 주세요.'
    : c === 429 ? '라이엇 API 호출 한도를 넘었어요. 잠시 뒤 다시 시도합니다.' : '라이엇 API 오류 (' + c + ')');
  e.code = c; throw e;
}
function account_(riotId) {
  var i = riotId.lastIndexOf('#'), name = riotId.slice(0, i).trim(), tag = riotId.slice(i + 1).trim();
  return riot_('https://' + REGION + '.api.riotgames.com/riot/account/v1/accounts/by-riot-id/' + encodeURIComponent(name) + '/' + encodeURIComponent(tag));
}
function solo_(puuid) {
  var a = riot_('https://' + PLATFORM + '.api.riotgames.com/lol/league/v4/entries/by-puuid/' + encodeURIComponent(puuid)) || [];
  for (var i = 0; i < a.length; i++) if (a[i].queueType === 'RANKED_SOLO_5x5')
    return { tier: a[i].tier, rank: a[i].rank, lp: a[i].leaguePoints, w: a[i].wins, l: a[i].losses };
  return { tier: '', rank: '', lp: 0, w: 0, l: 0 };   // 언랭(배치 전)
}

/* ---------- 10분마다: 바뀐 사람만 기록 ---------- */
function poll() {
  var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return;
  try {
    var P = players_(), S = snaps_(), last = {}, out = [], now = Date.now(), err = '';
    if (now > rule_().to + GRACE) { prop_('LAST_POLL', now); prop_('LAST_ERR', null); return; }   // 끝난 챌린지는 더 기록하지 않음
    S.forEach(function (s) { last[s.puuid] = s; });
    P.forEach(function (p) {
      if (err) return;
      try {
        var x = solo_(p.puuid), o = last[p.puuid];
        if (!o || o.tier !== x.tier || o.rank !== x.rank || o.lp !== x.lp || o.w !== x.w || o.l !== x.l)
          out.push([now, p.puuid, x.tier, x.rank, x.lp, x.w, x.l]);
      } catch (e) { err = e.message; }
      Utilities.sleep(60);
    });
    if (out.length) { var sh = sheet_('snaps', SH); sh.getRange(sh.getLastRow() + 1, 1, out.length, SH.length).setValues(out); }
    prop_('LAST_POLL', now); prop_('LAST_ERR', err || null);
    CacheService.getScriptCache().remove(CK);
  } finally { lock.releaseLock(); }
}

/* ---------- bet.html 이 읽는 JSON ---------- */
function data_() {
  var c = CacheService.getScriptCache(), hit = c.get(CK); if (hit) return hit;
  var RU = rule_(), from = RU.from, P = players_(), S = snaps_(), by = {};
  S.forEach(function (s) { (by[s.puuid] = by[s.puuid] || []).push(s); });
  var players = P.map(function (p) {
    var A = (by[p.puuid] || []).sort(function (a, b) { return a.t - b.t; });
    /* 기준점: 시작 직전 마지막 기록(없으면 시작 뒤 첫 기록)부터 */
    var k = 0; for (var i = 0; i < A.length; i++) if (A[i].t <= from) k = i;
    return { n: p.n, g: p.g, at: p.at, t: p.t, dq: p.dq || 0, s: A.slice(k).filter(function (s, i) { return i === 0 || s.t <= RU.to + GRACE; }).map(function (s) { return [s.t, s.tier, s.rank, s.lp, s.w, s.l]; }) };
  });
  var out = JSON.stringify({ ok: true, ver: VER, grace: GRACE, rule: RU, admin: !!prop_('ADMIN_PW'),
    status: { at: +prop_('LAST_POLL') || 0, err: prop_('LAST_ERR') || '' }, players: players, spons: spons_(), now: Date.now() });
  try { c.put(CK, out, 60); } catch (_) {}
  return out;
}
function json_(o) { return ContentService.createTextOutput(typeof o === 'string' ? o : JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doGet() { try { return json_(data_()); } catch (e) { return json_({ ok: false, msg: e.message }); } }

/* ---------- 참가 등록 ---------- */
function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (b.a === 'admin') return json_(admin_(b));
    if (b.a === 'spon') return json_(sponAdd_(b, lock));
    if (b.a !== 'reg') return json_({ ok: false, msg: '알 수 없는 요청이에요.' });
    var RU = rule_();
    if (!RU.open) return json_({ ok: false, msg: '지금은 참가 등록을 받지 않아요.' });
    var n = String(b.n || '').trim().slice(0, 20), g = String(b.g || '').trim().replace(/\s*#\s*/, '#').slice(0, 40);
    if (!n) return json_({ ok: false, msg: '이름을 적어 주세요.' });
    if (!/^[^#]{2,16}#[^#]{2,5}$/.test(g)) return json_({ ok: false, msg: '라이엇 ID를 “닉네임#태그” 형식으로 적어 주세요.' });
    if (Date.now() >= RU.to) return json_({ ok: false, msg: '챌린지가 끝났어요.' });
    if (!lock.tryLock(20000)) return json_({ ok: false, msg: '잠시 뒤 다시 눌러 주세요.' });
    var P = players_(), low = function (s) { return String(s).replace(/\s+/g, '').toLowerCase(); };
    if (P.length >= RU.max) return json_({ ok: false, msg: '참가 인원(' + RU.max + '명)이 다 찼어요.' });
    if (P.some(function (p) { return low(p.n) === low(n); })) return json_({ ok: false, msg: '이미 등록된 이름이에요.' });
    var acc = account_(g);
    if (!acc || !acc.puuid) return json_({ ok: false, msg: '라이엇 ID “' + g + '”를 찾지 못했어요. 닉네임과 태그를 확인해 주세요.' });
    if (P.some(function (p) { return p.puuid === acc.puuid; })) return json_({ ok: false, msg: '이미 등록된 라이엇 계정이에요.' });
    var id = acc.gameName + '#' + acc.tagLine, x = solo_(acc.puuid), now = Date.now();
    sheet_('players', PH).appendRow([n, id, acc.puuid, now]);
    sheet_('snaps', SH).appendRow([now, acc.puuid, x.tier, x.rank, x.lp, x.w, x.l]);
    CacheService.getScriptCache().remove(CK);
    return json_({ ok: true, msg: n + ' 님(' + id + ')을 등록했어요. ' + (x.tier ? '지금 ' + tierTxt_(x) : '아직 솔로 랭크 배치 전이에요') + '.' });
  } catch (err) { return json_({ ok: false, msg: err.message || String(err) }); }
  finally { try { lock.releaseLock(); } catch (_) {} }
}

/* ---------- 후원 신청: 이름·조건·내용만 받아 '승인 대기'로 넣는다(운영진이 승인해야 후원 목록에 들어감) ---------- */
function sponAdd_(b, lock) {
  var clean = function (x, n) { return String(x || '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, n); };
  var n = clean(b.n, 20), c = clean(b.c, 60), body = clean(b.b, 120);
  if (!n) return { ok: false, msg: '후원자 이름을 적어 주세요.' };
  if (!c) return { ok: false, msg: '후원 조건을 적어 주세요. (예: 1등에게, 꼴찌 탈출한 사람에게)' };
  if (!body) return { ok: false, msg: '후원 내용을 적어 주세요. (예: 치킨 기프티콘)' };
  var cache = CacheService.getScriptCache();
  if (cache.get('sponT')) return { ok: false, msg: '방금 다른 신청이 들어왔어요. 몇 초 뒤 다시 눌러 주세요.' };
  if (!lock.tryLock(20000)) return { ok: false, msg: '잠시 뒤 다시 눌러 주세요.' };
  var S = spons_(), low = function (x) { return String(x).replace(/\s+/g, '').toLowerCase(); };
  if (S.filter(function (x) { return !x.ok; }).length >= SPON_WAIT_MAX) return { ok: false, msg: '승인 대기 중인 신청이 너무 많아요. 운영진이 확인한 뒤 다시 신청해 주세요.' };
  if (S.some(function (x) { return low(x.n) === low(n) && low(x.c) === low(c) && low(x.b) === low(body); })) return { ok: false, msg: '같은 내용의 후원 신청이 이미 있어요.' };
  var id = 's' + Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36);
  sheet_('spons', SPH).appendRow([id, Date.now(), n, c, body, 'wait']);
  cache.put('sponT', '1', 5); cache.remove(CK);
  return { ok: true, msg: n + ' 님의 후원 신청을 받았어요. 운영진이 확인하면 후원 목록에 올라가요. 고마워요!' };
}

/* ---------- 운영진 확인: 기사단 내전 운영진 페이지의 로그인 토큰으로 Firestore cfg/roles(운영진만 읽기 가능)를 읽어 봄 ---------- */
function staff_(tok) {
  var c = CacheService.getScriptCache(), k = 'tk' + String(tok).slice(-60);
  if (c.get(k)) return true;
  var r = UrlFetchApp.fetch('https://firestore.googleapis.com/v1/projects/' + FB_PROJECT + '/databases/(default)/documents/cfg/roles',
    { headers: { Authorization: 'Bearer ' + tok }, muteHttpExceptions: true });
  var ok = r.getResponseCode() === 200;
  if (ok) c.put(k, '1', 300);
  return ok;
}

/* ---------- 관리: bet.html [관리](비밀번호 ADMIN_PW) 또는 기사단 내전 운영진 페이지(로그인 토큰) ---------- */
function admin_(b) {
  var pw = prop_('ADMIN_PW'), c = CacheService.getScriptCache(), bad = +(c.get('pwbad') || 0);
  if (b.tok) { if (!staff_(b.tok)) return { ok: false, msg: '운영진 로그인을 확인하지 못했어요. 운영진 페이지를 새로고침한 뒤 다시 시도해 주세요.' }; }
  else if (!pw) return { ok: false, msg: '관리자 비밀번호(ADMIN_PW)가 스크립트 속성에 없어요. Apps Script 프로젝트 설정에서 먼저 넣어 주세요.' };
  else if (bad >= 5) return { ok: false, msg: '비밀번호를 여러 번 틀렸어요. 10분 뒤 다시 시도해 주세요.' };
  else if (String(b.pw || '') !== pw) { c.put('pwbad', String(bad + 1), 600); return { ok: false, msg: '비밀번호가 틀렸어요.' }; }
  var lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return { ok: false, msg: '잠시 뒤 다시 눌러 주세요.' };
  try {
    var op = b.op, msg = '';
    if (op === 'check') msg = '관리 모드로 들어왔어요.';
    else if (op === 'rule') {
      var r = b.rule || {}, from = +r.from, to = +r.to;
      if (!from || !to || to <= from) return { ok: false, msg: '시작과 끝 시각을 확인해 주세요(끝이 시작보다 뒤여야 해요).' };
      var o = { title: String(r.title || '').trim().slice(0, 40) || CONFIG.title, from: from, to: to,
        min: Math.max(0, Math.min(500, Math.round(+r.min || 0))), stake: String(r.stake || '').trim().slice(0, 60), note: String(r.note || '').replace(/\r\n?/g, '\n').trim().slice(0, 2000),
        max: Math.max(1, Math.min(50, Math.round(+r.max || 20))), open: !!r.open, mode: r.mode === 'wl' ? 'wl' : 'lp', ts: r.ts === 'avg' ? 'avg' : 'sum', kind: r.kind === 'solo' ? 'solo' : 'team' };
      prop_('RULE', JSON.stringify(o)); msg = '설정을 저장했어요.';
    } else if (op === 'delall') {
      /* 참가자 모두 지우기: players 시트와 그 기록(snaps)을 비움. 규칙·후원은 그대로 */
      /* 고정된 제목 줄만 남기고 줄을 모두 지우면 구글 시트가 거부함("고정되지 않은 행을 모두 삭제할 수 없습니다") → 2번째 줄은 내용만 비우고 3번째 줄부터 지움 */
      var cnt0 = 0;['players', 'snaps'].forEach(function (nm) { var s0 = sheet_(nm, nm === 'players' ? PH : SH), last = s0.getLastRow(); if (last > 1) {
        if (nm === 'players') cnt0 = players_().length;
        s0.getRange(2, 1, last - 1, Math.max(1, s0.getLastColumn())).clearContent(); if (last > 2) s0.deleteRows(3, last - 2); } });
      msg = '참가자 ' + cnt0 + '명과 그 기록을 모두 지웠어요.';
    } else if (op === 'teams') {
      var sh2 = sheet_('players', PH), v2 = sh2.getDataRange().getValues(), m = b.m || {}, cnt = 0, low2 = function (s) { return String(s).replace(/\s+/g, '').toLowerCase(); }, mm = {};
      Object.keys(m).forEach(function (k) { mm[low2(k)] = String(m[k] || '').trim().slice(0, 20); });
      if (String(v2[0][4] || '') !== 'team') sh2.getRange(1, 5).setValue('team');
      for (var r2 = 1; r2 < v2.length; r2++) { var key = low2(v2[r2][0]); if (key in mm) { sh2.getRange(r2 + 1, 5).setValue(mm[key]); cnt++; } }
      msg = cnt + '명의 팀을 저장했어요.';
    } else if (op === 'del' || op === 'ren' || op === 'team' || op === 'dq') {
      var sh = sheet_('players', PH), v = sh.getDataRange().getValues(), low = function (s) { return String(s).replace(/\s+/g, '').toLowerCase(); }, row = -1;
      for (var i = 1; i < v.length; i++) if (low(v[i][0]) === low(b.n)) { row = i; break; }
      if (row < 0) return { ok: false, msg: '“' + b.n + '” 참가자를 찾지 못했어요.' };
      if (op === 'del') { sh.deleteRow(row + 1); msg = '“' + b.n + '” 님을 뺐어요.'; }
      else if (op === 'dq') {
        if (String(v[0][4] || '') !== 'team') sh.getRange(1, 5).setValue('team');
        if (String(v[0][5] || '') !== 'dq') sh.getRange(1, 6).setValue('dq');
        var dt = b.t === 'wl' ? 'wl' : 'lp', dv = Math.max(0, Math.min(100000, Math.round(+b.v || 0)));
        sh.getRange(row + 1, 6).setValue(b.on ? JSON.stringify({ t: dt, v: dv }) : '');
        msg = b.on ? '“' + b.n + '” 님을 실격 처리했어요(' + (dt === 'wl' ? '승−패 −' + dv : 'LP −' + dv) + ', 팀 점수에 포함, 전체 순위에서 제외).' : '“' + b.n + '” 님의 실격을 풀었어요.';
      }
      else if (op === 'team') {
        var tm = String(b.team || '').trim().slice(0, 20);
        if (String(v[0][4] || '') !== 'team') sh.getRange(1, 5).setValue('team');
        sh.getRange(row + 1, 5).setValue(tm); msg = tm ? '“' + b.n + '” 님을 “' + tm + '” 팀에 넣었어요.' : '“' + b.n + '” 님을 팀에서 뺐어요.';
      }
      else {
        var nn = String(b.nn || '').trim().slice(0, 20); if (!nn) return { ok: false, msg: '새 이름을 적어 주세요.' };
        for (var j = 1; j < v.length; j++) if (j !== row && low(v[j][0]) === low(nn)) return { ok: false, msg: '이미 있는 이름이에요.' };
        sh.getRange(row + 1, 1).setValue(nn); msg = '“' + b.n + '” → “' + nn + '”(으)로 바꿨어요.';
      }
    } else if (op === 'spon') {
      /* 후원 승인(st:'ok') · 승인 취소(st:'wait') · 지우기/거절(st:'del') */
      var sp = sheet_('spons', SPH), sv = sp.getDataRange().getValues(), srow = -1;
      for (var q = 1; q < sv.length; q++) if (String(sv[q][0]) === String(b.id)) { srow = q; break; }
      if (srow < 0) return { ok: false, msg: '그 후원 신청을 찾지 못했어요. 새로고침해 주세요.' };
      var who = '“' + sv[srow][2] + '” 님의 후원';
      if (b.st === 'del') { sp.deleteRow(srow + 1); msg = who + '을 지웠어요.'; }
      else if (b.st === 'ok' || b.st === 'wait') { sp.getRange(srow + 1, 6).setValue(b.st); msg = b.st === 'ok' ? who + '을 승인했어요. 후원 목록에 올라가요.' : who + '을 승인 대기로 되돌렸어요.'; }
      else return { ok: false, msg: '알 수 없는 후원 처리예요.' };
    } else return { ok: false, msg: '알 수 없는 관리 요청이에요.' };
    c.remove(CK); if (!b.tok) c.remove('pwbad');
    return { ok: true, msg: msg };
  } finally { lock.releaseLock(); }
}

/* ---------- 처음 한 번 실행: 시트 만들기 + 10분 트리거 ---------- */
function setup() {
  sheet_('players', PH); sheet_('snaps', SH); sheet_('spons', SPH);
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'poll') ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('poll').timeBased().everyMinutes(10).create();
  poll();
}
/* 키가 잘 들어갔는지 확인: 실행하면 로그에 내 계정 정보가 나온다(라이엇 ID 를 바꿔서 실행) */
/* 편집기에서 실행: 지금 저장된 코드의 버전과 규칙이 로그에 나옴 */
function checkVersion() { Logger.log(VER + ' / ' + JSON.stringify(rule_())); }
function testKey() { Logger.log(JSON.stringify(account_('Hide on bush#KR1'))); }
