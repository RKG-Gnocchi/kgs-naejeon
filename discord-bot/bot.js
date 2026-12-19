/* 기사단 운영실 디스코드 봇
 * - 읽기: pub/snap(공개 저장본), pubsu(실시간 신청) — 누구나 읽기 가능
 * - 쓰기: inbox(접수함), pubsu — 공개 화면과 똑같은 형식이라 운영진 화면이 지금처럼 처리한다. 보안 규칙 변경 없음.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Client, Events, GatewayIntentBits, EmbedBuilder, MessageFlags } from 'discord.js';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, collection, onSnapshot, addDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import {
  LINES_ALL, MODES, PEERS, nid, sgHash, psuId, hName, parseHours, parseLines, pool, tagOf,
  suText, cxText, repText, psuEntry, loadTTD, ttKey, ttName, roomText
} from './lib.js';

process.loadEnvFile?.('.env');
const { DISCORD_TOKEN, TEAM_CHANNEL_ID } = process.env;
if (!DISCORD_TOKEN) { console.error('.env 에 DISCORD_TOKEN 을 넣어 주세요.'); process.exit(1); }

/* shim.js 와 같은 공개 설정(웹 앱 키는 비밀이 아님. 권한은 firestore.rules 가 막음) */
const fb = initializeApp({
  apiKey: 'AIzaSyAY2nVfKLGqAkE-jUSAgS01QXEtfuf4_RA', authDomain: 'rkg-lol.firebaseapp.com', projectId: 'rkg-lol',
  storageBucket: 'rkg-lol.firebasestorage.app', messagingSenderId: '1092974448237', appId: '1:1092974448237:web:0c5ceac89337ff79457964'
});
const db = getFirestore(fb);

const TTD = loadTTD(fileURLToPath(new URL('../index.html', import.meta.url)));

/* 디스코드 ID ↔ 기사단원 이름·태그 */
const LINKF = fileURLToPath(new URL('./links.json', import.meta.url));
const LINKS = existsSync(LINKF) ? JSON.parse(readFileSync(LINKF, 'utf8')) : {};
const saveLinks = () => writeFileSync(LINKF, JSON.stringify(LINKS, null, 1));

/* ---------- 실시간 데이터 ---------- */
let SNAP = null, PSU = [], snapReady = false;
const SEEN = new Map(); // 방 id → 팀 구성 문자열(새로 짜인 팀만 알리려고)
onSnapshot(doc(db, 'pub/snap'), d => {
  try { SNAP = JSON.parse((d.data() || {}).j || 'null'); } catch { return; }
  const rooms = ((SNAP && SNAP.rooms) || []).filter(r => r.pick && r.pick.L && !r.end);
  const fresh = [];
  for (const r of rooms) {
    const sig = JSON.stringify(r.pick.L.map(x => [x[0], x[4]]));
    if (snapReady && SEEN.get(r.id) !== sig) fresh.push(r);
    SEEN.set(r.id, sig);
  }
  snapReady = true;
  if (fresh.length) announce(fresh).catch(e => console.warn('팀 알림 실패', e.message));
}, e => console.warn('pub/snap', e.code));
onSnapshot(collection(db, 'pubsu'), q => {
  PSU = q.docs.map(d => { try { return { _id: d.id, ...JSON.parse(d.data().j) }; } catch { return null; } }).filter(Boolean);
}, e => console.warn('pubsu', e.code));

const su = () => (SNAP && SNAP.su) || { ev: 'base', title: '', open: true };
const inbox = c => addDoc(collection(db, 'inbox'), { c, t: serverTimestamp() });
const psu = (id, e) => setDoc(doc(db, 'pubsu/' + id), { j: JSON.stringify(e), t: serverTimestamp() });
const keyOf = uid => 'dc' + sgHash(String(uid)); // 신청 때 준 키와 같아야 취소가 받아들여짐

/* index.html suList: 저장본 신청자 + 아직 저장본에 안 들어간 신청 */
function suList() {
  const S = su(), P0 = PSU.filter(x => x.ev === S.ev && x.n), X = new Set(P0.filter(x => x.x).map(x => nid(x.n)));
  const L = ((SNAP && SNAP.sl) || []).filter(x => !X.has(nid(x.n)));
  const P = P0.filter(x => !x.x).sort((a, b) => (a.at || 0) - (b.at || 0)), used = new Set();
  const out = L.map(x => { const y = P.find(p => nid(p.n) === nid(x.n)); if (!y) return x; used.add(y); return { ...x, ...y }; });
  return out.concat(P.filter(p => !used.has(p)));
}

/* 연결된 사람을 지금 명단에서 다시 찾는다(이름이 바뀌었을 수 있음) */
function me(uid) {
  const L = LINKS[uid]; if (!L) return null;
  const p = pool(SNAP).find(x => x.n === L.n) || pool(SNAP).find(x => nid(tagOf(x.g)) === nid(L.tag) && nid(x.g) === nid(L.g));
  return p ? { ...p, tag: L.tag } : null;
}

async function announce(rooms) {
  if (!TEAM_CHANNEL_ID) return;
  const ch = await client.channels.fetch(TEAM_CHANNEL_ID);
  await ch.send({ content: '⚔️ 내전 팀이 짜였어요!', embeds: rooms.slice(0, 10).map(teamEmbed) });
}
function teamEmbed(r) {
  const t = roomText(r), e = new EmbedBuilder().setDescription(t.head).setColor(0x166a42);
  if (t.B) e.addFields({ name: '🔵 A팀', value: t.A, inline: true }, { name: '🔴 B팀', value: t.B, inline: true });
  else e.addFields({ name: '팀', value: t.A });
  return e;
}

/* ---------- 명령어 ---------- */
const H = {
  async 연결(i) {
    const n = i.options.getString('이름', true).trim(), tag = i.options.getString('태그', true).trim().replace(/^#/, '');
    const p = pool(SNAP).find(x => x.n === n) || pool(SNAP).find(x => nid(x.n) === nid(n));
    if (!p) return '기사단원 명단에 “' + n + '” 이(가) 없어요. 처음이면 운영실 페이지에서 참가자 등록부터 해 주세요.';
    if (!tagOf(p.g)) return '명단에 라이엇 ID가 등록돼 있지 않아 확인할 수 없어요. 운영진에게 알려 주세요.';
    if (nid(tagOf(p.g)) !== nid(tag)) return '태그가 명단의 라이엇 ID와 달라요.';
    LINKS[i.user.id] = { n: p.n, g: p.g, tag }; saveLinks();
    return '✅ **' + p.n + '** (' + p.g + ') 으로 연결했어요.';
  },

  async 내전신청(i) {
    const p = me(i.user.id); if (!p) return '먼저 `/연결` 로 내 이름을 묶어 주세요.';
    const S = su(); if (S.open === false) return '지금은 모집이 마감됐어요.';
    const g = i.options.getString('게임') || 'sr', map = g === 'sr' ? '' : g, ar = map === 'aram';
    const r1 = ar ? '' : i.options.getString('주라인', true);
    if (!ar && !LINES_ALL.includes(r1)) return '주 라인을 골라 주세요.';
    const m = i.options.getString('방식') || 'any';
    const o = {
      n: p.n, g: p.g, t: p.t, pl: p.n, map, r1, r2: ar ? '' : parseLines(i.options.getString('부라인'), r1),
      h: parseHours(i.options.getString('시간')), m, p: !ar && m !== '1' ? (i.options.getString('피어리스') || 'any') : 'any',
      f: !ar && i.options.getBoolean('라인고정') ? 1 : 0, dm: !map && i.options.getBoolean('팀장뽑기') ? 'cap' : '',
      memo: (i.options.getString('메모') || '').slice(0, 80), k: keyOf(i.user.id), at: Date.now()
    };
    await inbox(suText(o, S));
    await psu(psuId(o), psuEntry(o, S)).catch(e => console.warn('pubsu', e.code));
    return '✅ **' + o.n + '** 신청했어요. ' + (ar ? '칼바람' : '라인 ' + [o.r1, o.r2].filter(Boolean).join('|')) +
      ' · 시간 ' + hName(o.h) + ' · ' + MODES[o.m] + (o.m !== '1' && !ar ? ' (' + PEERS[o.p] + ')' : '') + (o.f ? ' · 라인 고정' : '') +
      (o.dm ? ' · 팀장 팀뽑기' : '') + '\n다시 신청하면 새 내용으로 바뀌어요.';
  },

  async 내전취소(i) {
    const p = me(i.user.id); if (!p) return '먼저 `/연결` 로 내 이름을 묶어 주세요.';
    const S = su(), o = { n: p.n, g: p.g, k: keyOf(i.user.id), at: Date.now(), cancel: 1 };
    await inbox(cxText(o, S));
    await psu(psuId(o), psuEntry(o, S)).catch(e => console.warn('pubsu', e.code));
    return '신청 취소를 보냈어요. (웹에서 한 신청은 웹에서 취소해 주세요. 팀이 이미 짜였으면 운영진에게 알려 주세요.)';
  },

  async 신청현황() {
    const S = su(), L = suList();
    const e = new EmbedBuilder().setTitle((S.title || '다음 내전') + ' 신청자 ' + L.length + '명' + (S.open === false ? ' (마감)' : ''))
      .setColor(0x2b6cb0)
      .setDescription(L.map((x, k) => (k + 1) + '. **' + x.n + '** ' + (x.map === 'aram' ? '칼바람' : x.l || '-') + (x.t ? ' · ' + x.t : '') + ' · ' + hName(x.h)).join('\n').slice(0, 4000) || '아직 없어요.');
    return { embeds: [e] };
  },

  async 내전팀() {
    const R = ((SNAP && SNAP.rooms) || []).filter(r => r.pick && r.pick.L).slice(0, 5);
    if (!R.length) return '아직 짜인 팀이 없어요.';
    return { embeds: R.map(teamEmbed) };
  },

  async 칭호(i) {
    const p = me(i.user.id); if (!p) return '먼저 `/연결` 로 내 이름을 묶어 주세요.';
    const T = ((SNAP && SNAP.tt && SNAP.tt.t) || {})[p.n] || [], rep = ((SNAP && SNAP.tt && SNAP.tt.r) || {})[p.n] || '';
    if (!T.length) return '아직 받은 칭호가 없어요.';
    const e = new EmbedBuilder().setTitle(p.n + ' 님의 칭호 ' + T.length + '개').setColor(0xb7791f)
      .setDescription(T.map(x => (ttKey(x) === rep ? '👑 ' : '· ') + '**' + ttName(x, TTD) + '**' + (x[1] && x[0] !== 99 ? ' — ' + x[1] : '')).join('\n').slice(0, 4000))
      .setFooter({ text: '/칭호달기 로 대표 칭호를 바꿀 수 있어요' });
    return { embeds: [e] };
  },

  async 칭호달기(i) {
    const p = me(i.user.id); if (!p) return '먼저 `/연결` 로 내 이름을 묶어 주세요.';
    const k = i.options.getString('칭호', true), T = ((SNAP && SNAP.tt && SNAP.tt.t) || {})[p.n] || [];
    const e = k === '-' ? null : T.find(x => ttKey(x) === k);
    if (k !== '-' && !e) return '가진 칭호 중에서 골라 주세요.';
    await inbox(repText({ n: p.n, k: e ? k : '', tag: p.tag, at: Date.now() }, e && ttName(e, TTD)));
    return (e ? '👑 “' + ttName(e, TTD) + '” 을(를) 대표 칭호로' : '대표 칭호 내리기를') + ' 요청했어요. 운영진 화면에서 확인되면 반영돼요.';
  }
};

/* 자동완성: 이름(명단), 칭호(내 칭호) */
async function auto(i) {
  const f = i.options.getFocused(true), q = nid(f.value);
  let L = [];
  if (i.commandName === '연결') L = pool(SNAP).filter(p => nid(p.n).includes(q)).map(p => ({ name: p.n, value: p.n }));
  if (i.commandName === '칭호달기') {
    const p = me(i.user.id), T = p ? ((SNAP && SNAP.tt && SNAP.tt.t) || {})[p.n] || [] : [];
    L = [{ name: '(대표 칭호 내리기)', value: '-' }].concat(T.map(x => ({ name: (ttName(x, TTD) + (x[1] && x[0] !== 99 ? ' · ' + x[1] : '')).slice(0, 100), value: ttKey(x) })))
      .filter(c => nid(c.name).includes(q));
  }
  await i.respond(L.slice(0, 25));
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
client.on('interactionCreate', async i => {
  try {
    if (i.isAutocomplete()) return await auto(i);
    if (!i.isChatInputCommand() || !H[i.commandName]) return;
    if (!SNAP) return await i.reply({ content: '운영실 데이터를 아직 못 불러왔어요. 잠시 뒤 다시 해 주세요.', flags: MessageFlags.Ephemeral });
    const pub = ['신청현황', '내전팀'].includes(i.commandName);
    await i.deferReply(pub ? {} : { flags: MessageFlags.Ephemeral });
    const r = await H[i.commandName](i);
    await i.editReply(typeof r === 'string' ? { content: r } : r);
  } catch (e) {
    console.error(i.commandName, e);
    const msg = { content: '처리하지 못했어요. 잠시 뒤 다시 해 주세요. (' + (e.code || e.message) + ')' };
    if (i.deferred || i.replied) await i.editReply(msg).catch(() => {}); else if (i.isRepliable?.()) await i.reply({ ...msg, flags: MessageFlags.Ephemeral }).catch(() => {});
  }
});
client.once(Events.ClientReady, c => console.log('봇 켜짐: ' + c.user.tag + ' · 칭호 ' + TTD.length + '종'));
client.login(DISCORD_TOKEN);
