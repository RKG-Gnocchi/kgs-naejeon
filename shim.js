/* 기사단 내전 — Claude artifact 런타임(window.claude) 대체: Firebase(Auth + Firestore)
 * - 운영진(cfg/roles 의 owner/editors 이메일)으로 구글 로그인하면 관리자 화면, 아니면 공개 화면
 * - DB 문서는 {j: JSON 문자열} 로 저장(Firestore 는 배열 안 배열을 못 넣기 때문)
 * - 공개 화면의 신청·결과·토토·건의 링크(INBOX 주소)를 가로채 inbox 컬렉션에 저장
 * - 관리자 화면이 쓰던 구글 시트 읽기/쓰기, 공개 화면 갱신 예약 작업을 Firestore 로 대신함 */
(function(){
'use strict';
const CFG={apiKey:"AIzaSyAY2nVfKLGqAkE-jUSAgS01QXEtfuf4_RA",authDomain:"rkg-lol.firebaseapp.com",projectId:"rkg-lol",
  storageBucket:"rkg-lol.firebasestorage.app",messagingSenderId:"1092974448237",appId:"1:1092974448237:web:0c5ceac89337ff79457964"};
const INBOX_URL='https://script.google.com/macros/s/INBOX/exec';
const GRANGE="'설문지 응답 시트1'!A2:B",SGLOGR="'건의 답변'!A2:B",SGLOGA="'건의 답변'!A:B";
if(!window.firebase){console.warn('firebase SDK 없음');return;}
firebase.initializeApp(CFG);
/* ---------- 보안 1: App Check(reCAPTCHA v3) — 우리 사이트에서 온 요청만 DB 가 받게. 사이트 키를 넣으면 켜짐(비어 있으면 꺼짐) ---------- */
const RECAPTCHA_KEY='';/* 디스코드 로그인 원인 확인 위해 잠시 끔. 다시 켤 땐 '6LeG4FEuAAAAAIHRyd6UD40de8-liqu8KQRemoqN' */
try{if(RECAPTCHA_KEY&&firebase.appCheck)firebase.appCheck().activate(new firebase.appCheck.ReCaptchaV3Provider(RECAPTCHA_KEY),true);}catch(e){console.warn('appcheck',e);}
const auth=firebase.auth(),fs=firebase.firestore(),TS=firebase.firestore.Timestamp,SV=()=>firebase.firestore.FieldValue.serverTimestamp();
const KST=9*36e5,low=s=>String(s||'').trim().toLowerCase();

/* ---------- 로그인 · 권한 ---------- */
/* 앱(홈 화면 설치)에서 새로고침 때 로그인이 풀리지 않게: 로그인 저장 방식을 '이 기기에 계속 저장'으로 고정하고, 브라우저가 저장 공간을 지우지 않게 요청 */
const STANDALONE=(()=>{try{return matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;}catch(_){return false;}})();
const persistP=(()=>{try{return Promise.resolve(auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL)).catch(()=>{});}catch(_){return Promise.resolve();}})();
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});}catch(_){}
let ROLE=null;
/* ---------- 보안 2: 익명 로그인 — 공개 화면 방문자에게 보이지 않는 익명 계정을 붙여, 실시간 신청 줄·사과게임 기록·알림 기기는
   만든 사람(같은 브라우저)만 고칠 수 있게(o = 익명 uid). 익명 계정은 운영진 권한이 없고 화면에도 안 보임 ---------- */
let ANON=null;
window.kgsAuth=()=>{const c=auth.currentUser;if(c)return Promise.resolve(c);if(!auth.signInAnonymously)return Promise.resolve(null);
  /* 익명 로그인이 4초 안에 안 끝나면 기다리지 않고 진행(접수함은 로그인 없이도 받음 → 신청이 멈추지 않게) */
  const p=ANON||(ANON=auth.signInAnonymously().then(r=>r&&r.user).catch(e=>{ANON=null;console.warn('anon',e&&e.code,e&&e.message);return null;}));
  return Promise.race([p,new Promise(r=>setTimeout(()=>{console.warn('anon: 4초 넘음, 로그인 없이 진행');r(null);},4000))]);};
window.kgsUid=()=>{const c=auth.currentUser;return c?c.uid:'';};
/* ---------- 디스코드 로그인(선택): 알림 서버(Apps Script)가 디스코드 확인 뒤 Firebase 토큰을 #dctok= 로 넘겨줌. uid = dc_<디스코드ID>, 운영진 권한 없음 ---------- */
const DC_APP='1583853604119519372',DC_REDIRECT='https://kgs-bot.naejeon.workers.dev/login';/* Cloudflare Worker 가 디스코드 로그인을 받음 */
const DCH=(()=>{try{const m=location.hash.match(/dctok=([^&]+)&st=([^&]*)/);if(!m)return null;history.replaceState(null,'',location.pathname+location.search);return {t:decodeURIComponent(m[1]),s:decodeURIComponent(m[2])};}catch(_){return null;}})();
window.kgsDC={
  user:()=>{const c=auth.currentUser;return c&&/^dc_/.test(c.uid)?c:null;},
  info:async()=>{const c=window.kgsDC.user();if(!c)return null;let cl={};try{cl=(await c.getIdTokenResult()).claims||{};}catch(_){}return {uid:c.uid,id:cl.dc||c.uid.slice(3),dn:cl.dn||''};},
  login:()=>{const st=Math.random().toString(36).slice(2,12);try{localStorage.setItem('kgs-dcst',st);}catch(_){}
    location.href='https://discord.com/oauth2/authorize?'+new URLSearchParams({client_id:DC_APP,redirect_uri:DC_REDIRECT,response_type:'code',scope:'identify guilds.members.read',state:st,prompt:'none'});},
  logout:async()=>{try{await auth.signOut();}catch(_){}location.reload();}};
/* App Check(reCAPTCHA)는 화면(body)이 생긴 뒤에야 확인표를 만들 수 있어서, 화면이 준비된 다음 로그인 */
const domReady=()=>document.body?Promise.resolve():new Promise(r=>document.addEventListener('DOMContentLoaded',()=>r(),{once:true}));
const dcIn=DCH?(async()=>{await domReady();let st='';try{st=localStorage.getItem('kgs-dcst')||'';localStorage.removeItem('kgs-dcst');}catch(_){}
  const say=t=>setTimeout(()=>{try{alert(t);}catch(_){toast(t,1);}},300);
  if(!st||st!==DCH.s){say('디스코드 로그인을 확인하지 못했어요(시작한 창과 돌아온 창이 달라요). 같은 창에서 다시 시도해 주세요.');return;}
  /* 네트워크 오류면 잠깐 기다렸다 최대 3번 다시 시도(페이지가 막 열릴 때 요청이 끊기는 경우가 있음) */
  const tryIn=async n=>{try{return await auth.signInWithCustomToken(DCH.t);}catch(e){if(n<3&&e&&e.code==='auth/network-request-failed'){await new Promise(r=>setTimeout(r,1500*n));return tryIn(n+1);}throw e;}};
  try{const prev=auth.currentUser;await tryIn(1);console.log('[디스코드] 로그인',auth.currentUser&&auth.currentUser.uid,'이전',prev&&(prev.email||prev.uid));
    setTimeout(()=>toast('디스코드로 로그인했어요.'),800);}
  catch(e){console.warn('[디스코드] 로그인 실패',e);say('디스코드 로그인 실패: '+((e&&(e.code||e.message))||'오류')+(e&&e.code==='auth/network-request-failed'?'\n\n광고 차단·보안 확장 프로그램을 끄거나 다른 브라우저(폰)에서 다시 시도해 주세요.':''));}})():Promise.resolve();
const authReady=new Promise(res=>{Promise.all([persistP,dcIn]).then(()=>{const un=auth.onAuthStateChanged(async u=>{un();
  if(u&&(u.isAnonymous||/^dc_/.test(u.uid)))u=null;
  if(u){let r={};try{const s=await fs.doc('cfg/roles').get();r=s.exists?s.data():{};}catch(_){}
    const e=low(u.email),own=(r.owner||[]).map(low).includes(e),ed=own||(r.editors||[]).map(low).includes(e);
    ROLE={u,email:u.email||'',owner:own,edit:ed};
    if(ed)fs.doc('users/'+u.uid).set(enc({name:u.displayName||u.email||'',email:u.email||''})).catch(()=>{});}
  try{if(ROLE&&ROLE.edit)localStorage.setItem('kgs-staff',ROLE.email);}catch(_){}
  res(ROLE);if(!ROLE)setTimeout(()=>window.kgsAuth(),300);});});});

/* ---------- DB 래퍼(claude.use('db') 와 같은 모양) ---------- */
function enc(d){return {j:JSON.stringify(d===undefined?{}:d),u:Date.now()};}
function dec(d){if(d&&typeof d.j==='string'){try{return JSON.parse(d.j);}catch(_){return {};}}return d;}
function dsnap(s){return {exists:s.exists,id:s.id,data:()=>s.exists?dec(s.data()):undefined};}
function csnap(q){const docs=q.docs.map(dsnap);return {docs,size:docs.length,empty:!docs.length,forEach:f=>docs.forEach(f)};}
function docW(path){const r=fs.doc(path);return {id:r.id,path,
  get:async()=>dsnap(await r.get()),
  set:d=>r.set(enc(d)),
  update:d=>fs.runTransaction(async tx=>{const s=await tx.get(r);if(!s.exists)throw {code:'not_found',message:'no document '+path};
    const cur=dec(s.data())||{};Object.keys(d||{}).forEach(k=>{const v=d[k];if(v&&typeof v==='object'&&v.__delete__===true)delete cur[k];else cur[k]=v;});tx.set(r,enc(cur));}),
  delete:()=>r.delete(),
  onSnapshot:(n,e)=>r.onSnapshot(s=>n(dsnap(s)),e||(()=>{}))};}
function colW(name){const c=fs.collection(name);return {id:name,
  doc:id=>docW(name+'/'+(id||c.doc().id)),
  get:async()=>csnap(await c.get()),
  add:async d=>{const ref=c.doc();await ref.set(enc(d));return docW(name+'/'+ref.id);},
  onSnapshot:(n,e)=>c.onSnapshot(q=>n(csnap(q)),e||(()=>{}))};}
const DBW={doc:docW,collection:colW};

/* ---------- 사용자 ---------- */
const USER={id:async()=>ROLE&&ROLE.u.uid,isOwner:()=>!!(ROLE&&ROLE.owner),canEdit:()=>!!(ROLE&&ROLE.edit),can:()=>true,
  profiles:async ids=>{const o={};await Promise.all((ids||[]).map(async id=>{try{const s=await fs.doc('users/'+id).get();if(s.exists)o[id]={name:(dec(s.data())||{}).name||''};}catch(_){}}));return o;}};

/* ---------- 예전 구글 시트 자리: inbox(접수함) · sglog(건의 답변 기록) ---------- */
const p2=n=>String(n).padStart(2,'0');
function tsInbox(ms){const d=new Date(ms+KST),h=d.getUTCHours();
  return d.getUTCFullYear()+'. '+(d.getUTCMonth()+1)+'. '+d.getUTCDate()+' '+(h<12?'오전':'오후')+' '+(h%12||12)+':'+p2(d.getUTCMinutes())+':'+p2(d.getUTCSeconds());}
function tsLog(ms){return new Date(ms+KST).toISOString().slice(0,19).replace('T',' ');}
const tms=t=>t&&t.toMillis?t.toMillis():(+t||Date.now());
const LIVE={};
function live(col,fmt){if(LIVE[col])return LIVE[col].ready;const o=LIVE[col]={rows:[]};
  o.ready=new Promise(res=>{fs.collection(col).orderBy('t').onSnapshot(q=>{
    o.rows=q.docs.map(d=>{const x=d.data({serverTimestamps:'estimate'});return [x.ts||fmt(tms(x.t)),String(x.c||'')];});o.raw=q.docs;res();
      /* 새 줄이 들어오면 화면에 알림 → 운영진 화면이 백그라운드여도 바로 처리 */
      try{window.dispatchEvent(new CustomEvent('fb-live',{detail:col}));}catch(_){}},err=>{console.warn(col,err);res();});});
  return o.ready;}
const MCP={callTool:async(server,tool,a)=>{a=a||{};
  if(server==='Google Sheets'&&tool==='get_values'){
    const col=a.range===SGLOGR?'sglog':'inbox';await live(col,col==='sglog'?tsLog:tsInbox);return {payload:{values:LIVE[col].rows.slice()}};}
  if(server==='Google Sheets'&&tool==='append_values'){
    for(const v of (a.values||[]))await fs.collection('sglog').add({ts:String(v[0]||tsLog(Date.now())),c:String(v[1]||''),t:SV()});return {payload:{ok:true}};}
  if(tool==='fire_trigger'){const tx=String(a.text||'');if(!tx.startsWith('SNAP_JSON:'))throw {code:'bad_request'};
    await fs.doc('pub/snap').set({j:tx.slice(10),at:SV()});return {payload:{ok:true}};}
  throw {code:'not_supported',message:server+'/'+tool};}};

/* 접수함 정리(운영진 화면): rows 는 이미 구독 중인 줄을 그대로 씀(읽기가 더 들지 않음). del 은 처리한 줄 수(sgmeta/gf n)를 같은 묶음에서 맞춤 */
window.kgsInbox={
  rows:async()=>{await live('inbox',tsInbox);return (LIVE.inbox.raw||[]).map((d,i)=>{const x=d.data({serverTimestamps:'estimate'});return {id:d.id,ts:LIVE.inbox.rows[i][0],c:String(x.c||''),t:tms(x.t),...(x.ts?{ts0:x.ts}:{})};});},
  flush:()=>fs.waitForPendingWrites?fs.waitForPendingWrites():Promise.resolve(),
  del:async(ids,left,cb)=>{for(let i=0;i<ids.length;i+=400){const p=ids.slice(i,i+400),n=i+p.length,b=fs.batch();p.forEach(id=>b.delete(fs.doc('inbox/'+id)));b.set(fs.doc('sgmeta/gf'),enc({n:left(n),at:Date.now()}));await b.commit();
    /* 구독 목록에서도 빠진 뒤에 넘어감(옛 목록으로 줄 수를 다시 세지 않게) */
    const S=new Set(p);for(let k=0;k<200&&LIVE.inbox.raw.some(d=>S.has(d.id));k++)await new Promise(r=>setTimeout(r,50));cb(n);}}};

window.claude={use:async name=>{await authReady;const ok=!!(ROLE&&ROLE.edit);
  if(name==='db')return ok?DBW:null;
  if(name==='user')return ok?USER:null;
  if(name==='mcp'){if(!ok)return null;live('inbox',tsInbox);return MCP;}
  throw {code:'not_granted'};}};

/* ---------- 공개 화면 접수: INBOX 링크를 가로채 Firestore 에 저장 ---------- */
function toast(msg,bad){let t=document.getElementById('fb-toast');
  if(!t){t=document.createElement('div');t.id='fb-toast';document.body.appendChild(t);}
  t.textContent=msg;t.className=bad?'bad':'';t.hidden=false;clearTimeout(t._h);t._h=setTimeout(()=>{t.hidden=true;},bad?8000:4000);}
window.addEventListener('click',e=>{if(e.defaultPrevented)return;
  const a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||a.href.indexOf(INBOX_URL)!==0)return;
  e.preventDefault();let txt='';try{txt=new URL(a.href).searchParams.get('d')||'';}catch(_){}
  if(!txt){toast('보낼 내용이 없어요.',1);return;}
  window.kgsAuth().then(()=>fs.collection('inbox').add({c:txt,t:SV()})).then(()=>{toast(/#C1:/.test(txt)?'신청을 취소했어요. 신청자 목록에서 바로 빠져요.':/#S1:/.test(txt)?'신청됐어요! 신청자 목록에 바로 나와요.':'접수됐어요! 잠시 뒤 화면에 반영됩니다.');
      try{window.dispatchEvent(new CustomEvent('fb-inbox',{detail:txt}));}catch(_){}})
    .catch(err=>toast('접수하지 못했어요. 잠시 뒤 다시 눌러 주세요. ('+((err&&err.code)||'오류')+')',1));},false);

/* ---------- 로그인 버튼 · 데이터 가져오기 ---------- */
const CSS='#fb-bar{position:fixed;left:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:9999;font:12px -apple-system,BlinkMacSystemFont,sans-serif;display:flex;gap:6px;align-items:center;flex-wrap:wrap;max-width:calc(100vw - 16px)}'+
 '#fb-bar button,#fb-bar label{font:inherit;padding:4px 10px;border-radius:999px;border:1px solid var(--line,#ccc);background:var(--card,#fff);color:var(--muted,#555);cursor:pointer;opacity:.75}'+
 '#fb-bar button:hover,#fb-bar label:hover{opacity:1}#fb-bar span{background:var(--card,#fff);color:var(--muted,#555);padding:3px 8px;border-radius:8px;opacity:.85}'+
 '#fb-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(56px + env(safe-area-inset-bottom,0px));z-index:10000;background:#166a42;color:#fff;padding:10px 16px;border-radius:10px;font:14px -apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.2);max-width:calc(100vw - 32px)}#fb-toast.bad{background:#a12a2a}';
function bar(){const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  const b=document.createElement('div');b.id='fb-bar';document.body.appendChild(b);
  authReady.then(()=>{
    if(!ROLE){let was='';try{was=localStorage.getItem('kgs-staff')||'';}catch(_){}
      b.innerHTML='<button type="button" data-fb="in">'+(was?'운영진 다시 로그인':'운영진 로그인')+'</button>';}
    else{b.innerHTML='<span>'+esc(ROLE.email)+(ROLE.owner?' · 주인':ROLE.edit?' · 편집자':' · 권한 없음')+'</span>'+
      (ROLE.owner?'<label>가져오기(파일)<input type="file" accept=".json,application/json" data-fb="imp" hidden></label><button type="button" data-fb="clip">가져오기(클립보드)</button>':'')+
      '<button type="button" data-fb="out">로그아웃</button>';}});
  b.addEventListener('click',async e=>{const k=e.target.dataset&&e.target.dataset.fb;
    if(k==='in'){const pv=new firebase.auth.GoogleAuthProvider();
      try{await persistP;await auth.signInWithPopup(pv);location.reload();}
      catch(err){if(err&&/popup/.test(err.code||'')&&!STANDALONE)auth.signInWithRedirect(pv);else toast('로그인하지 못했어요 ('+((err&&err.code)||'오류')+')'+(STANDALONE?' · 앱에서 안 되면 브라우저에서 로그인해 보세요':''),1);}}
    if(k==='out'){try{localStorage.removeItem('kgs-staff');}catch(_){}await auth.signOut();location.reload();}
    if(k==='clip'){let s='';try{s=await navigator.clipboard.readText();}catch(_){toast('클립보드를 읽지 못했어요. 파일로 가져와 주세요.',1);return;}importText(s);}});
  b.addEventListener('change',e=>{const i=e.target;if(i.dataset.fb==='imp'&&i.files&&i.files[0])i.files[0].text().then(importText).finally(()=>{i.value='';});});}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
/* "2026. 12. 4 오후 9:02:11" / "2026-11-27 13:30:34" (둘 다 한국 시각) → ms */
function parseTs(s){s=String(s||'');let m=s.match(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\s*(오전|오후)\s*(\d{1,2}):(\d{2}):(\d{2})/);
  if(m){let h=+m[5]%12;if(m[4]==='오후')h+=12;return Date.UTC(+m[1],+m[2]-1,+m[3],h,+m[6],+m[7])-KST;}
  m=s.match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/);if(m)return Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5],+m[6])-KST;return 0;}
async function importText(s){
  let D;try{D=JSON.parse(s);}catch(_){toast('JSON 파일이 아니에요.',1);return;}
  if(D&&D.kind==='kgs-toto-merge'&&D.b&&typeof D.b==='object'){await mergeToto(D.b);return;}
  if(D&&D.kind==='kgs-inbox-backup'&&Array.isArray(D.rows)){await backInbox(D.rows);return;}
  if(!D||D.kind!=='kgs-firebase-export'||!D.docs){toast('예전 관리자 화면의 "Firebase 이전용 내보내기" 파일을 골라 주세요.',1);return;}
  const paths=Object.keys(D.docs),inb=D.inbox||[],lg=D.sglog||[];
  if(!confirm('가져오기: 문서 '+paths.length+'개, 접수함 '+inb.length+'줄, 건의 기록 '+lg.length+'줄.\n같은 이름의 문서는 덮어씁니다. 계속할까요?'))return;
  const W=[];paths.forEach(p=>W.push([fs.doc(p),enc(D.docs[p])]));
  const rows=(arr,col,pre)=>{let last=0;arr.forEach((r,i)=>{let ms=parseTs(r[0])||last;if(ms<=last)ms=last+1;last=ms;
    W.push([fs.doc(col+'/'+pre+String(i).padStart(5,'0')),{ts:String(r[0]||''),c:String(r[1]||''),t:TS.fromMillis(ms)}]);});};
  rows(inb,'inbox','m');rows(lg,'sglog','m');
  let n=0;try{for(let i=0;i<W.length;i+=40){const b=fs.batch();W.slice(i,i+40).forEach(([r,d])=>b.set(r,d));await b.commit();n+=Math.min(40,W.length-i);toast('가져오는 중… '+n+'/'+W.length);}
    toast('가져오기 완료: '+W.length+'개. 새로고침합니다.');setTimeout(()=>location.reload(),1500);}
  catch(err){toast('가져오다 멈췄어요 ('+n+'/'+W.length+', '+((err&&err.code)||'오류')+')',1);}}
/* 접수함 정리 때 받은 백업 되돌리기: 지금 없는 줄만 원래 id·시각으로 다시 넣고, 처리한 줄 수도 그만큼 늘림(옛 신청이 새로 등록되지 않게) */
async function backInbox(rows){
  try{const have=new Set((await window.kgsInbox.rows()).map(r=>r.id)),L=rows.filter(r=>r&&r.id&&r.c&&r.t&&!have.has(r.id));
    if(!L.length){toast('되돌릴 줄이 없어요. 모두 접수함에 있어요.');return;}
    if(!confirm('접수함 백업에서 '+L.length+'줄을 되돌릴까요?'))return;
    const g=fs.doc('sgmeta/gf'),n0=+(dec((await g.get()).data()||{})||{}).n||0;
    for(let i=0;i<L.length;i+=400){const p=L.slice(i,i+400),b=fs.batch();p.forEach(r=>b.set(fs.doc('inbox/'+r.id),Object.assign({c:r.c,t:TS.fromMillis(r.t)},r.ts0?{ts:r.ts0}:{})));b.set(g,enc({n:n0+i+p.length,at:Date.now()}));await b.commit();toast('되돌리는 중… '+(i+p.length)+'/'+L.length);}
    toast('접수함 '+L.length+'줄을 되돌렸어요. 새로고침합니다.');setTimeout(()=>location.reload(),1500);}
  catch(err){toast('되돌리다 멈췄어요 ('+((err&&(err.code||err.message))||'오류')+')',1);}}
/* 토토 베팅 보충: 빠진 베팅은 더하고, 무효 표시(x)가 붙어 저장된 베팅은 원래 기록으로 바꿈(정상 베팅은 그대로) */
async function mergeToto(B){const r=fs.doc('meta/toto');
  try{const fix=(o,k)=>!o[k]||(o[k].x&&!B[k].x);
    const cur=dec((await r.get()).data()||{})||{},old=cur.b||{},add=Object.keys(B).filter(k=>fix(old,k));
    if(!add.length){toast('바꿀 베팅이 없어요. 이미 모두 정상으로 들어 있어요.');return;}
    const names=add.map(k=>B[k].n+' '+B[k].p+'P'+(old[k]?' (무효 표시 "'+old[k].x+'" → 원래 기록)':' (새로 더함)')).slice(0,12).join('\n');
    if(!confirm('토토 베팅 '+add.length+'건을 원래 기록으로 맞춥니다(정상인 '+(Object.keys(B).length-add.length)+'건은 그대로).\n'+names+(add.length>12?'\n…':'')+'\n계속할까요?'))return;
    await fs.runTransaction(async tx=>{const s2=await tx.get(r),c2=dec(s2.exists?s2.data():{})||{},b2=Object.assign({},c2.b||{});add.forEach(k=>{if(fix(b2,k))b2[k]=B[k];});c2.b=b2;tx.set(r,enc(c2));});
    toast('토토 베팅 '+add.length+'건을 맞췄어요. 새로고침합니다.');setTimeout(()=>location.reload(),1500);}
  catch(err){toast('토토 베팅을 더하지 못했어요 ('+((err&&err.code)||'오류')+')',1);}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bar);else bar();
})();
