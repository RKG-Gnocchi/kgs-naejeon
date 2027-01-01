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
/* ---------- 보안 1: App Check(reCAPTCHA v3) — 우리 사이트에서 온 요청이라는 확인표를 붙임. 사이트 키(공개 값)가 비어 있으면 꺼짐 ----------
   SDK 의 ReCaptchaV3Provider 는 쓰지 말 것: ① 이 파일은 <head> 에서 돌아 화면(body)이 없어서 켜다가 오류가 나고 ② 그 뒤(또는 광고 차단 등으로 reCAPTCHA 를 못 불러오면)
   확인표를 끝없이 기다려 로그인·DB 요청이 모두 멈춤. 그래서 같은 일을 직접 하되 ACW(3초) 안에 못 받으면 확인표 없이 진행하고, 10분 쉬었다 다시 시도. 늦게라도 받으면 다음 요청부터 씀 */
const RECAPTCHA_KEY='6LeG4FEuAAAAAIHRyd6UD40de8-liqu8KQRemoqN',ACW=3000;
const acToken=(()=>{let P=null,LD=null,ID=null,V=null,off=0;
  const body=()=>document.body?Promise.resolve():new Promise(r=>document.addEventListener('DOMContentLoaded',()=>r(),{once:true}));
  const load=()=>LD||(LD=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://www.google.com/recaptcha/api.js';s.async=true;
    s.onload=()=>window.grecaptcha?window.grecaptcha.ready(()=>ok(window.grecaptcha)):no(new Error('reCAPTCHA 없음'));
    s.onerror=()=>{LD=null;s.remove();no(new Error('reCAPTCHA 를 불러오지 못함'));};document.head.appendChild(s);}));
  const make=async()=>{const [g]=await Promise.all([load(),body()]);
    if(ID===null){const e=document.createElement('div');e.id='kgs-ac';e.style.display='none';document.body.appendChild(e);ID=g.render(e,{sitekey:RECAPTCHA_KEY,size:'invisible'});}
    const t=await g.execute(ID,{action:'fire_app_check'}),r=await fetch('https://content-firebaseappcheck.googleapis.com/v1/projects/'+CFG.projectId+'/apps/'+CFG.appId+':exchangeRecaptchaV3Token?key='+CFG.apiKey,
      {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({recaptcha_v3_token:t})}),j=await r.json().catch(()=>({}));
    if(!r.ok||!j.token)throw new Error('확인표 거절 '+r.status+' '+((j.error&&j.error.message)||''));
    return {token:j.token,expireTimeMillis:Date.now()+(parseFloat(j.ttl)||3600)*1000};};
  return ()=>{if(V){const v=V;V=null;if(v.expireTimeMillis>Date.now()+6e4)return Promise.resolve(v);}
    if(Date.now()<off)return Promise.reject(new Error('잠시 쉬는 중'));
    let late=false;const q=P||(P=make().finally(()=>{P=null;}));q.then(v=>{if(late){V=v;off=0;}},()=>{});
    return Promise.race([q,new Promise((_,no)=>setTimeout(()=>no(new Error(ACW/1000+'초 넘음')),ACW))]).catch(e=>{late=true;off=Date.now()+6e5;console.warn('[App Check] 확인표 없이 진행:',e&&e.message);throw e;});};})();
try{if(RECAPTCHA_KEY&&firebase.appCheck)firebase.appCheck().activate({getToken:acToken},true);}catch(e){console.warn('appcheck',e);}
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
/* ---------- 읽기 줄이기: 운영진 화면은 받은 자료를 이 기기에 저장(IndexedDB)해 두고, 새로고침 때 바뀐 문서만 받음(30분 안에 다시 열 때) ----------
   · 저장해 둔 값은 낡았을 수 있어 화면에 넘기지 않음: 아래 fresh() 가 서버 확인(fromCache=false) 뒤에만 넘김. 한 번 읽기(get)도 항상 서버 값
   · 서버에 못 보낸 저장(문서 통째로 덮어쓰기)이 기기에 남았다가 한참 뒤 새 기록을 덮어쓰지 않게: 보내는 중이면 표시(kgs-fsw-…)를 남기고, 다음에 열 때 1분 넘은 표시가 있으면 저장해 둔 것을 비움
   · 운영진으로 로그인한 적이 있는 기기만(kgs-staff). 로그아웃하면 비움. 켠 뒤 15초 안에 못 열리면 하루 동안 끄고 다시 엶(kgs-nofc) */
let CACHE=false,WN=0,WD=0;const WP='kgs-fsw-',WK=WP+Math.random().toString(36).slice(2);
const marks=()=>{const L=[];for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(WP)&&k!==WK)L.push(k);}return L;};
function wr(p){if(CACHE){if(!WN++)try{localStorage.setItem(WK,String(Date.now()));}catch(_){}const d=()=>{if(!--WN)try{localStorage.removeItem(WK);}catch(_){}};p.then(d,d);}return p;}
async function cacheOn(u){let free=null;
  try{if(!navigator.locks||!fs.enablePersistence||/\/league\//.test(location.pathname))return;/* 대회 페이지는 받는 게 적어서 안 씀(잠금을 쥐면 운영진 화면이 못 씀) */if(Date.now()-(+localStorage.getItem('kgs-nofc')||0)<864e5)return;
    const had=localStorage.getItem('kgs-fsc'),ok=!!u&&low(localStorage.getItem('kgs-staff'))===low(u.email);if(!ok&&!had)return;
    /* 한 창만 씀(잠금). 같이 켠 다른 창은 저장 없이 서버에서 받음: SDK 10.12.2 는 여러 창이 나눠 쓰면 둘째 창에 '서버 확인됨'이 안 옴. 새로고침이면 앞 화면이 잠금을 놓을 때까지 잠깐 기다림 */
    if(!await new Promise(r=>{const ac=new AbortController(),t=setTimeout(()=>ac.abort(),800);
      navigator.locks.request('kgs-fs',{signal:ac.signal},()=>{clearTimeout(t);r(true);return new Promise(x=>{free=x;});}).catch(()=>r(false));}))return;
    WD=setTimeout(()=>{try{localStorage.setItem('kgs-nofc',String(Date.now()));}catch(_){}location.reload();},15000);
    const L=marks(),old=L.some(k=>Date.now()-(+localStorage.getItem(k)||0)>6e4);
    if(!ok||old){await fs.clearPersistence();L.forEach(k=>localStorage.removeItem(k));localStorage.removeItem('kgs-fsc');}
    if(!ok){clearTimeout(WD);free();return;}
    localStorage.setItem('kgs-fsc','1');await fs.enablePersistence();CACHE=true;
    /* 방금 닫은 창이 보내던 저장은 이어서 보내고, 다 보내면 표시를 지움 */
    if(L.length&&!old)fs.waitForPendingWrites().then(()=>L.forEach(k=>localStorage.removeItem(k))).catch(()=>{});
  }catch(e){clearTimeout(WD);if(free)free();console.warn('기기 저장 안 씀',e&&(e.code||e.message));}}
async function cacheOff(){if(!CACHE)return;try{await Promise.race([(async()=>{await fs.terminate();await fs.clearPersistence();})(),new Promise(r=>setTimeout(r,3000))]);}catch(_){}try{marks().concat(WK,'kgs-fsc').forEach(k=>localStorage.removeItem(k));}catch(_){}}
/* 구독: 서버가 확인한 값부터 넘김. 그 뒤로는 내용이 바뀔 때만(저장 상태만 바뀐 알림은 버림) */
let FRESH=false;
function fresh(ref,n,e){let ok=false,k0;const key=s=>s.docs?null:JSON.stringify([s.exists,s.exists?s.data():0]);
  return ref.onSnapshot({includeMetadataChanges:true},s=>{if(!ok){if(s.metadata.fromCache)return;ok=FRESH=true;k0=key(s);n(s);return;}
    if(s.docs){if(!s.docChanges().length)return;}else{const k=key(s);if(k===k0)return;k0=k;}n(s);},e||(()=>{}));}
const SV1={source:'server'};
const authReady=new Promise(res=>{Promise.all([persistP,dcIn]).then(()=>{const un=auth.onAuthStateChanged(async u=>{un();
  if(u&&(u.isAnonymous||/^dc_/.test(u.uid)))u=null;
  await cacheOn(u);
  if(u){let r={};
    try{const s=await fs.doc('cfg/roles').get(SV1);r=s.exists?s.data():{};}catch(_){}clearTimeout(WD);
    const e=low(u.email),own=(r.owner||[]).map(low).includes(e),ed=own||(r.editors||[]).map(low).includes(e);
    ROLE={u,email:u.email||'',owner:own,edit:ed};
    if(ed){wr(fs.doc('users/'+u.uid).set(enc({name:u.displayName||u.email||'',email:u.email||''}))).catch(()=>{});
      setTimeout(()=>{if(!FRESH)toast('서버 답을 기다리는 중이에요. 인터넷이 끊겼거나 Firestore 하루 사용량을 넘었을 수 있어요.',1);},12000);}}
  try{if(ROLE&&ROLE.edit)localStorage.setItem('kgs-staff',ROLE.email);}catch(_){}
  res(ROLE);if(!ROLE)setTimeout(()=>window.kgsAuth(),300);});});});

/* ---------- DB 래퍼(claude.use('db') 와 같은 모양) ---------- */
function enc(d){return {j:JSON.stringify(d===undefined?{}:d),u:Date.now()};}
function dec(d){if(d&&typeof d.j==='string'){try{return JSON.parse(d.j);}catch(_){return {};}}return d;}
function dsnap(s){return {exists:s.exists,id:s.id,data:()=>s.exists?dec(s.data()):undefined};}
function csnap(q){const docs=q.docs.map(dsnap);return {docs,size:docs.length,empty:!docs.length,forEach:f=>docs.forEach(f)};}
function docW(path){const r=fs.doc(path);return {id:r.id,path,
  get:async()=>dsnap(await r.get(SV1)),
  set:d=>wr(r.set(enc(d))),
  update:d=>fs.runTransaction(async tx=>{const s=await tx.get(r);if(!s.exists)throw {code:'not_found',message:'no document '+path};
    const cur=dec(s.data())||{};Object.keys(d||{}).forEach(k=>{const v=d[k];if(v&&typeof v==='object'&&v.__delete__===true)delete cur[k];else cur[k]=v;});tx.set(r,enc(cur));}),
  delete:()=>wr(r.delete()),
  onSnapshot:(n,e)=>fresh(r,s=>n(dsnap(s)),e)};}
function colW(name){const c=fs.collection(name);return {id:name,
  doc:id=>docW(name+'/'+(id||c.doc().id)),
  get:async()=>csnap(await c.get(SV1)),
  add:async d=>{const ref=c.doc();await wr(ref.set(enc(d)));return docW(name+'/'+ref.id);},
  onSnapshot:(n,e)=>fresh(c,q=>n(csnap(q)),e)};}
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
  o.ready=new Promise(res=>{fresh(fs.collection(col).orderBy('t'),q=>{
    o.rows=q.docs.map(d=>{const x=d.data({serverTimestamps:'estimate'});return [x.ts||fmt(tms(x.t)),String(x.c||'')];});o.raw=q.docs;res();
      /* 새 줄이 들어오면 화면에 알림 → 운영진 화면이 백그라운드여도 바로 처리 */
      try{window.dispatchEvent(new CustomEvent('fb-live',{detail:col}));}catch(_){}},err=>{console.warn(col,err);res();});});
  return o.ready;}
const MCP={callTool:async(server,tool,a)=>{a=a||{};
  if(server==='Google Sheets'&&tool==='get_values'){
    const col=a.range===SGLOGR?'sglog':'inbox';await live(col,col==='sglog'?tsLog:tsInbox);return {payload:{values:LIVE[col].rows.slice()}};}
  if(server==='Google Sheets'&&tool==='append_values'){
    for(const v of (a.values||[]))await wr(fs.collection('sglog').add({ts:String(v[0]||tsLog(Date.now())),c:String(v[1]||''),t:SV()}));return {payload:{ok:true}};}
  if(tool==='fire_trigger'){const tx=String(a.text||'');if(!tx.startsWith('SNAP_JSON:'))throw {code:'bad_request'};
    await wr(fs.doc('pub/snap').set({j:tx.slice(10),at:SV()}));return {payload:{ok:true}};}
  throw {code:'not_supported',message:server+'/'+tool};}};

/* 접수함 정리(운영진 화면): rows 는 이미 구독 중인 줄을 그대로 씀(읽기가 더 들지 않음). del 은 처리한 줄 수(sgmeta/gf n)를 같은 묶음에서 맞춤 */
window.kgsFresh=fresh;window.kgsInbox={
  rows:async()=>{await live('inbox',tsInbox);return (LIVE.inbox.raw||[]).map((d,i)=>{const x=d.data({serverTimestamps:'estimate'});return {id:d.id,ts:LIVE.inbox.rows[i][0],c:String(x.c||''),t:tms(x.t),...(x.ts?{ts0:x.ts}:{})};});},
  flush:()=>fs.waitForPendingWrites?fs.waitForPendingWrites():Promise.resolve(),
  del:async(ids,left,cb)=>{for(let i=0;i<ids.length;i+=400){const p=ids.slice(i,i+400),n=i+p.length,b=fs.batch();p.forEach(id=>b.delete(fs.doc('inbox/'+id)));b.set(fs.doc('sgmeta/gf'),enc({n:left(n),at:Date.now()}));await wr(b.commit());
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
    if(k==='out'){try{localStorage.removeItem('kgs-staff');}catch(_){}await auth.signOut();await cacheOff();location.reload();}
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
  let n=0;try{for(let i=0;i<W.length;i+=40){const b=fs.batch();W.slice(i,i+40).forEach(([r,d])=>b.set(r,d));await wr(b.commit());n+=Math.min(40,W.length-i);toast('가져오는 중… '+n+'/'+W.length);}
    toast('가져오기 완료: '+W.length+'개. 새로고침합니다.');setTimeout(()=>location.reload(),1500);}
  catch(err){toast('가져오다 멈췄어요 ('+n+'/'+W.length+', '+((err&&err.code)||'오류')+')',1);}}
/* 접수함 정리 때 받은 백업 되돌리기: 지금 없는 줄만 원래 id·시각으로 다시 넣고, 처리한 줄 수도 그만큼 늘림(옛 신청이 새로 등록되지 않게) */
async function backInbox(rows){
  try{const have=new Set((await window.kgsInbox.rows()).map(r=>r.id)),L=rows.filter(r=>r&&r.id&&r.c&&r.t&&!have.has(r.id));
    if(!L.length){toast('되돌릴 줄이 없어요. 모두 접수함에 있어요.');return;}
    if(!confirm('접수함 백업에서 '+L.length+'줄을 되돌릴까요?'))return;
    const g=fs.doc('sgmeta/gf'),n0=+(dec((await g.get(SV1)).data()||{})||{}).n||0;
    for(let i=0;i<L.length;i+=400){const p=L.slice(i,i+400),b=fs.batch();p.forEach(r=>b.set(fs.doc('inbox/'+r.id),Object.assign({c:r.c,t:TS.fromMillis(r.t)},r.ts0?{ts:r.ts0}:{})));b.set(g,enc({n:n0+i+p.length,at:Date.now()}));await wr(b.commit());toast('되돌리는 중… '+(i+p.length)+'/'+L.length);}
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
