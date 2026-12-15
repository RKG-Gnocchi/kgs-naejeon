/* 실시간 팀장 뽑기 (리그 경매와 같은 방식)
 * - 운영진 화면: 참가자 10명에서 팀장 2명·먼저 뽑는 팀을 골라 시작 → 팀장마다 PIN. 상태는 meta/drl(운영진만), 공개판은 pub/drlive(PIN 없음)
 * - 공개 화면 [팀장 뽑기] 탭: 팀장이 PIN 을 넣고 차례에 한 명 고르면 inbox 에 `[팀장 뽑기] …\n#K1:<base64 {v,id,t,pin,k,n,at}>`
 * - 시작한 운영진 기기(host)가 inbox 를 실시간으로 보고 PIN·차례·순번(k)을 확인해 반영. 순서: 먼저 뽑는 팀 1 → 2 → 2 → 2 → 마지막 1
 * - 끝나면 운영진이 "직접 팀 짜기에 넣기" → 주라인 우선으로 라인을 정해 직접 팀 짜기 칸을 채움 */
(function(){
'use strict';
const PUBD='pub/drlive',META='meta/drl',KEEP=3*36e5;
const seq=f=>{const o=f==='a'?'b':'a';return [f,o,o,f,f,o,o,f];};
const TN=t=>t==='a'?'A팀':'B팀';
const H=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const enc64=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const dec64=t=>{t=t.replace(/-/g,'+').replace(/_/g,'/');while(t.length%4)t+='=';return JSON.parse(decodeURIComponent(escape(atob(t))));};
const turnOf=d=>{if(!d||!d.on)return '';const q=seq(d.f);return d.p.length<q.length?q[d.p.length]:'';};
const teamOf=(d,n)=>{if(d.ca===n)return 'a';if(d.cb===n)return 'b';const i=d.p.indexOf(n);return i>=0?seq(d.f)[i]:'';};
const members=(d,t)=>[t==='a'?d.ca:d.cb].concat(d.p.filter((n,i)=>seq(d.f)[i]===t));
const left=d=>(d.pool||[]).map(x=>x.n).filter(n=>!teamOf(d,n));
const leftInTurn=d=>{const q=seq(d.f),t=turnOf(d);let k=0;for(let j=d.p.length;j<q.length&&q[j]===t;j++)k++;return k;};
const G=()=>{try{return {DB:typeof DB!=='undefined'?DB:null,CAN:typeof CAN!=='undefined'?CAN:false,MYID:typeof MYID!=='undefined'?MYID:null,SNAP:typeof SNAPMODE!=='undefined'&&SNAPMODE};}catch(_){return {};}};
const roleIx=s=>{try{return roles(String(s||'')).map(x=>ROLES.indexOf(x)).filter(i=>i>=0);}catch(_){return [];}};
/* 라인 정하기: 뽑힌 순서대로 주라인 → 부라인 → 빈 칸 */
function lanes(d,t){const out=['','','','',''],info=n=>(d.pool||[]).find(x=>x.n===n)||{};
  members(d,t).forEach(n=>{const pf=roleIx(info(n).r);let L=pf.find(i=>!out[i]);if(L===undefined)L=out.findIndex(x=>!x);if(L>=0)out[L]=n;});return out;}
function orderHtml(d){const q=seq(d.f),k=d.p.length;
  return '<ol class="bd-drq"><li class="cp a"><i>A 팀장</i>'+H(d.ca)+'</li><li class="cp b"><i>B 팀장</i>'+H(d.cb)+'</li>'+q.map((x,j)=>'<li class="'+x+(d.on&&j===k?' now':'')+(j<k?' done':'')+'"><i>'+(j+1)+'. '+(x==='a'?'A':'B')+'</i>'+(j<k?H(d.p[j]):d.on&&j===k?'뽑는 중':'-')+'</li>').join('')+'</ol>';}
const CSS=`
.drl-t{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:10px 0}.drl-t>div{border:1px solid #e4e2dc;padding:10px 12px;background:#fffffe}
.drl-t h4{margin:0 0 6px;font-size:14px}.drl-t .a h4{color:#1f5fbf}.drl-t .b h4{color:#b8323f}.drl-t ol{margin:0;padding-left:18px;font-size:13.5px;line-height:1.8}
.drl-t small,.drl-p small{color:#5b616b;font-weight:400}.drl-hd{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 12px}.drl-hd b{font-size:20px}.drl-hd b.a{color:#1f5fbf}.drl-hd b.b{color:#b8323f}
.drl-p{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px;margin:8px 0}
.drl-p button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;text-align:left;padding:8px 10px;border:1px solid #d8d5cc;background:#fffffe;font:inherit;font-size:14px;font-weight:700;color:#16191e;cursor:pointer;min-height:44px}
.drl-p button[disabled]{cursor:default;opacity:.85}.drl-p button.sel{outline:3px solid #1f5fbf;outline-offset:-1px}.drl-p .sc{font-size:11.5px;font-weight:400;color:#5b616b;font-variant-numeric:tabular-nums}
.drl-p .sc i{font-style:normal;margin-right:5px}.drl-p .sc i.mn{color:#16191e;font-weight:800}
.drl-me{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end;margin:8px 0}.drl-me label{display:flex;flex-direction:column;font-size:13px;gap:3px}
.drl-me input,.drl-me select{font:inherit;padding:6px 8px;min-height:36px}.drl-go{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}
.drl-go button,.drl-me button{font:inherit;font-weight:700;padding:8px 14px;min-height:40px;border:1px solid #16191e;background:#fffffe;cursor:pointer}.drl-go button.pri,.drl-me button.pri{background:#16191e;color:#fff}
.drl-msg{font-size:13.5px;margin:6px 0}.drl-msg.bad{color:#b8323f;font-weight:700}.drl-rj{font-size:12.5px;color:#5b616b;margin:6px 0 0;padding-left:18px}
.drl-pin{display:flex;flex-wrap:wrap;gap:8px;margin:8px 0}.drl-pin span{border:1px solid #d8d5cc;padding:4px 10px;font-size:14px}.drl-pin b{font-variant-numeric:tabular-nums;letter-spacing:.1em}
.bd-drq{list-style:none;margin:12px 0;padding:0;display:flex;flex-wrap:wrap;gap:6px}.bd-drq li{display:flex;flex-direction:column;min-width:74px;padding:5px 9px;border:1px solid #e4e2dc;font-size:13px;color:#8a8f98}.bd-drq li i{font-style:normal;font-size:11px;font-weight:800}.bd-drq li.a i{color:#1f5fbf}.bd-drq li.b i{color:#b8323f}.bd-drq li.done,.bd-drq li.cp{color:#16191e;font-weight:700}.bd-drq li.cp{background:#f6f4ef}.bd-drq li.now.a{border:2px solid #1f5fbf}.bd-drq li.now.b{border:2px solid #b8323f}.bd-drq li.now{color:#16191e}
@media(max-width:560px){.drl-t{grid-template-columns:1fr}}
`;
function css(){if(document.getElementById('drlcss'))return;const s=document.createElement('style');s.id='drlcss';s.textContent=CSS;document.head.appendChild(s);}

/* ======================= 공개 화면 ======================= */
let D=null,OFF=0,SEL='',SENT=null,MSG='',BAD=false;
const CK='lol-drcap';
const me=()=>{try{const o=JSON.parse(localStorage.getItem(CK)||'null');return o&&D&&o.id===D.id?o:null;}catch(_){return null;}};
const visible=()=>!!(D&&!D.off&&D.id&&(D.on||Date.now()-(+D.at||0)<KEEP));
function chip(n){const x=(D.pool||[]).find(p=>p.n===n)||{};let c=null;
  try{c=bdCalc({n});if(!c&&x.t)c=bdCalc({n,t:x.t,r:x.r||'',c:'일반',u:1});}catch(_){}
  const sc=c?'<span class="sc">'+c.S.map((s,i)=>'<i'+(i===c.main?' class="mn"':'')+' title="'+KO[i]+'">'+s+'</i>').join('')+'</span>':'';
  return '<span>'+H(n)+'</span><span class="sc">'+H(x.t||'')+(x.r?' · '+H(String(x.r).split('|').join('/')):'')+'</span>'+sc;}
function pubDraw(){const sec=document.getElementById('drLive');if(!sec)return;
  if(!visible()){sec.innerHTML='';return;}
  const d=D,t=turnOf(d),m=me(),mine=m&&m.t===t,L=left(d);
  if(SEL&&!L.includes(SEL))SEL='';
  if(SENT&&(d.p.length>SENT.k||!d.on)){SENT=null;SEL='';MSG='';}
  if(SENT&&m){const r=(d.rj||[]).filter(x=>x.t===m.t&&x.at>=SENT.at-60000&&x.k===SENT.k).pop();if(r){MSG=r.why;BAD=true;SENT=null;}}
  let h='<header class="hx-top"><div class="hx-tt"><span class="hx-eb">실시간</span><h1>팀장 뽑기</h1></div><div class="hx-meta"><span class="hx-at">'+(d.rm?H(d.rm)+' · ':'')+(d.on?'진행 중':'끝남')+'</span></div></header>';
  h+='<section class="bd-box"><div class="drl-hd" role="status">'+(d.on&&t?'<b class="'+t+'">'+TN(t)+' 차례</b><span>팀장 '+H(t==='a'?d.ca:d.cb)+' · '+leftInTurn(d)+'명 더 뽑기</span>':'<b>뽑기 끝</b><span>'+(d.on?'운영진이 라인을 정해 팀을 확정해요':'운영진이 뽑기를 마쳤어요')+'</span>')+'</div>'+orderHtml(d)+
    '<div class="drl-t">'+['a','b'].map(x=>'<div class="'+x+'"><h4>'+TN(x)+' <small>팀장 '+H(x==='a'?d.ca:d.cb)+'</small></h4><ol>'+members(d,x).map(n=>{const p=(d.pool||[]).find(q=>q.n===n)||{};return '<li>'+H(n)+' <small>'+H(p.t||'')+(p.r?' · '+H(String(p.r).split('|').join('/')):'')+'</small></li>';}).join('')+'</ol></div>').join('')+'</div></section>';
  if(d.on&&L.length){
    h+='<section class="bd-box"><b>남은 사람 '+L.length+'명</b> <small class="bd-w">'+(mine?'뽑을 사람을 누른 뒤 아래 “뽑기”를 눌러 주세요':'숫자는 라인별 점수(탑·정글·미드·원딜·서폿), 진한 숫자가 주라인')+'</small><div class="drl-p">'+
      L.map(n=>'<button type="button" data-drlsel="'+H(n)+'"'+(mine?'':' disabled')+(SEL===n?' class="sel"':'')+'>'+chip(n)+'</button>').join('')+'</div>'+
      (mine?'<div class="drl-go"><button type="button" class="pri" data-drlgo'+(SEL&&!SENT?'':' disabled')+'>'+(SEL?H(SEL)+' 뽑기':'사람을 먼저 골라 주세요')+'</button>'+(SENT?'<span class="drl-msg">보내는 중… 운영진 화면이 받으면 바로 반영돼요</span>':'')+'</div>':'')+'</section>';}
  h+='<section class="bd-box"><b>팀장이세요?</b>'+(m?'<p class="drl-msg">'+TN(m.t)+' 팀장('+H(m.t==='a'?d.ca:d.cb)+')으로 들어왔어요'+(d.on&&t&&!mine?' · 지금은 상대 팀 차례예요':'')+'. <button type="button" data-drlout class="sm">나가기</button></p>':
    '<p class="bd-w">운영진에게 받은 PIN을 넣으면 내 차례에 이 화면에서 바로 뽑을 수 있어요.</p><div class="drl-me"><label>내 팀 <select id="drlt"><option value="a">A팀 팀장 '+H(d.ca)+'</option><option value="b">B팀 팀장 '+H(d.cb)+'</option></select></label><label>PIN <input id="drlpin" inputmode="numeric" maxlength="8" autocomplete="off" placeholder="4자리"></label><button type="button" class="pri" data-drlin>들어가기</button></div>')+
    (MSG?'<p class="drl-msg'+(BAD?' bad':'')+'" role="status">'+H(MSG)+'</p>':'')+'</section>';
  sec.innerHTML=h;
  document.title=(mine&&d.on?'● 내 차례 · ':'')+document.title.replace(/^● 내 차례 · /,'');}
function pubSend(){const d=D,m=me(),t=turnOf(d);if(!d||!m||!SEL||m.t!==t||SENT)return;
  const o={v:1,id:d.id,t:m.t,pin:m.pin,k:d.p.length,n:SEL,at:Date.now()};SENT={k:o.k,at:o.at};MSG='';BAD=false;
  try{firebase.firestore().collection('inbox').add({c:'[팀장 뽑기] '+TN(m.t)+' '+SEL+'\n#K1:'+enc64(o),t:firebase.firestore.FieldValue.serverTimestamp()})
    .catch(e=>{SENT=null;MSG='보내지 못했어요 ('+((e&&e.code)||'오류')+'). 다시 눌러 주세요.';BAD=true;pubDraw();});}catch(e){SENT=null;MSG='보내지 못했어요. 새로고침 뒤 다시 해 주세요.';BAD=true;}
  pubDraw();}
function pubMount(){const n=document.getElementById('snapnote');if(!n||document.getElementById('drLive')&&document.getElementById('drLive').isConnected)return;
  css();const sec=document.createElement('section');sec.id='drLive';sec.setAttribute('aria-label','실시간 팀장 뽑기');
  sec.addEventListener('click',e=>{const t=e.target;
    const s=t.closest('[data-drlsel]');if(s&&!s.disabled){SEL=SEL===s.dataset.drlsel?'':s.dataset.drlsel;MSG='';return pubDraw();}
    if(t.closest('[data-drlgo]'))return pubSend();
    if(t.closest('[data-drlin]')){const tt=document.getElementById('drlt').value,pin=String(document.getElementById('drlpin').value||'').trim();
      if(!/^[0-9]{4,8}$/.test(pin)){MSG='PIN 숫자를 넣어 주세요.';BAD=true;return pubDraw();}
      try{localStorage.setItem(CK,JSON.stringify({id:D.id,t:tt,pin}));}catch(_){}MSG=TN(tt)+' 팀장으로 들어왔어요. PIN이 틀리면 뽑을 때 알려 드려요.';BAD=false;return pubDraw();}
    if(t.closest('[data-drlout]')){try{localStorage.removeItem(CK);}catch(_){}SEL='';MSG='';return pubDraw();}});
  sync(n,sec);}
/* 진행 중(또는 끝난 지 3시간 안)일 때만 화면에 붙여서 탭이 생기게 */
function sync(n,sec){n=n||document.getElementById('snapnote');sec=sec||document.getElementById('drLive');if(!n||!sec)return;
  if(visible()){if(!sec.isConnected)n.appendChild(sec);pubDraw();
    let seen='';try{seen=localStorage.getItem('lol-drseen')||'';}catch(_){}
    if(D.on&&seen!==D.id){try{localStorage.setItem('lol-drseen',D.id);}catch(_){}setTimeout(()=>{const b=document.querySelector('.stabs [data-st="dl"]');if(b)b.click();},50);}}
  else if(sec.isConnected)sec.remove();
}
let PUBL=false;
function pubListen(){if(PUBL||!(window.firebase&&firebase.apps&&firebase.apps.length))return;PUBL=true;
  try{firebase.firestore().doc(PUBD).onSnapshot(s=>{const x=s.exists&&s.data();let d=null;if(x&&typeof x.j==='string'){try{d=JSON.parse(x.j);}catch(_){}}
    D=d&&d.id?Object.assign({p:[],pool:[],rj:[]},d):null;if(D&&D.at)OFF=D.at-Date.now();pubMount();sync();},()=>{});}catch(_){}}
function pubInit(){if(!document.body.classList.contains('snap'))return false;pubListen();pubMount();return true;}
if(!pubInit()){const mo=new MutationObserver(()=>{if(pubInit())mo.disconnect();});mo.observe(document.body,{attributes:true,attributeFilter:['class']});}

/* ======================= 운영진 화면 ======================= */
let S=null,READY=false,IBL=null,PANEL=false,AMSG='',ABAD=false;
const seenIds=new Set();
function aSay(t,bad){AMSG=t;ABAD=!!bad;aDraw();}
function pack(){if(!S)return {off:1,at:Date.now()};return {id:S.id,on:S.on?1:0,off:S.off?1:0,f:S.f,ca:S.ca,cb:S.cb,rm:S.rm||'',pool:S.pool,p:S.p,rj:(S.rj||[]).slice(-8),at:Date.now()};}
function save(){const g=G();if(!g.DB)return;const s=Object.assign({},S);
  g.DB.doc(META).set(s).catch(e=>aSay('저장하지 못했어요 ('+((e&&e.code)||'오류')+').',1));g.DB.doc(PUBD).set(pack()).catch(e=>aSay('공개 화면에 올리지 못했어요 ('+((e&&e.code)||'오류')+').',1));}
const amHost=()=>!!(S&&S.on&&S.host&&S.host===G().MYID);
function names(){try{return rows.map(r=>String(r.n||'').trim()).filter(Boolean);}catch(_){return [];}}
function aStart(){const N=names();if(N.length!==10)return aSay('위 참가자 칸에 10명을 모두 넣어 주세요. 지금 '+N.length+'명이에요.',1);
  const v=id=>(document.getElementById(id)||{}).value||'',rnd=A=>A[Math.floor(Math.random()*A.length)];
  let ca=v('drlca'),cb=v('drlcb'),f=v('drlcf');if(ca==='?')ca=rnd(N.filter(x=>x!==cb));if(cb==='?')cb=rnd(N.filter(x=>x!==ca));
  if(!N.includes(ca)||!N.includes(cb)||ca===cb)return aSay('A팀·B팀 팀장을 서로 다른 사람으로 골라 주세요.',1);
  if(f!=='a'&&f!=='b')f=Math.random()<0.5?'a':'b';
  const pin=()=>String(1000+Math.floor(Math.random()*9000));let pa=pin(),pb=pin();while(pb===pa)pb=pin();
  const pool=N.map(n=>{const r=rows.find(x=>String(x.n||'').trim()===n)||{};return {n,t:String(r.t||''),r:String(r.r||'')};});
  let rm='';try{rm=RM&&RM.n||'';}catch(_){}
  S={id:Date.now().toString(36),on:1,host:G().MYID||'',f,ca,cb,pin:{a:pa,b:pb},pool,p:[],rj:[],seen:[],rm,t0:Date.now()};
  save();aSay('시작했어요. 팀장에게 PIN을 알려 주세요. '+TN(f)+'이 먼저 1명 뽑아요.');ibListen();}
function apply(n,by){const t=turnOf(S);if(!t)return '뽑기가 끝났어요.';if(!left(S).includes(n))return n+' 님은 이미 뽑혔거나 참가자가 아니에요.';S.p.push(n);return '';}
function aPick(n){if(!S||!S.on)return;const e=apply(n,'staff');if(e)return aSay(e,1);save();aSay(n+' 님 → '+TN(teamOf(S,n))+' (운영진이 대신 뽑음).');}
function aUndo(){if(!S||!S.on||!S.p.length)return;const n=S.p.pop();save();aSay(n+' 님을 되돌렸어요. 다시 '+TN(turnOf(S))+' 차례예요.');}
function take(list){if(!S||!S.on||!amHost())return;let ch=0;S.rj=S.rj||[];S.seen=S.seen||[];
  const rj=(o,why)=>{S.rj.push({t:o.t,why,k:o.k,at:Date.now()});S.rj=S.rj.slice(-12);ch=1;};
  list.forEach(o=>{if(S.seen.includes(o._id))return;S.seen.push(o._id);S.seen=S.seen.slice(-80);ch=1;
    if(o.id!==S.id||(o.t!=='a'&&o.t!=='b'))return;if(+o.k<S.p.length)return; /* 이미 지난 차례(새로고침 전 것 포함)는 조용히 버림 */
    if(String(o.pin||'')!==String(S.pin[o.t]))return rj(o,'PIN이 틀렸어요. 운영진에게 다시 확인해 주세요.');
    const t=turnOf(S);if(!t)return rj(o,'뽑기가 이미 끝났어요.');if(o.t!==t)return rj(o,'지금은 '+TN(t)+' 차례예요.');
    if(+o.k!==S.p.length)return rj(o,'화면이 늦게 바뀌었어요. 다시 골라 주세요.');
    const e=apply(String(o.n||''),'cap');if(e)rj(o,e);});
  if(ch){save();aDraw();}}
function ibListen(){if(IBL||!amHost()||!window.firebase||!firebase.firestore)return;
  try{const TS=firebase.firestore.Timestamp;
    IBL=firebase.firestore().collection('inbox').where('t','>',TS.fromMillis(Date.now()-60*6e4)).onSnapshot(q=>{const add=[];
      q.docs.forEach(d=>{if(seenIds.has(d.id))return;seenIds.add(d.id);const x=d.data({serverTimestamps:'estimate'})||{},m=String(x.c||'').match(/#K1:([A-Za-z0-9_-]+)/);if(!m)return;
        let o=null;try{o=dec64(m[1]);}catch(_){}if(o)add.push(Object.assign(o,{_t:x.t&&x.t.toMillis?x.t.toMillis():Date.now(),_id:d.id}));});
      if(add.length)take(add.sort((a,b)=>a._t-b._t));},err=>{console.warn('팀장 뽑기 읽기',err&&err.code);IBL=null;});}catch(e){console.warn(e);}}
function ibStop(){if(IBL){try{IBL();}catch(_){}IBL=null;}}
function toManual(){if(!S)return;const A=lanes(S,'a'),B=lanes(S,'b');
  try{man={b:A,r:B};manOpen=true;drawManual();const m=document.getElementById('manual');if(m)m.scrollIntoView({behavior:'smooth',block:'start'});}catch(e){return aSay('직접 팀 짜기 칸을 열지 못했어요.',1);}
  aSay('A팀을 블루, B팀을 레드로 직접 팀 짜기 칸에 넣었어요. 라인을 확인하고 “이 구성으로 만들기”를 눌러 주세요.');}
function aDraw(){const el=document.getElementById('drl'),bt=document.getElementById('drlb');if(!el||!bt)return;
  const live=!!(S&&S.on);bt.textContent=live?'실시간 팀장 뽑기 (진행 중)':'실시간 팀장 뽑기';bt.setAttribute('aria-expanded',PANEL?'true':'false');
  el.hidden=!PANEL;if(!PANEL)return;const N=names(),o=(v,l)=>'<option value="'+H(v)+'">'+H(l)+'</option>';let h='<div class="mhead"><b>실시간 팀장 뽑기</b><span class="sc">팀장 두 명이 각자 폰의 공개 화면 [팀장 뽑기] 탭에서 PIN을 넣고 번갈아 뽑아요. 먼저 뽑는 팀 1명 → 2명 → 2명 → 2명 → 마지막 1명. <b>뽑기를 시작한 이 화면이 팀장 선택을 받아 처리하니, 끝날 때까지 닫지 마세요.</b></span></div>';
  if(!live){
    h+=N.length===10?'<div class="bar" style="flex-wrap:wrap;align-items:flex-end"><label>A팀 팀장 <select id="drlca">'+o('?','무작위')+N.map(n=>o(n,n)).join('')+'</select></label><label>B팀 팀장 <select id="drlcb">'+o('?','무작위')+N.map(n=>o(n,n)).join('')+'</select></label><label>먼저 뽑는 팀 <select id="drlcf">'+o('r','무작위')+o('a','A팀')+o('b','B팀')+'</select></label><button class="go" data-drla="start">시작하기</button></div>'
      :'<div class="err">먼저 위 참가자 칸에서 10명을 모두 골라 주세요. 지금 '+N.length+'명이에요.</div>';
    if(S&&S.p&&S.p.length)h+='<p class="sc">지난 뽑기 ('+H(S.ca)+' vs '+H(S.cb)+')</p>'+orderHtml(S)+'<div class="bar"><button data-drla="man">직접 팀 짜기에 넣기</button>'+(S.off?'':'<button data-drla="close">공개 화면에서 내리기</button>')+'</div>';}
  else{const t=turnOf(S),L=left(S);
    h+='<div class="drl-pin"><span>A팀 팀장 '+H(S.ca)+' · PIN <b>'+H(S.pin.a)+'</b></span><span>B팀 팀장 '+H(S.cb)+' · PIN <b>'+H(S.pin.b)+'</b></span><button class="sm" data-drla="copy">팀장 안내 복사</button></div>';
    h+='<div class="drl-hd">'+(t?'<b class="'+t+'">'+TN(t)+' 차례</b><span>'+leftInTurn(S)+'명 더 뽑기</span>':'<b>뽑기 끝</b><span>“직접 팀 짜기에 넣기”로 라인을 정해 확정하세요</span>')+'</div>'+orderHtml(S);
    h+='<div class="drl-t">'+['a','b'].map(x=>'<div class="'+x+'"><h4>'+TN(x)+'</h4><ol>'+members(S,x).map(n=>'<li>'+H(n)+(n===S.ca||n===S.cb?' <small>팀장</small>':'')+'</li>').join('')+'</ol></div>').join('')+'</div>';
    if(t&&L.length)h+='<div class="sc">팀장 대신 뽑기 ('+TN(t)+'): '+L.map(n=>'<button class="sm" data-drlpick="'+H(n)+'">'+H(n)+'</button>').join(' ')+'</div>';
    h+=amHost()?'<p class="sc">이 화면이 팀장 선택을 받아 처리하고 있어요.</p>':'<div class="err">다른 기기(뽑기를 시작한 화면)가 팀장 선택을 처리하고 있어요. 그 화면을 닫았다면 <button class="sm" data-drla="host">이 화면에서 처리하기</button></div>';
    if((S.rj||[]).length)h+='<details><summary class="sc">거절된 선택 '+S.rj.length+'건</summary><ul class="drl-rj">'+S.rj.slice().reverse().map(x=>'<li>'+TN(x.t)+': '+H(x.why)+'</li>').join('')+'</ul></details>';
    h+='<div class="bar"><button data-drla="undo"'+(S.p.length?'':' disabled')+'>한 명 되돌리기</button>'+(t?'':'<button class="go" data-drla="man">직접 팀 짜기에 넣기</button>')+'<button data-drla="end">'+(t?'뽑기 중단':'뽑기 마치기')+'</button></div>';}
  if(AMSG)h+='<div class="'+(ABAD?'err':'sc')+'" role="status">'+H(AMSG)+'</div>';
  el.innerHTML=h;}
function aClick(e){const b=e.target.closest('button');if(!b||!G().CAN)return;
  if(b.dataset.drlpick)return aPick(b.dataset.drlpick);const a=b.dataset.drla;if(!a)return;AMSG='';
  if(a==='start')return aStart();
  if(a==='undo')return aUndo();
  if(a==='man')return toManual();
  if(a==='copy'){const t='[팀장 뽑기] 공개 화면 → [팀장 뽑기] 탭에서 내 팀을 고르고 PIN을 넣어 주세요.\nA팀 팀장 '+S.ca+' PIN '+S.pin.a+'\nB팀 팀장 '+S.cb+' PIN '+S.pin.b+'\n순서: '+TN(S.f)+' 1명 → 2명 → 2명 → 2명 → 마지막 1명';
    const ok=()=>aSay('팀장 안내를 복사했어요. 팀장에게만 보내 주세요(PIN 포함).');try{navigator.clipboard.writeText(t).then(ok,()=>prompt('복사해 주세요',t));}catch(_){prompt('복사해 주세요',t);}return;}
  if(a==='host'){if(!S)return;S.host=G().MYID||'';save();ibStop();ibListen();return aSay('이제 이 화면이 팀장 선택을 처리해요.');}
  if(a==='end'){if(turnOf(S)&&!confirm('아직 다 뽑지 않았어요. 뽑기를 중단할까요?'))return;S.on=0;save();ibStop();return aSay('뽑기를 마쳤어요. 공개 화면에는 결과가 3시간 동안 보여요.');}
  if(a==='close'){S.off=1;save();return aSay('공개 화면에서 내렸어요.');}}
let ADM=false;
function adminInit(){const g=G();if(ADM||!g.DB||g.SNAP)return;const mt=document.getElementById('mt'),mn=document.getElementById('manual');if(!mt||!mn)return;ADM=true;css();
  const bt=document.createElement('button');bt.id='drlb';bt.type='button';bt.setAttribute('aria-controls','drl');bt.hidden=mt.hidden||!g.CAN;mt.insertAdjacentElement('afterend',bt);
  const el=document.createElement('div');el.id='drl';el.className='box';el.hidden=true;mn.insertAdjacentElement('afterend',el);
  new MutationObserver(()=>{bt.hidden=mt.hidden||!G().CAN;}).observe(mt,{attributes:true,attributeFilter:['hidden']});
  bt.onclick=()=>{PANEL=!PANEL;aDraw();};el.addEventListener('click',aClick);
  g.DB.doc(META).onSnapshot(s=>{const d=s.exists?s.data():null;S=d&&d.id?Object.assign({p:[],pool:[],rj:[],seen:[]},d):null;READY=true;
    if(S&&S.on&&!PANEL)PANEL=true;if(amHost())ibListen();else ibStop();aDraw();},()=>{READY=true;});
  aDraw();}
const iv=setInterval(()=>{const g=G();if(g.SNAP){clearInterval(iv);return;}if(g.DB){clearInterval(iv);adminInit();}},500);
setTimeout(()=>clearInterval(iv),120000);
window.__drl={seq,lanes,take:l=>take(l),state:()=>S};
})();
