/* 기사단 내전 — 운영진 화면 "리그전" 탭
 * 데이터: league/cur (운영진만, {j} 로 저장) · 공개 저장본: pub/league (주인 화면이 자동 갱신)
 * 공개 리그 사이트(league/)의 신청은 inbox 에 #L1: 코드로 들어오고, gfPull() 이 lgForm() 을 불러 참가자에 넣는다.
 * index.html 의 전역(DB, OWNER, CAN, SNAPMODE, games, pool, roster, pd, nid, curScore, laneBreak, parseTier, T, readRofl, b64d, sheetT)을 그대로 씀 */
(function(){
'use strict';
if(!window.LG)return;
const LG=window.LG,KO5=['탑','정글','미드','원딜','서폿'],LANES=KO5.concat(['전라인']);
const $=id=>document.getElementById(id);
const E=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const R1=x=>Math.round(x*10)/10;
const h36=s=>{let h=5381;for(const c of String(s))h=(h*33+c.codePointAt(0))>>>0;return h.toString(36);};
const nidL=s=>String(s||'').replace(/\s+/g,'').toLowerCase();
const KST=9*36e5,pad=n=>String(n).padStart(2,'0');
const toIn=ms=>{if(!ms)return '';const d=new Date(+ms+KST);return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate())+'T'+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes());};
const fromIn=v=>{const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);return m?Date.UTC(+m[1],+m[2]-1,+m[3],+m[4],+m[5])-KST:0;};
const fmtD=ms=>{if(!ms)return '';const d=new Date(+ms+KST),w='일월화수목금토'[d.getUTCDay()];return (d.getUTCMonth()+1)+'/'+d.getUTCDate()+'('+w+') '+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes());};
const G=()=>{try{return {DB,OWNER,CAN,games:games||[],pool:pool||[],roster:roster||{}};}catch(_){return null;}};

/* ---------- 리그 상태 ---------- */
let L=null,READY=false,SUB='set',saveT=null,lastSaved='',PUBK=null,pubT=null,pubBusy=false,pubMsg='',DRQ='',ANC={};
function blank(){const lot={},teams=[];for(let i=1;i<=6;i++){teams.push({id:'t'+i,name:i+'팀',cap:'',m:[]});lot['t'+i]=Math.random();}
  return {id:'lg'+Date.now().toString(36),name:'기사단 리그',at:Date.now(),open:true,rules:'',o:Object.assign({},LG.DEF,{pts:Object.assign({},LG.DEF.pts),tb:LG.DEF.tb.slice()}),
    ps:[],rm:{},sp:[],sprm:{},teams,tseq:6,lot,res:{},sch:{},cm:{},dr:{caps:[],picks:[],on:0},tm:'auto'};}
function norm(x){const b=blank();x=Object.assign(b,x||{});['ps','teams','sp'].forEach(k=>{if(!Array.isArray(x[k]))x[k]=[];});['rm','lot','res','sch','cm','sprm'].forEach(k=>{if(!x[k]||typeof x[k]!=='object')x[k]={};});
  if(!x.dr||typeof x.dr!=='object')x.dr={caps:[],picks:[],on:0};x.teams.forEach(t=>{if(!Array.isArray(t.m))t.m=[];if(!(t.id in x.lot))x.lot[t.id]=Math.random();});return x;}
function save(now){const g=G();if(!g||!g.DB||!L)return;clearTimeout(saveT);
  const go=()=>{saveT=null;const j=JSON.stringify(L);if(j===lastSaved)return;lastSaved=j;g.DB.doc('league/cur').set(L).catch(e=>{say('저장하지 못했어요 ('+((e&&e.code)||'오류')+').',1);});schedulePub();auPub();};
  if(now)go();else saveT=setTimeout(go,400);}
const pending=()=>!!saveT;
function change(f,redraw){f();save();if(redraw!==false)draw(true);}
function say(t,bad){const el=$('lgmsg');if(!el)return;el.textContent=t||'';el.className='lg-msg'+(bad?' bad':'');}

/* ---------- 참가자 전력(내전 기록에서 계산) ---------- */
const poolOf=n=>{try{return pd(n);}catch(_){return null;}};
function lanesOf(n){const p=poolOf(n),s=L.ps.find(x=>x.n===n);
  if(p&&p.r)return String(p.r).split(/[|,\/\s]+/).filter(Boolean);return [s&&s.r1,s&&s.r2].filter(Boolean).flatMap(x=>String(x).split('|'));}
function tierOf(n){const p=poolOf(n),s=L.ps.find(x=>x.n===n);return (p&&p.t)||(s&&s.t)||'';}
let STC=null;
function stat(n){const g=G();const ck=g.games.length+'|'+g.pool.length+'|'+Object.keys(g.roster).length+'|'+Math.floor(Date.now()/3e4);if(!STC||STC.k!==ck)STC={k:ck,m:{}};
  if(STC.m[n])return STC.m[n];
  const p=poolOf(n),m=g.roster[n]||null,gl=g.games.filter(x=>(x.w||[]).includes(n)||(x.l||[]).includes(n)).sort((a,b)=>(+a.t||0)-(+b.t||0));
  const ch={},lp=[0,0,0,0,0];
  gl.forEach(x=>{const w=(x.w||[]).includes(n),c=x.pc&&x.pc[n];if(c){const o=ch[c]||(ch[c]={c,n:0,w:0,k:0,d:0,a:0,kn:0});o.n++;if(w)o.w++;const k=String((x.kda&&x.kda[n])||'').split('/').map(Number);if(k.length===3&&k.every(isFinite)){o.kn++;o.k+=k[0];o.d+=k[1];o.a+=k[2];}}
    if(x.ln){const a=(x.ln[w?'w':'l']||[]),i=a.indexOf(n);if(i>=0&&i<5)lp[i]++;}});
  let ls=[null,null,null,null,null],cs=null;
  if(p){try{ls=[0,1,2,3,4].map(i=>{const b=laneBreak(n,i);return b?b.total:null;});}catch(_){}try{const v=curScore(n);cs=typeof v==='number'?v:null;}catch(_){}}
  if(ls.every(v=>v==null)){const t=tierOf(n);let ix=null;try{ix=parseTier(t);}catch(_){}
    if(ix!=null){const my=lanesOf(n);ls=[0,1,2,3,4].map(i=>R1(T[ix][i+1]-(my.length&&!my.includes(KO5[i])&&!my.includes('전라인')?5:0)));}}
  if(cs==null){const my=lanesOf(n),i=KO5.indexOf(my[0]);const v=ls.filter(x=>x!=null);cs=i>=0&&ls[i]!=null?ls[i]:v.length?R1(Math.max(...v)):null;}
  const w=m?m.w||0:0,l=m?m.l||0:0;
  const r={n,t:tierOf(n),r:lanesOf(n).join('|'),g:w+l,w,l,s:m?Math.round((m.s||0)*100)/100:0,cs,ls,lp,
    cp:Object.values(ch).sort((a,b)=>b.n-a.n).slice(0,10).map(o=>[o.c,o.n,o.w]),
    mc:Object.values(ch).sort((a,b)=>b.n-a.n||b.w-a.w).slice(0,3).map(o=>[o.c,o.n,o.w,o.kn?R1((o.k+o.a)/Math.max(1,o.d)):null]),
    f:gl.slice(-10).map(x=>(x.w||[]).includes(n)?'W':'L').join(''),inPool:!!p};
  STC.m[n]=r;return r;}
const val=n=>{const s=stat(n);return s.cs!=null?s.cs:DEFV();};
let DV=null;const DEFV=()=>{if(DV!=null)return DV;const v=L.ps.map(p=>stat(p.n).cs).filter(x=>x!=null).sort((a,b)=>a-b);DV=v.length?v[Math.floor(v.length/2)]:50;return DV;};

/* 같은 팀으로 뛴 기록(듀오 궁합) */
function duo(a,b){let n=0,w=0;G().games.forEach(x=>{const W=x.w||[],Lo=x.l||[];if(W.includes(a)&&W.includes(b)){n++;w++;}else if(Lo.includes(a)&&Lo.includes(b))n++;});return {n,w};}
/* 팀 예상 라인업: 5개 라인에 멤버를 배치해 라인 점수 합이 가장 큰 경우 */
function lineup(m){const mem=m.slice(0,9),vals=mem.map(n=>stat(n).ls.map(v=>v==null?DEFV()-8:v));let best=null,bs=-1e9;
  const rec=(L5,used,sum)=>{const i=L5.length;if(i===5){if(sum>bs){bs=sum;best=L5.slice();}return;}
    let any=false;for(let k=0;k<mem.length;k++){if(used&(1<<k))continue;any=true;L5.push(k);rec(L5,used|(1<<k),sum+vals[k][i]);L5.pop();}
    if(!any){L5.push(-1);rec(L5,used,sum+DEFV()-10);L5.pop();}};
  rec([],0,0);return (best||[-1,-1,-1,-1,-1]).map((k,i)=>({L:i,n:k>=0?mem[k]:'',v:k>=0?R1(vals[k][i]):null}));}
/* ---------- 운영 성향: 챔피언마다 f=교전, s=사이드, t=한타(앞 글자가 주 성향) ---------- */
const STY={"아트록스":"ft","아리":"f","아칼리":"fs","아크샨":"fs","알리스타":"tf","암베사":"fs","아무무":"t","애니비아":"t","애니":"ft","아펠리오스":"t","애쉬":"t","아우렐리온 솔":"t","오로라":"f","아지르":"t","바드":"f","벨베스":"fs","블리츠크랭크":"f","브랜드":"t","브라움":"t","브라이어":"f","케이틀린":"t","카밀":"sf","카시오페아":"t","초가스":"t","코르키":"t","다리우스":"f","다이애나":"tf","드레이븐":"f","문도 박사":"st","에코":"f","엘리스":"f","이블린":"f","이즈리얼":"t","피들스틱":"t","피오라":"s","피즈":"f","갈리오":"t","갱플랭크":"t","가렌":"f","나르":"st","그라가스":"ft","그레이브즈":"f","그웬":"sf","헤카림":"f","하이머딩거":"t","흐웨이":"t","일라오이":"s","이렐리아":"fs","아이번":"t","잔나":"t","자르반 4세":"tf","잭스":"sf","제이스":"sf","진":"t","징크스":"t","카이사":"t","칼리스타":"ft","카르마":"t","카서스":"t","카사딘":"s","카타리나":"f","케일":"t","케인":"f","케넨":"t","카직스":"f","킨드레드":"f","클레드":"f","코그모":"t","크산테":"ft","르블랑":"f","리 신":"f","레오나":"tf","릴리아":"t","리산드라":"t","루시안":"f","룰루":"t","럭스":"t","말파이트":"t","말자하":"t","마오카이":"t","마스터 이":"s","멜":"t","밀리오":"t","미스 포츈":"t","오공":"t","모데카이저":"sf","모르가나":"t","나피리":"f","나미":"f","나서스":"s","노틸러스":"tf","니코":"t","니달리":"f","닐라":"t","녹턴":"f","누누와 윌럼프":"f","올라프":"f","오리아나":"t","오른":"t","판테온":"f","뽀삐":"f","파이크":"f","키아나":"f","퀸":"s","라칸":"tf","람머스":"t","렉사이":"f","렐":"t","레나타 글라스크":"t","레넥톤":"f","렝가":"f","리븐":"fs","럼블":"t","라이즈":"t","사미라":"t","세주아니":"t","세나":"t","세라핀":"t","세트":"ft","샤코":"s","쉔":"s","쉬바나":"t","신지드":"s","사이온":"t","시비르":"t","스카너":"t","스몰더":"t","소나":"t","소라카":"t","스웨인":"t","사일러스":"f","신드라":"f","탐 켄치":"f","탈리야":"f","탈론":"f","타릭":"t","티모":"s","쓰레쉬":"f","트리스타나":"f","트런들":"s","트린다미어":"s","트위스티드 페이트":"s","트위치":"t","우디르":"f","우르곳":"sf","바루스":"t","베인":"s","베이가":"t","벨코즈":"t","벡스":"t","바이":"f","비에고":"f","빅토르":"t","블라디미르":"t","볼리베어":"f","워윅":"f","자야":"t","제라스":"t","신 짜오":"f","야스오":"ft","요네":"ft","요릭":"s","유나라":"t","유미":"t","자헨":"fs","자크":"t","제드":"fs","제리":"t","직스":"t","질리언":"t","조이":"f","자이라":"t"},STN={f:'교전',s:'사이드',t:'한타'};
const STA={f:'2~3인 소규모 교전으로 초반 주도권을 잡고, 정글·미드 합류를 빠르게 가져가세요.',s:'사이드 압박으로 상대를 나눠 놓고 1-3-1 / 1-4 운영, 텔·합류 타이밍으로 오브젝트를 챙기세요.',t:'시야를 먼저 잡고 오브젝트 앞 5:5 한타를 여세요. 이니시 한 번에 몰아치는 운영이 맞습니다.'};
const STV={tf:'상대는 교전형 — 초반 소규모 싸움은 받아 주지 말고 웨이브·시야 관리로 한타 구간까지 버티세요.',ts:'상대는 사이드형 — 사이드를 쫓지 말고 5명이 뭉쳐 오브젝트를 강제하세요. 스플릿 라인엔 한 명만 대응.',
  ft:'상대는 한타형 — 아이템이 갖춰지기 전 초반 교전으로 격차를 벌리고 장기전을 피하세요.',fs:'상대는 사이드형 — 혼자 밀러 간 사이드 담당을 다이브·갱으로 끊어 숫자 우위를 만드세요.',
  st:'상대는 한타형 — 정면 5:5를 피하고, 상대가 뭉치면 반대쪽 사이드를 밀어 시간을 버세요.',sf:'상대는 교전형 — 초반 교전을 피하고 라인 관리로 성장한 뒤 중후반 사이드로 풀어 가세요.'};
/* 멤버 내전 픽(많이 한 챔피언 10개, 판수 가중)으로 팀 성향 비율 */
/* 참가자 풀 "주요 챔프"(운영진이 넣거나 라이엇 가져오기로 채운 칸) 읽기: "아리 30판 55%, 오리아나 12판" / "아리, 리신" 모두 */
const CHAL={'누누':'누누와 윌럼프','트페':'트위스티드 페이트','문도':'문도 박사','자르반':'자르반 4세','미포':'미스 포츈','마이':'마스터 이','아우솔':'아우렐리온 솔','레나타':'레나타 글라스크','블츠':'블리츠크랭크','하딩':'하이머딩거','케틀':'케이틀린','이즈':'이즈리얼','트타':'트리스타나','트런':'트런들','신짜':'신 짜오','카정':'카직스','갱플':'갱플랭크','말파':'말파이트','오리':'오리아나','블라디':'블라디미르','벨베':'벨베스','탐켄치':'탐 켄치','쓰레':'쓰레쉬','모데':'모데카이저','헤카':'헤카림'};
const CHN=Object.keys(STY).map(c=>[c.replace(/\s/g,''),c]).sort((a,b)=>b[0].length-a[0].length),CHA=Object.entries(CHAL).sort((a,b)=>b[0].length-a[0].length);
/* 챔피언 글 읽기 → [[챔피언, 판수(없으면 0)]], 못 알아본 이름 */
function parseChamps(txt){const out=[],bad=[];
  String(txt||'').split(/[,·|\/\n;]+/).forEach(it=>{const t=it.trim(),z=t.replace(/\s/g,'').replace(/\d+판.*$|\d+%.*$/,'');if(!z)return;let c=(CHN.find(([k])=>z.startsWith(k))||[])[1];if(!c){const a=CHA.find(([k])=>z.startsWith(k));if(a)c=a[1];}
    if(!c){bad.push(t);return;}if(out.some(o=>o[0]===c))return;const m=t.match(/(\d+)\s*판/);out.push([c,m?+m[1]:0]);});
  return {out,bad};}
/* 주요 챔프: 리그전에서 운영진이 넣은 챔프폭(L.ps[].ch) 먼저 + 참가자 풀 "주요 챔프" */
function mainChamps(n){const s=L.ps.find(x=>x.n===n),p=poolOf(n),out=[];
  ((s&&s.ch)||[]).forEach(c=>{if(STY[c]&&!out.some(o=>o[0]===c))out.push([c,0]);});
  if(p&&p.m)parseChamps(p.m).out.forEach(o=>{if(!out.some(x=>x[0]===o[0]))out.push(o);});
  const allK=out.every(o=>o[1]>0);out.forEach(o=>{if(!allK)o[1]=1;}); /* 판수가 다 있으면 판수 비중, 아니면 똑같이 */
  return out.slice(0,6);}
const NARROW=['완전 원챔','준원챔(-15)','준원챔(-10)'];
const widthOf=n=>{const s=L.ps.find(x=>x.n===n);if(s&&s.cw)return s.cw;const p=poolOf(n);if(!p)return '';try{return cw(p)||'';}catch(_){return p.c||'';}};
/* 팀 운영 성향: 멤버마다 (내전 픽 판수 비중) 과 (풀의 주요 챔프) 를 반씩 섞어 1표씩 → 팀 합계 */
function styleOf(mem){const v={f:0,s:0,t:0},by={f:{},s:{},t:{}};let nm=0,n1=0,n2=0;
  mem.forEach(m=>{const srcs=[(stat(m).cp||[]).map(x=>[x[0],x[1]]),mainChamps(m)].map(a=>a.filter(([c])=>STY[c])),has=srcs.filter(a=>a.length);if(!has.length)return;nm++;if(srcs[0].length)n1++;if(srcs[1].length)n2++;
    has.forEach(a=>{const tot=a.reduce((x,y)=>x+y[1],0)||1;a.forEach(([c,k])=>{[...STY[c]].forEach((x,i)=>{const w=k/tot/has.length*(i?0.5:1);v[x]+=w;by[x][c]=(by[x][c]||0)+w;});});});});
  const sum=v.f+v.s+v.t;if(!sum||nm<3)return null;const p={f:Math.round(v.f/sum*100),s:Math.round(v.s/sum*100),t:Math.round(v.t/sum*100)};
  const m=Object.keys(p).sort((a,b)=>p[b]-p[a]);return {f:p.f,s:p.s,t:p.t,m:p[m[0]]-p[m[1]]>=8?m[0]:'',m2:m[0],nm,n1,n2,ch:Object.fromEntries(['f','s','t'].map(k=>[k,Object.entries(by[k]).sort((a,b)=>b[1]-a[1]).slice(0,3).map(x=>x[0])]))};}
function analyze(){const out={},TM=L.teams.filter(t=>t.m.length);if(!TM.length)return out;
  const LU={};TM.forEach(t=>{const po=posOf(t),ks=Object.keys(po);LU[t.id]=new Set(Object.values(po)).size===5?[0,1,2,3,4].map(i=>{const n=ks.find(k=>po[k]===i),v=stat(n).ls[i];return {L:i,n,v:v==null?R1(DEFV()-8):R1(v)};}):lineup(t.m);});
  const lavg=[0,1,2,3,4].map(i=>{const v=TM.map(t=>LU[t.id][i].v).filter(x=>x!=null);return v.length?v.reduce((a,b)=>a+b,0)/v.length:0;});
  const avgOf=t=>{const v=LU[t.id].map(x=>x.v).filter(x=>x!=null);return v.length?R1(v.reduce((a,b)=>a+b,0)/v.length):null;};
  const AV={};TM.forEach(t=>{AV[t.id]=avgOf(t);});const order=TM.slice().sort((a,b)=>(AV[b.id]||0)-(AV[a.id]||0)).map(t=>t.id);
  const info={};
  TM.forEach(t=>{const mem=t.m,st=mem.map(stat),lu=LU[t.id];
    const ch={};st.forEach(s=>s.mc.forEach(([c,n,w])=>{const o=ch[c]||(ch[c]={c,n:0,w:0,by:[]});o.n+=n;o.w+=w;o.by.push(s.n);}));
    const champs=Object.values(ch).sort((a,b)=>b.n-a.n).slice(0,6).map(o=>[o.c,o.n,o.w,o.by.join('·')]);
    const ds=[];for(let i=0;i<mem.length;i++)for(let j=i+1;j<mem.length;j++){const d=duo(mem[i],mem[j]);if(d.n>=3)ds.push([mem[i],mem[j],d.n,d.w]);}
    ds.sort((a,b)=>b[3]/b[2]-a[3]/a[2]||b[2]-a[2]);
    const f=st.map(s=>s.f).join(''),fw=(f.match(/W/g)||[]).length,fr=f.length?Math.round(fw/f.length*100):null;
    const exp=st.reduce((a,s)=>a+s.g,0),rookies=st.filter(s=>s.g<3).map(s=>s.n);
    const diff=lu.map((x,i)=>x.v==null?null:R1(x.v-lavg[i]));
    info[t.id]={lu,diff,champs,ds,fr,exp,rookies,avg:AV[t.id]};
    const pro=[],con=[],rk=order.indexOf(t.id)+1;
    if(rk===1&&TM.length>2)pro.push('예상 라인업 평균 점수 1위('+AV[t.id]+'점) — 전체 전력이 가장 높습니다.');
    if(rk===TM.length&&TM.length>2)con.push('예상 라인업 평균 점수 최하위('+AV[t.id]+'점) — 개인 기량보다 합과 운영으로 풀어야 합니다.');
    const sl=diff.map((d,i)=>[d,i]).filter(x=>x[0]!=null).sort((a,b)=>b[0]-a[0]);
    sl.filter(x=>x[0]>=1.5).slice(0,2).forEach(([d,i])=>pro.push(KO5[i]+'('+(lu[i].n||'빈자리')+') 강세: 리그 평균보다 +'+d+'점.'));
    sl.filter(x=>x[0]<=-1.5).slice(-2).reverse().forEach(([d,i])=>con.push(KO5[i]+'('+(lu[i].n||'빈자리')+') 약세: 리그 평균보다 '+d+'점.'));
    lu.forEach((x,i)=>{if(!x.n)con.push(KO5[i]+' 자리를 맡을 멤버가 없습니다.');else{const my=lanesOf(x.n);if(my.length&&!my.includes(KO5[i])&&!my.includes('전라인'))con.push(x.n+' 님이 '+KO5[i]+'를 오프 포지션으로 맡게 됩니다.');}});
    if(ds[0]&&ds[0][3]/ds[0][2]>=.6)pro.push('듀오 궁합: '+ds[0][0]+'·'+ds[0][1]+' 같은 팀 '+ds[0][2]+'판 '+Math.round(ds[0][3]/ds[0][2]*100)+'% 승률.');
    const bad=ds.slice().reverse().find(d=>d[3]/d[2]<=.35);if(bad)con.push('궁합 주의: '+bad[0]+'·'+bad[1]+' 같은 팀 '+bad[2]+'판 '+Math.round(bad[3]/bad[2]*100)+'% 승률.');
    if(fr!=null&&f.length>=10){if(fr>=58)pro.push('최근 폼 좋음: 멤버 최근 10판 합계 승률 '+fr+'%.');else if(fr<=42)con.push('최근 폼 주의: 멤버 최근 10판 합계 승률 '+fr+'%.');}
    if(champs[0]&&champs[0][1]>=5)pro.push('주력 챔피언: '+champs.slice(0,3).map(c=>c[0]+'('+c[1]+'판)').join(', ')+'.');
    if(rookies.length)con.push('내전 기록이 적은 멤버: '+rookies.join(', ')+' — 데이터가 적어 실제 전력과 다를 수 있습니다.');
    const sy=styleOf(lu.map(x=>x.n).filter(Boolean).length>=3?lu.map(x=>x.n).filter(Boolean):mem);info[t.id].sy=sy;
    if(sy){const pc='한타 '+sy.t+'% · 교전 '+sy.f+'% · 사이드 '+sy.s+'%';
      const src=' — '+(sy.n1&&sy.n2?'내전 픽 + 풀 주요 챔프':sy.n2?'풀 주요 챔프':'내전 픽')+' 기준';
      if(sy.m){pro.push('운영 성향: '+STN[sy.m]+' 중심('+pc+src+'). 주력 '+STN[sy.m]+' 챔피언: '+sy.ch[sy.m].join(', ')+'.');pro.push('추천 운영: '+STA[sy.m]);
        if(sy[sy.m]>=55){const lo=['f','s','t'].filter(k=>k!==sy.m).sort((a,b)=>sy[a]-sy[b])[0];con.push(STN[lo]+' 픽이 적습니다('+sy[lo]+'%) — 상대가 '+STN[lo]+'으로 풀면 대응 카드가 부족할 수 있어요.');}}
      else con.push('운영 색깔이 뚜렷하지 않음('+pc+src+') — 밴픽 때 조합 방향(교전/사이드/한타)을 먼저 정하세요.');}
    const nar=mem.map(n=>[n,widthOf(n)]).filter(x=>NARROW.includes(x[1]));info[t.id].nar=nar;
    if(nar.length)con.push('챔프폭 좁은 멤버: '+nar.map(([n,w])=>{const mc=(mainChamps(n)[0]||stat(n).mc[0]||[])[0];return n+'('+w+(mc?' · '+mc:'')+')';}).join(', ')+' — 주력이 밴되면 흔들릴 수 있어요.');
    else if(mem.length>=5&&mem.every(n=>widthOf(n)==='일반'))pro.push('챔프폭: 원챔·장인 없이 모두 "일반" — 밴에 잘 흔들리지 않습니다.');
    out[t.id]={avg:AV[t.id],rk,sty:sy?{f:sy.f,s:sy.s,t:sy.t,m:sy.m,ch:sy.ch}:null,lu:lu.map(x=>[x.n,x.v]),diff,champs,ds:ds.slice(0,3),fr,exp,pro,con,vs:{}};});
  TM.forEach(t=>{const me=info[t.id];TM.forEach(o=>{if(o.id===t.id)return;const op=info[o.id],ln=[];
    const d=me.lu.map((x,i)=>x.v!=null&&op.lu[i].v!=null?R1(x.v-op.lu[i].v):null),ok=d.map((x,i)=>[x,i]).filter(x=>x[0]!=null).sort((a,b)=>b[0]-a[0]);
    const ad=(me.avg||0)-(op.avg||0);
    if(ad>=1)ln.push('전력 우위(+'+R1(ad)+'): 무리한 교전 없이 오브젝트·운영으로 차이를 굳히세요.');else if(ad<=-1)ln.push('전력 열세('+R1(ad)+'): 초반 설계(인베이드·다이브)나 한타 조합으로 변수를 만드세요.');else ln.push('전력 비슷('+(ad>=0?'+':'')+R1(ad)+'): 라인전 결과와 첫 오브젝트가 승부를 가릅니다.');
    if(ok[0]&&ok[0][0]>=1)ln.push(KO5[ok[0][1]]+' 우위(+'+ok[0][0]+'): 정글 동선을 '+KO5[ok[0][1]]+' 쪽으로 잡아 굴리세요.');
    const w=ok[ok.length-1];if(w&&w[0]<=-1)ln.push(KO5[w[1]]+' 열세('+w[0]+'): '+(me.lu[w[1]].n||'해당 라인')+' 님은 안전하게 받고, 시야·합류로 버티세요.');
    (op.nar||[]).slice(0,2).forEach(([n,w])=>{const mc=(mainChamps(n)[0]||stat(n).mc[0]||[])[0];if(mc)ln.push('밴 추천: '+mc+' ('+n+' '+w+').');});
    const dc=op.champs.find(c=>c[1]>=3&&c[2]/c[1]>=.6);if(dc)ln.push('밴 추천: '+dc[0]+' ('+dc[3]+' '+dc[1]+'판 '+Math.round(dc[2]/dc[1]*100)+'%).');
    if(op.ds[0]&&op.ds[0][3]/op.ds[0][2]>=.6)ln.push('상대 듀오 '+op.ds[0][0]+'·'+op.ds[0][1]+'(같은 팀 '+Math.round(op.ds[0][3]/op.ds[0][2]*100)+'%)를 끊어 놓으세요.');
    if(me.sy&&op.sy){const a=me.sy.m||me.sy.m2,b=op.sy.m||op.sy.m2;if(a!==b&&STV[a+b])ln.push('운영: '+STV[a+b]);else if(a===b)ln.push('운영: 둘 다 '+STN[a]+' 성향 — '+STN[a]+' 구도에서 라인 우위와 조합 완성도가 승부를 가릅니다.');}
    out[t.id].vs[o.id]=ln;});});
  return out;}

/* ---------- 공개 저장본 pub/league ---------- */
function pack(){const names=new Set(L.ps.map(p=>p.n));L.teams.forEach(t=>t.m.forEach(n=>names.add(n)));DV=null;
  const st={};[...names].forEach(n=>{const s=stat(n);st[n]={mm:mainChamps(n).map(x=>x[0]),cw:widthOf(n),t:s.t,r:s.r,g:s.g,w:s.w,l:s.l,s:s.s,cs:s.cs,ls:s.ls,lp:s.lp,mc:s.mc,f:s.f};});
  const res={};Object.keys(L.res).forEach(k=>{const r=L.res[k];res[k]={a:r.a,b:r.b,s:(r.s||[]).map(x=>{if(!x||!x.w)return null;const o={w:x.w};if(x.pc)o.pc=x.pc;if(x.kda)o.kda=x.kda;if(x.len)o.len=x.len;return o;})};});
  const cm={};Object.keys(L.cm).forEach(k=>{const v=String(L.cm[k]||'').split('\n').map(s=>s.trim()).filter(Boolean);if(v.length)cm[k]=v;});
  return {v:1,id:L.id,name:L.name,open:!!L.open,rules:L.rules||'',o:L.o,teams:L.teams.map(t=>({id:t.id,name:t.name,cap:t.cap||'',m:t.m.slice(),pos:posOf(t),pr:Object.fromEntries(Object.entries(t.pr||{}).filter(([n])=>t.m.includes(n)))})),au:L.au&&(L.au.on||(L.au.log||[]).length)?{on:L.au.on?1:0,bud:L.au.bud,bt:Object.fromEntries(L.teams.map(t=>[t.id,budOf(t)])),cur:L.au.on?L.au.q[0]||'':'',left:L.au.on?L.au.q.length:0,bid:L.au.on&&L.au.bid?L.au.bid:null,last:(L.au.log||[]).slice(-6).reverse()}:null,lot:L.lot,res,sch:L.sch,
    aur:L.tm==='auc'||L.au?(()=>{const a=auO();return {bud:a.bud,btx:L.teams.some(t=>budOf(t)!==a.bud)?L.teams.map(t=>[t.name,budOf(t)]):null,min:a.min,inc:a.inc,size:a.size,auto:a.auto?1:0,tb:a.tb,ts:a.ts,note:L.caprule||''};})():null,
    ps:L.ps.map(p=>({n:p.n,r1:p.r1||'',r2:p.r2||'',t:p.t||'',src:p.src||''})),st,an:analyze(),cm,sp:L.sp.map(d=>({id:d.id,n:d.n,c:d.c,b:d.b,at:d.at,st:d.st,ok:d.ok||0}))};}
function schedulePub(ms){const g=G();if(!g||!g.OWNER||!READY)return;clearTimeout(pubT);pubT=setTimeout(()=>publish(false),ms==null?5000:ms);}
async function publish(force){const g=G();if(!g||!g.OWNER||!g.DB||!L||pubBusy)return;
  const P=pack(),key=h36(JSON.stringify(P));if(!force&&key===PUBK){pubSay('공개 리그 사이트가 최신 상태예요.');return;}
  pubBusy=true;pubSay('공개 리그 사이트를 갱신하는 중…');
  const k=new Date(Date.now()+KST);P.key=key;P.at=(k.getUTCMonth()+1)+'/'+k.getUTCDate()+' '+pad(k.getUTCHours())+':'+pad(k.getUTCMinutes());
  try{await g.DB.doc('pub/league').set(P);PUBK=key;pubSay(P.at+' 공개 리그 사이트를 갱신했어요.');}
  catch(e){pubSay('공개 리그 사이트를 갱신하지 못했어요 ('+((e&&e.code)||'오류')+').');}
  pubBusy=false;}
function pubSay(t){pubMsg=t;const el=$('lgpub');if(el)el.textContent=t;}

/* ---------- 공개 사이트 신청(#L1) 받기: gfPull() 이 접수함을 읽을 때마다 불림 ---------- */
function lgForm(vals){const g=G();if(!g||!g.DB||!g.CAN||!READY||!L)return;let add=0,up=0;
  (vals||[]).forEach(x=>{const txt=String((x&&x[1])||''),mm=txt.match(/#L1:([A-Za-z0-9_-]+)/g);if(!mm)return;
    mm.forEach(code=>{let o=null;try{o=b64d(code.slice(4));}catch(_){}if(!o||o.lg!==L.id||!o.n)return;
      const t=(typeof sheetT==='function'&&sheetT(x&&x[0]))||+o.at||0,gid=String(o.g||'').replace(/\s*#\s*/,'#').slice(0,40);
      const pp=gid&&g.pool.find(p=>p&&p.g&&nidL(p.g)===nidL(gid)),n=String((pp&&pp.n)||o.n).trim().slice(0,20),key=nidL(gid)||nidL(n);
      if(L.rm[key]&&+L.rm[key]>=t)return;
      const d={n,g:gid,ch:parseChamps(o.ch).out.map(x=>x[0]).slice(0,8),dy:LG.AV.clean(o.dy,LG.AV.D),hr:LG.AV.clean(o.hr,LG.AV.H),t:String(o.t||'').slice(0,20),r1:LANES.includes(o.r1)?o.r1:'',r2:LANES.includes(o.r2)&&o.r2!==o.r1?o.r2:'',memo:String(o.memo||'').slice(0,80),src:'sg',at:t,k:key};
      const ex=L.ps.find(p=>(p.k||nidL(p.g)||nidL(p.n))===key||p.n===n);
      if(ex){if((+ex.at||0)<t&&ex.src==='sg'){Object.assign(ex,d);up++;}return;}
      if(!L.open)return;L.ps.push(d);add++;});});
  let sp=0;(vals||[]).forEach(x=>{const txt=String((x&&x[1])||''),mm=txt.match(/#D1:([A-Za-z0-9_-]+)/g);if(!mm)return;
    mm.forEach(code=>{let o=null;try{o=b64d(code.slice(4));}catch(_){}if(!o||o.lg!==L.id||!o.n||!o.b)return;const id='d'+h36(code.slice(4));
      if(L.sprm[id]||L.sp.some(d=>d.id===id))return;const t=(typeof sheetT==='function'&&sheetT(x&&x[0]))||+o.at||0;
      L.sp.push({id,n:String(o.n).trim().slice(0,20),c:String(o.c||'').trim().slice(0,100),b:String(o.b).trim().slice(0,300),at:t,st:'q'});sp++;});});
  if(add||up||sp){save(true);draw();say([add||up?'리그 신청 '+(add?add+'명 새로 받음':'')+(up?(add?', ':'')+up+'명 내용 바뀜':''):'',sp?'후원 신청 '+sp+'건 새로 받음':''].filter(Boolean).join(' · ')+'.');}}
window.lgForm=lgForm;

/* ---------- 팀 구성 ---------- */
function setTeamCount(n){n=Math.max(3,Math.min(12,n|0));
  while(L.teams.length<n){L.tseq=(L.tseq||L.teams.length)+1;const id='t'+L.tseq;L.teams.push({id,name:L.teams.length+1+'팀',cap:'',m:[]});L.lot[id]=Math.random();}
  while(L.teams.length>n){const t=L.teams.pop();delete L.cm[t.id];}}
function assigned(){const m=new Map();L.teams.forEach(t=>t.m.forEach(n=>m.set(n,t.id)));return m;}
/* 라인 선호: 주 라인 0, 부 라인 1, 전라인 0.5, 그 밖(오프) 4. 엄격 모드면 주·부 라인(앞의 두 개)만 허용 */
const INF=1e6;
function prefOf(n){const p=poolOf(n),s=L.ps.find(x=>x.n===n);let a;
  if(s&&(s.r1||s.r2))a=[s.r1].concat(String(s.r2||'').split('|'));else if(p&&p.r)a=String(p.r).split(/[|,\/\s]+/);else a=[];
  a=a.filter(Boolean);return {all:a,any:a.includes('전라인')};}
function laneCost(n,Li,strict){const pf=prefOf(n),k=pf.all.indexOf(KO5[Li]);
  if(pf.any&&k!==0)return k===1?1:0.5;if(k===0)return 0;if(k===1)return 1;if(k>1)return strict?INF:1.5;return strict?INF:4;}
/* 헝가리안(최소 비용 배정). 행 n <= 열 m. 반환: 행마다 열 번호 */
function hungarian(C){const n=C.length,m=C[0].length,u=new Array(n+1).fill(0),v=new Array(m+1).fill(0),p=new Array(m+1).fill(0),way=new Array(m+1).fill(0);
  for(let i=1;i<=n;i++){p[0]=i;let j0=0;const minv=new Array(m+1).fill(Infinity),used=new Array(m+1).fill(false);
    do{used[j0]=true;const i0=p[j0];let d=Infinity,j1=0;
      for(let j=1;j<=m;j++)if(!used[j]){const cur=C[i0-1][j-1]-u[i0]-v[j];if(cur<minv[j]){minv[j]=cur;way[j]=j0;}if(minv[j]<d){d=minv[j];j1=j;}}
      for(let j=0;j<=m;j++){if(used[j]){u[p[j]]+=d;v[j]-=d;}else minv[j]-=d;}j0=j1;}while(p[j0]!==0);
    do{const j1=way[j0];p[j0]=p[j1];j0=j1;}while(j0);}
  const r=new Array(n).fill(-1);for(let j=1;j<=m;j++)if(p[j])r[p[j]-1]=j-1;return r;}
/* 자동 밸런스: ① 라인 배정(팀 수만큼 라인마다 한 명, 주 라인 우선) ② 라인마다 한 명씩 팀에 나눠 팀 점수 합을 맞춤 ③ 남는 사람은 후보 */
function autoBalance(){const ps=L.ps.map(p=>p.n),N=L.teams.length,P=ps.length,S=5*N,strict=!!L.lnStrict;DV=null;
  if(P<N){say('참가자가 팀 수보다 적어요.',1);return false;}
  const bench=Math.max(0,P-S),cols=S+bench,C=ps.map(n=>{const row=[];for(let c=0;c<S;c++)row.push(laneCost(n,c%5,strict));for(let b=0;b<bench;b++)row.push(2.5);return row;});
  let rows=C,map=ps;if(P>cols){return false;}
  const asg=hungarian(rows),lane={};let bad=0;
  asg.forEach((c,i)=>{if(c<S){if(C[i][c]>=INF)bad++;lane[map[i]]=c%5;}else lane[map[i]]=-1;});
  if(strict&&bad){const cnt=KO5.map((_,Li)=>ps.filter(n=>laneCost(n,Li,true)<INF).length);
    say('신청 라인만으로는 라인마다 '+N+'명을 채울 수 없어요 ('+KO5.map((x,i)=>x+' '+cnt[i]+'명').join(', ')+'). 엄격 모드를 끄거나 팀 수를 줄여 주세요.',1);return false;}
  const lv=(n,Li)=>{const s=stat(n);return s.ls[Li]!=null?s.ls[Li]:val(n);};
  const tm=Array.from({length:N},()=>({sum:0,pos:{},m:[]})),byLane=KO5.map((_,Li)=>ps.filter(n=>lane[n]===Li).sort((a,b)=>lv(b,Li)-lv(a,Li)));
  /* 센 라인 선수부터, 그 라인이 빈 팀 중 합이 가장 낮은 팀에 */
  const order=[];byLane.forEach((a,Li)=>a.forEach(n=>order.push([n,Li])));order.sort((x,y)=>lv(y[0],y[1])-lv(x[0],x[1]));
  order.forEach(([n,Li])=>{const t=tm.filter(t=>!Object.values(t.pos).includes(Li)).sort((a,b)=>a.sum-b.sum)[0];if(!t)return;t.pos[n]=Li;t.m.push(n);t.sum+=lv(n,Li);});
  const sums=()=>tm.map(t=>t.m.reduce((a,n)=>a+lv(n,t.pos[n]),0)),cost=()=>{const s=sums(),mu=s.reduce((a,b)=>a+b,0)/N;return s.reduce((a,x)=>a+(x-mu)*(x-mu),0);};
  let c=cost();for(let pass=0;pass<50;pass++){let imp=false;
    for(let Li=0;Li<5;Li++)for(let a=0;a<N;a++)for(let b=a+1;b<N;b++){const x=tm[a].m.find(n=>tm[a].pos[n]===Li),y=tm[b].m.find(n=>tm[b].pos[n]===Li);if(!x&&!y)continue;
      const sw=()=>{tm[a].m=tm[a].m.filter(n=>n!==x);tm[b].m=tm[b].m.filter(n=>n!==y);delete tm[a].pos[x];delete tm[b].pos[y];if(y){tm[a].m.push(y);tm[a].pos[y]=Li;}if(x){tm[b].m.push(x);tm[b].pos[x]=Li;}};
      sw();const c2=cost();if(c2<c-1e-9){c=c2;imp=true;}else{/* 되돌리기 */const xx=y,yy=x;tm[a].m=tm[a].m.filter(n=>n!==xx);tm[b].m=tm[b].m.filter(n=>n!==yy);delete tm[a].pos[xx];delete tm[b].pos[yy];if(x){tm[a].m.push(x);tm[a].pos[x]=Li;}if(y){tm[b].m.push(y);tm[b].pos[y]=Li;}}}
    if(!imp)break;}
  /* 후보: 인원이 적고 합이 낮은 팀부터 */
  ps.filter(n=>lane[n]===-1).sort((a,b)=>val(b)-val(a)).forEach(n=>{const s=sums(),t=tm.map((t,i)=>[t,s[i]]).sort((p,q)=>p[0].m.length-q[0].m.length||p[1]-q[1])[0][0];t.m.push(n);});
  L.teams.forEach((t,i)=>{const T=tm[i];t.m=T.m.slice().sort((a,b)=>(T.pos[a]??9)-(T.pos[b]??9));t.pos=Object.assign({},T.pos);if(!t.m.includes(t.cap))t.cap='';});L.dr={caps:[],picks:[],on:0};L.teams.forEach(t=>{delete t.pr;});if(L.au)L.au.on=0;
  const off=L.teams.reduce((a,t)=>a+t.m.filter(n=>t.pos[n]!=null&&laneCost(n,t.pos[n],false)>=4).length,0),mainN=L.teams.reduce((a,t)=>a+t.m.filter(n=>t.pos[n]!=null&&laneCost(n,t.pos[n],false)===0).length,0);
  say('자동 밸런스로 나눴어요: 라인마다 한 명씩, 주 라인 '+mainN+'명'+(off?', 신청하지 않은 라인 '+off+'명':'')+(bench?', 후보 '+bench+'명':'')+(P<S?' (인원이 모자라 빈 라인이 있어요)':'')+'. 아래에서 고칠 수 있어요.');return true;}
/* 팀 라인(t.pos) — 지금 팀에 있는 멤버만 */
const posOf=t=>{const o={};Object.entries(t.pos||{}).forEach(([n,Li])=>{if(t.m.includes(n)&&Li>=0&&Li<5)o[n]=+Li;});return o;};
function seedByScore(){DV=null;const s=t=>{const v=t.m.map(val).sort((a,b)=>b-a).slice(0,5);return v.length?v.reduce((a,b)=>a+b,0)/v.length:0;};L.teams.sort((a,b)=>s(b)-s(a));}
/* 팀장 드래프트: 스네이크 순서 (1→N, N→1, …) */
const drTurn=()=>{const N=L.teams.length,k=L.dr.picks.length,r=Math.floor(k/N),c=k%N;return r%2?N-1-c:c;};
/* ---------- 경매: 팀장마다 같은 예산, 한 명씩 올려 최고가 팀이 낙찰. 유찰은 뒤로, 남은 사람은 최소가로 자동 배정 ---------- */
const AUD={bud:1000,min:10,inc:10,size:5,ord:'score',auto:1,tb:20,ts:40};
const auO=()=>Object.assign({},AUD,L.au||{});
const auSpent=t=>Object.entries(t.pr||{}).reduce((a,[n,p])=>a+(t.m.includes(n)?+p||0:0),0);
/* 팀 예산: 팀별로 정했으면 그 값(bt), 아니면 기본 예산 */
const budOf=t=>{const a=auO(),v=a.bt&&a.bt[t.id];return v!=null&&v!==''?+v:a.bud;};
const auLeft=t=>budOf(t)-auSpent(t),auNeed=t=>Math.max(0,auO().size-t.m.length);
/* 이 팀이 지금 부를 수 있는 최고가: 남은 자리마다 최소가는 남겨 둠 */
const auMax=t=>auNeed(t)<=0?0:auLeft(t)-auO().min*(auNeed(t)-1);
/* 경매 팀 라인: 운영진이 직접 정한 라인(t.posm)은 두고, 나머지는 주→부 라인 선호로 빈 라인에 자동 배정(넘치면 후보) */
/* 경매 팀 라인: 한 번 정해진 라인은 그대로 둠(새로고침·다음 낙찰에도 안 바뀜). 새로 들어온 사람만
   비어 있는 주→부 라인에 넣고, 맞는 라인이 없으면 후보로 둠. 팀이 다 차면(또는 경매 끝) 후보로 빈 라인을 채움 */
function autoPos(t,fill){const old=t.pos||{},man=t.posm||{},po={},used=new Set();
  t.m.forEach(n=>{const Li=old[n];if(Li!=null&&Li>=0&&Li<5&&!used.has(+Li)){po[n]=+Li;used.add(+Li);}});
  t.m.forEach(n=>{if(po[n]!=null||man[n]==='b')return;let best=-1,bc=1e9;[0,1,2,3,4].forEach(i=>{if(used.has(i))return;const c=laneCost(n,i,false);if(c<bc){bc=c;best=i;}});
    if(best>=0&&bc<4){po[n]=best;used.add(best);}});
  if(fill||t.m.length>=auO().size){const empty=[0,1,2,3,4].filter(i=>!used.has(i)),bench=t.m.filter(n=>po[n]==null&&man[n]!=='b');
    if(empty.length&&bench.length){const extra=Math.max(0,bench.length-empty.length),C=bench.map(n=>empty.map(i=>laneCost(n,i,false)).concat(Array(extra).fill(50)));hungarian(C).forEach((c,k)=>{if(c>=0&&c<empty.length)po[bench[k]]=empty[c];});}}
  t.pos=po;}
const auPosAll=fill=>L.teams.forEach(t=>autoPos(t,fill));
function auStart(){const a=auO(),caps=L.teams.map((t,i)=>L.dr.caps[i]||'');
  if(caps.some(c=>!c)){say('팀마다 팀장을 골라 주세요.',1);return false;}if(new Set(caps).size!==caps.length){say('팀장이 겹쳐요.',1);return false;}
  {const low=L.teams.filter(t=>budOf(t)<a.min*(a.size-1));if(low.length){say('예산이 너무 적은 팀이 있어요('+low.map(t=>t.name+' '+budOf(t)+'점').join(', ')+'): 최소 '+(a.min*(a.size-1))+'점은 있어야 '+(a.size-1)+'명을 살 수 있어요.',1);return false;}}
  let q=L.ps.map(p=>p.n).filter(n=>!caps.includes(n));
  if(a.ord==='score')q.sort((x,y)=>val(y)-val(x));else if(a.ord==='rand'){for(let i=q.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[q[i],q[j]]=[q[j],q[i]];}}
  L.teams.forEach((t,i)=>{t.cap=caps[i];t.m=[caps[i]];t.pr={};t.pos={};});L.dr.on=0;
  const pins={};L.teams.forEach(t=>{pins[t.id]=String(1000+Math.floor(Math.random()*9000));});
  L.teams.forEach(t=>{t.posm={};});auPosAll();
  L.au=Object.assign({},a,{on:1,q,bid:null,log:[],pass:0,pins,lot:0,rj:[],np:0});auNext(L.au);return true;}
/* 다음 매물로: 번호(lot)를 올려 지난 매물에 대한 입찰을 무효로, 자동 진행이면 시작 대기 시간부터 */
function auNext(a){a.lot=(+a.lot||0)+1;a.ls=Date.now();a.bid=null;a.end=a.on&&a.auto&&a.q.length?Date.now()+a.ts*1000:0;}
/* 입찰: 틀리면 이유 문구를 돌려줌(운영진 화면이면 바로 보여 줌). src='cap' 은 공개 화면 팀장 입찰 */
function auBid(tid,amt,src){const a=L.au,t=L.teams.find(x=>x.id===tid);if(!a||!a.on||!a.q.length||!t)return '지금은 경매 중이 아니에요.';
  const cur=a.bid?a.bid.p:0,p=amt!=null?Math.floor(+amt):(a.bid?cur+a.inc:a.min),bad=m=>{if(src!=='cap')say(m,1);return m;};
  if(!(p>0))return bad('금액을 확인해 주세요.');if(a.bid&&a.bid.t===tid)return bad('이미 '+t.name+'이(가) 최고가예요.');
  if(p<a.min)return bad('최소 '+a.min+'점부터예요.');if(a.bid&&p<=cur)return bad('지금 최고가('+cur+'점)보다 높아야 해요.');
  if(p>auMax(t))return bad(t.name+'은(는) 최대 '+auMax(t)+'점까지 부를 수 있어요(남은 '+auLeft(t)+'점, 남은 자리 '+auNeed(t)+').');
  a.bid={t:tid,p,src:src||'admin',at:Date.now()};a.np=0;if(a.auto)a.end=Date.now()+a.tb*1000;if(src!=='cap')say('');return '';}
function auSell(){const a=L.au;if(!a||!a.bid||!a.q.length)return;const n=a.q.shift(),t=L.teams.find(x=>x.id===a.bid.t);t.m.push(n);t.pr=t.pr||{};t.pr[n]=a.bid.p;a.log.push({n,t:t.id,p:a.bid.p});a.np=0;autoPos(t);auNext(a);say(n+' → '+t.name+' '+t.pr[n]+'점 낙찰.');}
function auPass(){const a=L.au;if(!a||!a.q.length)return;const n=a.q.shift();a.q.push(n);a.log.push({n,t:'',p:0});a.pass=(a.pass||0)+1;a.np=(a.np||0)+1;auNext(a);say(n+' 유찰 — 맨 뒤로 보냈어요.');}
function auUndo(){const a=L.au;if(!a||!a.log.length)return;const x=a.log.pop();a.bid=null;
  if(x.t){const t=L.teams.find(y=>y.id===x.t);if(t){t.m=t.m.filter(n=>n!==x.n);if(t.pr)delete t.pr[x.n];}}else{a.q=a.q.filter(n=>n!==x.n);}
  a.q.unshift(x.n);a.np=0;auPosAll();auNext(a);say(x.n+' 경매를 되돌렸어요.');}
/* 남은 사람: 자리가 빈 팀에 최소가로(남은 예산 많은 팀부터) */
function auFill(){const a=L.au;if(!a)return;let k=0;while(a.q.length){const ok=L.teams.filter(t=>auNeed(t)>0).sort((x,y)=>auLeft(y)-auLeft(x));if(!ok.length)break;
    const t=ok[0],n=a.q.shift(),p=Math.min(a.min,Math.max(0,auLeft(t)));t.m.push(n);t.pr=t.pr||{};t.pr[n]=p;a.log.push({n,t:t.id,p,auto:1});k++;}
  auPosAll(true);auNext(a);say(k+'명을 자리가 빈 팀에 최소가로 넣었어요'+(a.q.length?' (자리가 없어 남은 사람 '+a.q.length+'명은 후보 없이 남음)':'')+'.');}
/* ---------- 공개 화면 실시간 경매판 pub/lgauc (PIN 은 넣지 않음) ---------- */
let AUPK='';
/* 팀장 규칙: 경매 설정으로 자동 요약 + 운영진이 쓴 글(L.caprule) → 공개 사이트 [규칙]·[경매] 탭 */
/* 라인 배치표: 팀 × (탑·정글·미드·원딜·서폿·후보). 지금 매물의 주·부 라인 칸을 강조 */
function laneTbl(cur){const pf=cur?prefOf(cur).all:[],hl=i=>pf[0]===KO5[i]?' style="background:var(--ok-bg)"':pf.slice(1).includes(KO5[i])?' style="background:var(--blue-bg)"':'';
  const cell=(t,n)=>{const Li=posOf(t)[n],c=Li!=null?laneCost(n,Li,false):null;return '<b>'+E(n)+'</b>'+(t.pr&&t.pr[n]!=null?' <small style="color:var(--muted)">'+t.pr[n]+'</small>':'')+(c===0?'':c!=null&&c<4?' <span class="lg-tag">부</span>':c!=null?' <span class="lg-tag c">오프</span>':'');};
  return '<div class="lg-scroll"><table class="lg-t lg-lane"><thead><tr><th>팀</th>'+KO5.map((l,i)=>'<th'+hl(i)+'>'+l+'</th>').join('')+'<th>후보</th></tr></thead><tbody>'+L.teams.map(t=>{const po=posOf(t),by={};Object.keys(po).forEach(n=>{by[po[n]]=n;});
    return '<tr><td><b>'+E(t.name)+'</b></td>'+KO5.map((_,i)=>'<td'+hl(i)+'>'+(by[i]?cell(t,by[i]):'<span style="color:var(--muted)">–</span>')+'</td>').join('')+'<td>'+t.m.filter(n=>po[n]==null).map(n=>cell(t,n)).join('<br>')+'</td></tr>';}).join('')+'</tbody></table></div>'+
    (cur?'<p style="font-size:12px;color:var(--muted);margin:4px 0 0">초록 칸 = 지금 매물 '+E(cur)+'의 주 라인, 파란 칸 = 부 라인. 라인은 주→부 선호로 자동 배정되고, 팀 카드에서 바꾸면 그대로 둬요.</p>':'');}
function capRuleBox(){return '<label class="f" style="margin-top:10px">팀장 규칙 (운영진 글 · 공개 사이트 [규칙]·[경매] 탭에 자동 요약과 함께 보여요)<textarea data-lgk="caprule" maxlength="3000" style="min-height:90px" placeholder="예) 팀장은 경매 10분 전까지 접속. 입찰 철회 불가. 담합·대리 입찰 금지.">'+E(L.caprule||'')+'</textarea></label>';}
/* 신청자 라인표: 주 라인(신청 1순위)별로 사람과 상태(팀장·낙찰·경매 중·대기·유찰) */
function auPl(){const a=L.au||{},q=a.q||[],cur=a.on?q[0]:'',pass=new Set((a.log||[]).filter(x=>!x.t).map(x=>x.n)),own={};L.teams.forEach(t=>t.m.forEach(n=>{own[n]=t;}));
  return L.ps.map(p=>{const n=p.n,pf=prefOf(n).all,s=stat(n),t=own[n],Li=t?posOf(t)[n]:null;
    return {n,r1:pf[0]||'',r2:pf.slice(1,3).join('·'),ti:s.t||'',cs:s.cs,st:t?(t.cap===n?'cap':'sold'):n===cur?'cur':q.includes(n)?(pass.has(n)?'pass':'wait'):'out',tm:t?t.id:'',p:t&&t.pr&&t.pr[n]!=null?t.pr[n]:null,ln:Li!=null?KO5[Li]:'',q:q.indexOf(n)};});}
function plHtml(pl,TN){const col=[...KO5,'전라인'],grp={};col.forEach(c=>{grp[c]=[];});const other=[];pl.forEach(x=>{(grp[x.r1]||other).push(x);});
  const ord={cur:0,wait:1,pass:2,cap:3,sold:4,out:5},stx=x=>x.st==='cap'?E(TN(x.tm))+' 팀장':x.st==='sold'?E(TN(x.tm))+' '+(x.p!=null?x.p+'점':'')+(x.ln&&x.ln!==x.r1?' · '+x.ln:''):x.st==='cur'?'경매 중':x.st==='pass'?'유찰 · 다시 나옴':x.st==='wait'?(x.q>0?x.q+'번째 뒤':'대기'):'';
  const box=(c,L2)=>{L2.sort((a,b)=>ord[a.st]-ord[b.st]||(b.cs||0)-(a.cs||0));const left=L2.filter(x=>x.st==='wait'||x.st==='cur'||x.st==='pass').length;
    return '<div><h4>'+E(c)+' <small style="font-weight:400;color:var(--muted)">남은 '+left+' / '+L2.length+'명</small></h4><ul>'+L2.map(x=>'<li class="'+(x.st==='cur'?'cur':x.st==='sold'||x.st==='cap'?'done':'')+'"><b>'+E(x.n)+'</b> <small>'+E(x.ti||'')+(x.cs!=null?' · '+x.cs:'')+(x.r2?' · 부 '+E(x.r2):'')+'</small><br><small>'+stx(x)+'</small></li>').join('')+'</ul></div>';};
  return '<div class="lg-pl">'+col.filter(c=>grp[c].length||KO5.includes(c)).map(c=>box(c,grp[c])).join('')+(other.length?box('라인 미정',other):'')+'</div>';}
function auPack(){const a=L.au;if(!a)return {lg:L.id,on:0,note:L.caprule||''};const n=a.on?a.q[0]||'':'',s=n?stat(n):null;
  return {lg:L.id,note:L.caprule||'',on:a.on?1:0,min:a.min,inc:a.inc,bud:a.bud,size:a.size,auto:a.auto?1:0,tb:a.tb,ts:a.ts,lot:a.lot||0,end:a.end||0,
    cur:n?{n,r:s.r,t:s.t,cs:s.cs,g:s.g,w:s.w,mm:mainChamps(n).map(x=>x[0]).slice(0,4)}:null,left:a.on?a.q.length:0,next:a.on?a.q.slice(1,6):[],bid:a.bid?{t:a.bid.t,p:a.bid.p,src:a.bid.src||''}:null,
    teams:L.teams.map(t=>({id:t.id,name:t.name,cap:t.cap||'',pos:posOf(t),bud:budOf(t),left:auLeft(t),need:auNeed(t),max:auMax(t),m:t.m.map(x=>[x,t.pr&&t.pr[x]!=null?t.pr[x]:null])})),
    pl:auPl(),log:(a.log||[]).slice(-10).reverse(),rj:(a.rj||[]).slice(-12)};}
function auPub(){const g=G();if(!g||!g.DB||!g.CAN||!L||!L.au)return;const P=auPack(),k=JSON.stringify(P);if(k===AUPK)return;AUPK=k;P.at=Date.now();g.DB.doc('pub/lgauc').set(P).catch(()=>{AUPK='';});}
/* 팀장 입찰(#A1) 받기: 주인 화면이 접수함을 실시간으로 보고, 들어온 순서(서버 시각)대로 처리 */
let AUL=null;const AUSEEN=new Set();
function auListen(){const g=G();if(AUL||!g||!g.OWNER||!window.firebase||!firebase.firestore)return;
  try{const fs=firebase.firestore(),TS=firebase.firestore.Timestamp;
    AUL=(window.kgsFresh||((r,n,e)=>r.onSnapshot(n,e)))(fs.collection('inbox').where('t','>',TS.fromMillis(Date.now()-30*6e4)),q=>{const add=[];
      q.docs.forEach(d=>{if(AUSEEN.has(d.id))return;const x=d.data({serverTimestamps:'estimate'})||{},c=String(x.c||''),m=c.match(/#A1:([A-Za-z0-9_-]+)/);if(!m){AUSEEN.add(d.id);return;}
        let o=null;try{o=b64d(m[1]);}catch(_){}AUSEEN.add(d.id);if(o)add.push(Object.assign(o,{_t:x.t&&x.t.toMillis?x.t.toMillis():Date.now(),_id:d.id}));});
      if(add.length)auTake(add.sort((a,b)=>a._t-b._t));},err=>{console.warn('경매 입찰 읽기',err&&err.code);AUL=null;});}catch(e){console.warn(e);}}
function auTake(list){const a=L&&L.au;if(!a||!a.on||!READY)return;let ch=0;a.rj=a.rj||[];
  const rj=(o,why)=>{a.rj.push({t:o.t,why,k:o.k,at:Date.now()});a.rj=a.rj.slice(-12);ch=1;};
  list.forEach(o=>{if(o.lg!==L.id||!a.pins||!a.pins[o.t])return;if(o._t<(a.ls||0)-2000&&o.k!==a.lot)return; /* 지난 매물 입찰(새로고침 전 것)은 조용히 버림 */
    if(String(o.pin||'')!==String(a.pins[o.t])){rj(o,'PIN이 틀렸어요.');return;}
    if(o.k!==a.lot){rj(o,'이미 다음 사람으로 넘어갔어요.');return;}
    const e=auBid(o.t,o.p,'cap');if(e)rj(o,e);else ch=1;});
  if(ch){save(true);draw();}}
/* 자동 진행: 마감 시각이 지나면 입찰이 있으면 낙찰, 없으면 유찰. 한 바퀴 모두 유찰이면 멈춤 */
function auTick(){const a=L&&L.au,g=G();if(!a||!a.on||!a.auto||!a.end||!g||!g.OWNER||!READY)return;
  const cd=document.getElementById('lgaucd');if(cd)cd.textContent=Math.max(0,Math.ceil((a.end-Date.now())/1000))+'초';
  if(Date.now()<a.end||!a.q.length)return;
  if(a.bid)change(auSell);else{change(auPass);if((a.np||0)>=a.q.length){a.auto=0;a.end=0;save(true);draw(true);say('한 바퀴 모두 유찰돼서 자동 진행을 멈췄어요. "남은 사람 최소가로 자동 배정"을 쓰거나 다시 켜 주세요.',1);}}}
setInterval(auTick,500);
function drStart(){const caps=L.teams.map((t,i)=>L.dr.caps[i]||'');if(caps.some(c=>!c)){say('팀마다 팀장을 골라 주세요.',1);return false;}
  if(new Set(caps).size!==caps.length){say('팀장이 겹쳐요.',1);return false;}
  L.teams.forEach((t,i)=>{t.cap=caps[i];t.m=[caps[i]];t.pos={};delete t.pr;});if(L.au)L.au.on=0;L.dr.picks=[];L.dr.on=1;return true;}
function drPick(n){if(!L.dr.on)return;const t=L.teams[drTurn()];if(assigned().has(n))return;t.m.push(n);L.dr.picks.push(n);}
function drUndo(){const n=L.dr.picks.pop();if(n==null)return;L.teams.forEach(t=>{t.m=t.m.filter(x=>x!==n);});}

/* ---------- 화면 ---------- */
const CSS=`
#lgroot .lg-sub{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px}
#lgroot .lg-sub button[aria-selected="true"]{background:var(--text);color:var(--bg);border-color:var(--text)}
#lgroot .lg-card{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:14px 16px;margin:0 0 14px}
#lgroot .lg-card h3{margin:0 0 10px;font-size:15px}
#lgroot .lg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px 14px}
#lgroot label.f{display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--muted)}
#lgroot label.f input,#lgroot label.f select,#lgroot textarea{font-size:14px;color:var(--text)}
#lgroot textarea{width:100%;box-sizing:border-box;min-height:120px;background:var(--field);border:1px solid var(--line);border-radius:6px;padding:8px 10px;font:inherit;resize:vertical}
#lgroot .lg-msg{min-height:1.4em;font-size:13.5px;color:var(--ok);margin:0 0 10px}#lgroot .lg-msg.bad{color:var(--bad)}
#lgroot .lg-sum{margin:8px 0 0;padding-left:18px;font-size:13.5px;color:var(--muted)}
#lgroot table.lg-t{border-collapse:collapse;width:100%;font-size:13.5px}
#lgroot .lg-t th{font-size:12px;color:var(--muted);text-align:left;padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}
#lgroot .lg-t td{padding:6px 8px;border-bottom:1px solid var(--line);vertical-align:middle}
#lgroot .lg-t td.n{font-variant-numeric:tabular-nums;white-space:nowrap}
#lgroot .lg-t input,#lgroot .lg-t select{width:auto}
#lgroot .lg-tag{display:inline-block;font-size:11px;padding:1px 7px;border-radius:999px;background:var(--blue-bg);color:var(--blue);margin-left:4px;white-space:nowrap}
#lgroot .lg-tag.p{background:var(--ok-bg);color:var(--ok)}#lgroot .lg-tag.c{background:var(--red-bg);color:var(--red)}
#lgroot .lg-teams{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:12px}
#lgroot .lg-team{border:1px solid var(--line);border-radius:8px;padding:10px 12px;background:var(--card)}
#lgroot .lg-team.turn{border-color:var(--accent);box-shadow:0 0 0 2px color-mix(in oklab,var(--accent) 30%,transparent)}
#lgroot .lg-th{display:flex;gap:6px;align-items:center;margin-bottom:8px}#lgroot .lg-th input{flex:1;min-width:0;font-weight:700}
#lgroot .lg-th .sd{font-size:12px;color:var(--muted);white-space:nowrap}
#lgroot .lg-mem{display:flex;align-items:center;gap:6px;padding:4px 0;border-top:1px solid var(--line);font-size:13.5px}
#lgroot .lg-mem b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#lgroot .lg-mem small{color:var(--muted);white-space:nowrap}
#lgroot .lg-mem button{padding:1px 8px;font-size:12px}
#lgroot .lg-mem{flex-wrap:wrap}#lgroot .lg-mem small{order:5;flex-basis:100%;padding-left:2px}#lgroot .lg-mem button{order:4;margin-left:auto}#lgroot .lg-mem .lg-tag{margin-left:0}
#lgroot .lg-avg{font-size:12.5px;color:var(--muted);margin-top:6px}
#lgroot .lg-av{display:flex;flex-wrap:wrap;gap:6px}#lgroot .lg-av button{font-size:13px;padding:5px 10px}
#lgroot .lg-av button small{color:var(--muted);margin-left:4px}
#lgroot .lg-turn{font-weight:700;margin:0 0 10px;font-size:14.5px}
#lgroot .lg-m{border:1px solid var(--line);border-radius:8px;padding:10px 12px;margin:0 0 8px;background:var(--card)}
#lgroot .lg-mh{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;font-size:13.5px}
#lgroot .lg-mh .vs{font-weight:700;font-size:14.5px}#lgroot .lg-mh .rl{color:var(--muted);font-size:12.5px;min-width:110px}
#lgroot .lg-mh .sc{font-weight:800;font-variant-numeric:tabular-nums}
#lgroot .lg-sets{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px;align-items:center}
#lgroot .lg-set{display:flex;align-items:center;gap:4px;font-size:12.5px;color:var(--muted);border:1px solid var(--line);border-radius:6px;padding:4px 6px}
#lgroot .lg-set select{width:auto;padding:3px 6px;font-size:13px}#lgroot .lg-set label{cursor:pointer;font-size:12px;color:var(--blue)}
#lgroot .lg-set .ch{font-size:11.5px;color:var(--muted);max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#lgroot .lg-stale{color:var(--bad);font-size:12.5px}
#lgroot .lg-an{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:12px}
#lgroot .lg-an ul{margin:4px 0 8px;padding-left:18px;font-size:13.5px}#lgroot .lg-an h4{margin:8px 0 2px;font-size:13px}
#lgroot .lg-an .pro{color:var(--ok)}#lgroot .lg-an .con{color:var(--bad)}
#lgroot .lg-row{display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end}
#lgroot .lg-row>*{flex:0 0 auto}#lgroot .lg-row input,#lgroot .lg-row select{width:auto}
#lgroot .lg-f{font-size:11px;letter-spacing:1px;font-family:ui-monospace,monospace}#lgroot .lg-f i{font-style:normal;color:var(--ok)}#lgroot .lg-f u{text-decoration:none;color:var(--bad)}
#lgroot .lg-scroll{overflow-x:auto}
#lgroot .lg-aug{display:flex;flex-direction:column;gap:18px;margin-top:14px}#lgroot .lg-aug>div{border:1px solid var(--line);border-radius:8px;padding:12px 14px;background:var(--bg)}#lgroot .lg-aug>div>b:first-child{display:block;font-size:14px!important;margin:0 0 8px}#lgroot .lg-aug .lg-t{background:var(--card)}#lgroot .lg-aug .lg-t td:first-child{white-space:nowrap}#lgroot .lg-aug .lg-t td,#lgroot .lg-aug .lg-t th{padding:5px 6px}#lgroot .lg-aug input[data-lgaui]{width:64px!important}#lgroot .lg-lane td,#lgroot .lg-lane th{white-space:nowrap;font-size:12.5px;padding:5px 6px}
#lgroot .lg-pl{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px}#lgroot .lg-pl>div{border:1px solid var(--line);border-radius:8px;background:var(--card);padding:8px 10px}#lgroot .lg-pl h4{margin:0 0 6px;font-size:13.5px}#lgroot .lg-pl ul{list-style:none;margin:0;padding:0;font-size:12.5px}#lgroot .lg-pl li{padding:3px 0;border-top:1px solid var(--line)}#lgroot .lg-pl li.done{opacity:.5}#lgroot .lg-pl li.cur{background:var(--ok-bg);font-weight:700}
#lgroot .lg-auc{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:10px;margin:10px 0}
#lgroot .lg-auc>div{border:1px solid var(--line);border-radius:8px;padding:12px 14px;display:flex;flex-direction:column;gap:2px}
#lgroot .lg-auc b{font-size:24px}#lgroot .lg-auc small{font-size:12.5px;color:var(--muted)}#lgroot .lg-auc-k{font-size:12px;font-weight:700;color:var(--muted)}
#lgroot .lg-auc-b{background:var(--ok-bg)}#lgroot .lg-auc-b b{color:var(--ok)}
@media (max-width:640px){#lgroot .lg-auc{grid-template-columns:1fr}}
@media (max-width:640px){#lgroot .lg-an{grid-template-columns:1fr}#lgroot .lg-card{padding:12px}}
`;
const SUBS=[['set','설정·규칙'],['ps','참가자'],['team','팀 구성'],['sch','일정'],['res','결과 입력'],['an','전력 분석'],['sp','후원']];
function draw(force){const root=$('lgroot');if(!root||!L)return;
  const a=document.activeElement;if(!force&&a&&root.contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.type!=='file'&&a.type!=='checkbox'){root._pend=true;return;}root._pend=false;DV=null;
  const msg=$('lgmsg')?$('lgmsg').outerHTML:'<p id="lgmsg" class="lg-msg" role="status"></p>';
  root.innerHTML='<h2>리그전</h2><p class="sub">리그 설정·신청·팀 구성·일정·결과를 관리합니다. 바뀐 내용은 몇 초 뒤 공개 리그 사이트(<a href="league/" target="_blank" rel="noopener">league/</a>)에 자동 반영됩니다'+(G().OWNER?'':' (공개 사이트 갱신은 주인 화면에서 됩니다)')+'.</p>'+
    '<div class="lg-sub" role="tablist">'+SUBS.map(([k,n])=>'<button type="button" role="tab" data-lgsub="'+k+'" aria-selected="'+(SUB===k)+'">'+n+(k==='ps'?' <small>('+L.ps.length+')</small>':k==='sp'&&L.sp.some(d=>d.st==='q')?' <small>(신청 '+L.sp.filter(d=>d.st==='q').length+')</small>':'')+'</button>').join('')+'</div>'+msg+
    '<div id="lgbody">'+(({set:vSet,ps:vPs,team:vTeam,sch:vSch,res:vRes,an:vAn,sp:vSp})[SUB]||vSet)()+'</div>';}
function bo(b){return b===1?'단판':b===3?'3판 2선승':'5판 3선승';}
const sel=(k,v,opts)=>'<select data-lgo="'+k+'">'+opts.map(([x,n])=>'<option value="'+E(x)+'"'+(String(x)===String(v)?' selected':'')+'>'+E(n)+'</option>').join('')+'</select>';
function vSet(){const o=LG.opts(L),f=o.fmt,n=L.teams.length,B=[[1,'단판'],[3,'3판 2선승'],[5,'5판 3선승']];
  const rrish=['drr','rr_po4','rr_f2','ladder','groups','swiss'].includes(f),po=['rr_po4','ladder','groups','se','de'].includes(f),fin=po||['rr_f2','swiss'].includes(f);
  const P=o.pts,num=(k,v)=>'<input type="number" step="1" data-lgp="'+k+'" value="'+E(v)+'" style="width:64px">';
  const tbo=[['h2h','승자승'],['sd','세트 득실'],['sw','세트 다승'],['w','승수'],['lot','추첨'],['','(없음)']];
  const R=LG.resolve(L);
  return '<div class="lg-card"><h3>리그 기본</h3><div class="lg-grid">'+
    '<label class="f">리그 이름<input data-lgk="name" maxlength="40" value="'+E(L.name)+'"></label>'+
    '<label class="f">방식'+sel('fmt',f,Object.entries(LG.FMT).map(([k,v])=>[k,v.n]))+'</label>'+
    '<label class="f">팀 수 (3~12)<input type="number" min="3" max="12" data-lgk="nT" value="'+n+'"></label>'+
    (rrish||f==='rr1'||f==='rr3'?'<label class="f">'+(f==='swiss'?'스위스 라운드':f==='groups'?'조별리그':'리그 경기')+(f==='rr1'||f==='rr3'?' (방식에 고정)':'')+(f==='rr1'||f==='rr3'?'<select disabled><option>'+bo(o.bo)+'</option></select>':sel('bo',o.bo,B))+'</label>':'')+
    (po?'<label class="f">토너먼트 경기'+sel('pbo',o.pbo,B)+'</label>':'')+(fin?'<label class="f">결승'+sel('fbo',o.fbo,B)+'</label>':'')+
    (f==='groups'?'<label class="f">조 수'+sel('grp',o.grp,[[2,'2개 조'],[3,'3개 조'],[4,'4개 조']])+'</label><label class="f">조별 진출'+sel('adv',o.adv,[[1,'조 1위'],[2,'조 1·2위']])+'</label>':'')+
    (f==='swiss'?'<label class="f">스위스 라운드 수'+sel('swr',o.swr||0,[[0,'자동('+Math.ceil(Math.log2(Math.max(2,n)))+')']].concat(Array.from({length:Math.max(0,n-2)},(_,i)=>[i+2,(i+2)+'라운드'])))+'</label>':'')+
    (f==='ladder'?'<label class="f">계단식 참가'+sel('lad',o.lad,[[3,'상위 3팀'],[4,'상위 4팀'],[5,'상위 5팀'],[6,'상위 6팀']])+'</label>':'')+
    (f==='de'?'<label class="f">결승 리셋'+sel('gf2',o.gf2?1:0,[[0,'없음(결승 한 번)'],[1,'있음(패자조 팀이 이기면 한 번 더)']])+'</label>':'')+
    '<label class="f">신청 받기'+sel('open',L.open?1:0,[[1,'받는 중'],[0,'마감']])+'</label>'+
    '</div></div>'+
    '<div class="lg-card"><h3>승점 · 동점 처리</h3><div class="lg-row" style="font-size:13px">단판: 승 '+num('w',P.w)+' 패 '+num('l',P.l)+' · 다전제: 완승(2:0·3:0·3:1) '+num('w20',P.w20)+' 신승(2:1·3:2) '+num('w21',P.w21)+' 석패(1:2·2:3) '+num('l12',P.l12)+' 완패 '+num('l02',P.l02)+
    ' <button type="button" class="sm" data-lgact="ptsdef">기본값(승3·패0 / 3·2·1·0)</button></div>'+
    '<div class="lg-row" style="margin-top:10px;font-size:13px">동점이면 '+[0,1,2].map(i=>'<select data-lgtb="'+i+'">'+tbo.map(([k,nm])=>'<option value="'+k+'"'+((o.tb[i]||'')===k?' selected':'')+'>'+nm+'</option>').join('')+'</select>').join(' → ')+' → 시드 <button type="button" class="sm" data-lgact="relot" title="추첨 순서를 새로 뽑습니다">추첨 다시 하기</button></div>'+
    '<p class="sc" style="margin:8px 0 0;font-size:12.5px;color:var(--muted)">추첨 순서(동점 마지막 기준): '+L.teams.slice().sort((a,b)=>(L.lot[b.id]||0)-(L.lot[a.id]||0)).map(t=>E(t.name)).join(' › ')+'</p></div>'+
    '<div class="lg-card"><h3>규칙 (공개 사이트에 그대로 보임)</h3><textarea data-lgk="rules" maxlength="5000" placeholder="예: 경기 시각 10분 전까지 입장. 지각 15분이면 몰수패. 피어리스 드래프트…">'+E(L.rules)+'</textarea>'+
    '<b style="font-size:13px;display:block;margin-top:10px">자동 요약</b><ul class="lg-sum">'+LG.summary(L).map(s=>'<li>'+E(s)+'</li>').join('')+'</ul></div>'+
    '<div class="lg-card"><h3>공개 리그 사이트</h3><p style="margin:0 0 8px;font-size:13.5px"><a href="league/" target="_blank" rel="noopener">league/ 열기</a> · 경기 '+R.M.filter(m=>!m.bye).length+'개 · 결과 입력 '+R.M.filter(m=>m.done&&!m.bye).length+'개'+(R.champ?' · 우승 '+E(R.nm(R.champ)):'')+'</p>'+
    (G().OWNER?'<div class="lg-row"><button type="button" class="go" data-lgact="pub">지금 갱신</button><span id="lgpub" style="font-size:13px;color:var(--muted)">'+E(pubMsg)+'</span></div>':'<p style="font-size:13px;color:var(--muted);margin:0">공개 사이트 갱신은 주인 화면이 열려 있을 때 자동으로 됩니다.</p>')+
    '<div class="lg-row" style="margin-top:12px"><button type="button" data-lgact="newlg">새 리그 시작…</button><span style="font-size:12.5px;color:var(--muted)">지금 리그는 league/arc-'+E(L.id)+' 로 보관하고 빈 리그를 엽니다.</span></div></div>';}
function lnTxt(p){return [p.r1,p.r2].filter(Boolean).join('·');}
let AVED='',CHED='';
/* 리그 참가자 주·부 라인: 표에서 바로 고침(이번 리그에만 적용, 기사단원 정보는 그대로) */
function lnCell(p){const pf=prefOf(p.n).all,r1=p.r1||pf[0]||'',r2=String(p.r2!=null&&(p.r1||p.r2)?p.r2:pf.slice(1).join('|')).split('|')[0]||'',
    o=(v,none)=>(none?'<option value="">'+none+'</option>':'')+LANES.map(x=>'<option'+(x===v?' selected':'')+'>'+x+'</option>').join('');
  return '<span style="display:flex;gap:4px;white-space:nowrap"><select data-lglr1="'+E(p.n)+'" title="주 라인" style="width:auto;padding:3px 4px;font-size:12.5px">'+(r1?'':'<option value="">주 라인</option>')+o(r1)+'</select>'+
    '<select data-lglr2="'+E(p.n)+'" title="부 라인" style="width:auto;padding:3px 4px;font-size:12.5px"'+(r1==='전라인'?' disabled':'')+'>'+o(r2,'부 없음')+'</select></span>';}
const CWS=['일반','장인/2챔','준원챔(-10)','준원챔(-15)','완전 원챔'];
function chCell(p){const mc=mainChamps(p.n).map(x=>x[0]),w=widthOf(p.n);
  if(CHED!==p.n)return '<span style="font-size:12.5px">'+(w?'<b>'+E(w)+'</b>'+(p.cw?'':' <small style="color:var(--muted)">(풀)</small>')+'<br>':'')+(mc.length?E(mc.join(', ')):'<span style="color:var(--muted)">미입력</span>')+'</span> <button type="button" class="sm" data-lgched="'+E(p.n)+'">수정</button>';
  return '<div style="min-width:240px;display:flex;flex-direction:column;gap:4px"><input data-lgchin value="'+E((p.ch||[]).join(', '))+'" placeholder="챔피언, 쉼표로 (예: 아리, 오리아나)" style="width:100%">'+
    '<select data-lgcwin style="width:auto"><option value="">챔프폭: 풀 값 따름'+(poolOf(p.n)?' ('+E((()=>{try{return cw(poolOf(p.n));}catch(_){return '';}})())+')':'')+'</option>'+CWS.map(x=>'<option'+(p.cw===x?' selected':'')+'>'+E(x)+'</option>').join('')+'</select>'+
    '<span style="font-size:11.5px;color:var(--muted)">풀 주요 챔프: '+E((poolOf(p.n)||{}).m||'-')+'</span><span><button type="button" class="sm go" data-lgchok="'+E(p.n)+'">저장</button> <button type="button" class="sm" data-lgched="">취소</button></span></div>';}
function avCell(p){const A=LG.AV;if(AVED!==p.n)return '<span style="font-size:12.5px'+(p.dy||p.hr?'':';color:var(--muted)')+'">'+E(p.dy||p.hr?A.txt(p.dy,p.hr):'미입력')+'</span> <button type="button" class="sm" data-lgaved="'+E(p.n)+'">수정</button>';
  const dy=A.clean(p.dy,A.D),hr=A.clean(p.hr,A.H),cb=(k,v,l,on)=>'<label style="font-size:12px;white-space:nowrap;margin-right:4px"><input type="checkbox" data-lgav="'+k+'" value="'+v+'"'+(on?' checked':'')+' style="width:auto"> '+l+'</label>';
  return '<div style="min-width:260px">'+A.D.map(([v,l])=>cb('d',v,l,dy.includes(v))).join('')+'<br>'+A.H.map(([v,l])=>cb('h',v,l,hr.includes(v))).join('')+'<br><button type="button" class="sm go" data-lgavok="'+E(p.n)+'">저장</button> <button type="button" class="sm" data-lgaved="">취소</button></div>';}
/* 가능 시간 표: 요일×시간마다 가능한 참가자 수 */
function avGrid(){const A=LG.AV,ps=L.ps;if(!ps.length)return '';const n0=ps.filter(p=>!(A.clean(p.dy,A.D).length||A.clean(p.hr,A.H).length)).length;
  const cnt=(d,h)=>ps.filter(p=>{const dy=A.clean(p.dy,A.D),hr=A.clean(p.hr,A.H);return (!dy.length||dy.includes(d))&&(!hr.length||hr.includes(h));}).length,mx=ps.length;
  return '<div class="lg-card"><h3>참가자 가능 시간 <small style="font-weight:400;color:var(--muted);font-size:12.5px">칸 숫자 = 그 요일·시각에 가능한 사람 수 / '+mx+'명'+(n0?' (미입력 '+n0+'명은 언제나 가능으로 셈)':'')+'</small></h3><div class="lg-scroll"><table class="lg-t" style="width:auto"><thead><tr><th></th>'+A.H.map(h=>'<th>'+h[1]+'</th>').join('')+'</tr></thead><tbody>'+
    A.D.map(([d,dl])=>'<tr><th>'+dl+'</th>'+A.H.map(([h])=>{const c=cnt(d,h),r=mx?c/mx:0;return '<td class="n" style="text-align:center;background:color-mix(in oklab,var(--accent) '+Math.round(r*55)+'%,transparent);'+(r>=.8?'font-weight:800':'')+'">'+c+'</td>';}).join('')+'</tr>').join('')+'</tbody></table></div></div>';}
/* ---------- 풀에서 자동 선택: 기간 안 내전 참여·판수·점수 기준으로 뽑고(라인 균형 선택), 미리 보고 추가 ---------- */
let AP=null; /* {o:{n,by,days,min,bal}, list:[{n,...}], on:Set} */
const APD={n:0,by:'recent',days:60,min:0,bal:1};
function apPick(o){const g=G(),since=o.days?Date.now()-o.days*864e5:0,have=new Set(L.ps.map(p=>p.n));
  const rc={};g.games.forEach(x=>{if((+x.t||0)<since)return;(x.w||[]).concat(x.l||[]).forEach(n=>{rc[n]=(rc[n]||0)+1;});});
  let c=g.pool.map(p=>String(p.n||'').trim()).filter(n=>n&&!have.has(n)).map(n=>{const s=stat(n);return {n,rc:rc[n]||0,g:s.g,cs:s.cs,r:s.r,t:s.t,ln:(String(poolOf(n).r||'').split(/[|,\/\s]+/).filter(Boolean)[0])||''};})
    .filter(x=>x.g>=o.min&&(!o.days||x.rc>0));
  const key={recent:x=>x.rc*1000+x.g,games:x=>x.g,score:x=>x.cs==null?-1e9:x.cs,rand:()=>Math.random()}[o.by]||(x=>x.rc);
  c.forEach(x=>{x.k=key(x);});c.sort((a,b)=>b.k-a.k||b.g-a.g);
  const N=Math.max(0,o.n|0);if(!o.bal)return c.slice(0,N);
  /* 라인 균형: 주 라인마다 ceil(N/5)명까지 먼저, 지금 참가자 주 라인도 셈. 전라인은 가장 모자란 라인으로 */
  const cnt={};KO5.forEach(x=>{cnt[x]=0;});L.ps.forEach(p=>{const m=p.r1||lanesOf(p.n)[0];if(cnt[m]!=null)cnt[m]++;});
  const q=Math.ceil((L.ps.length+N)/5),out=[],rest=[];
  c.forEach(x=>{if(out.length>=N)return;let m=x.ln;if(m==='전라인'||!KO5.includes(m))m=KO5.slice().sort((a,b)=>cnt[a]-cnt[b])[0];
    if(cnt[m]<q){cnt[m]++;out.push(Object.assign(x,{as:m}));}else rest.push(x);});
  rest.forEach(x=>{if(out.length<N)out.push(x);});return out;}
function apHtml(){const o=Object.assign({},APD,AP&&AP.o||{});if(!o.n)o.n=Math.max(0,L.teams.length*5-L.ps.length);
  const sel=(k,v,opts)=>'<select data-lgap="'+k+'">'+opts.map(([x,nm])=>'<option value="'+x+'"'+(String(x)===String(v)?' selected':'')+'>'+nm+'</option>').join('')+'</select>';
  let h='<h3 style="margin-top:14px">자동 선택</h3><div class="lg-row"><label class="f">인원<input type="number" data-lgap="n" value="'+o.n+'" min="1" max="120" style="width:80px"></label>'+
    '<label class="f">우선순위'+sel('by',o.by,[['recent','최근 내전 많이 한 순'],['games','내전 판수 많은 순'],['score','점수 높은 순'],['rand','무작위']])+'</label>'+
    '<label class="f">최근 기간'+sel('days',o.days,[[30,'30일 안에 내전 한 사람'],[60,'60일 안'],[90,'90일 안'],[0,'기간 상관없음']])+'</label>'+
    '<label class="f">최소 내전 판수<input type="number" data-lgap="min" value="'+o.min+'" min="0" style="width:80px"></label>'+
    '<label class="f" style="flex-direction:row;align-items:center;gap:6px"><input type="checkbox" data-lgap="bal"'+(o.bal?' checked':'')+' style="width:auto"> 주 라인 균형 맞추기</label>'+
    '<button type="button" class="go" data-lgact="apgo">후보 뽑기</button></div><p style="font-size:12.5px;color:var(--muted);margin:6px 0 0">기본 인원은 팀 수×5 − 지금 참가자 수입니다. 뽑은 뒤 체크를 빼고 추가할 수 있어요.</p>';
  if(AP&&AP.list){const L2=AP.list;
    h+=L2.length?'<div class="lg-scroll" style="margin-top:8px"><table class="lg-t"><thead><tr><th><input type="checkbox" data-lgapall'+(L2.every(x=>AP.on.has(x.n))?' checked':'')+' style="width:auto"></th><th>이름</th><th>라인</th><th>티어</th><th>최근 내전</th><th>전체 내전</th><th>점수</th></tr></thead><tbody>'+
      L2.map(x=>'<tr><td><input type="checkbox" data-lgapc="'+E(x.n)+'"'+(AP.on.has(x.n)?' checked':'')+' style="width:auto"></td><td><b>'+E(x.n)+'</b>'+(x.as&&x.as!==x.ln?' <span class="lg-tag" title="라인 균형으로 이 라인 몫">'+E(x.as)+'</span>':'')+'</td><td>'+E((x.r||'').replace(/\|/g,'·'))+'</td><td>'+E(x.t||'')+'</td><td class="n">'+x.rc+'판</td><td class="n">'+x.g+'판</td><td class="n">'+(x.cs!=null?x.cs:'-')+'</td></tr>').join('')+'</tbody></table></div>'+
      '<div class="lg-row" style="margin-top:8px"><button type="button" class="go" data-lgact="apadd">선택한 '+L2.filter(x=>AP.on.has(x.n)).length+'명 추가</button><button type="button" data-lgact="apx">닫기</button><span style="font-size:12.5px;color:var(--muted)">주 라인: '+KO5.map(l=>l+' '+L2.filter(x=>AP.on.has(x.n)&&(x.as||x.ln)===l).length).join(' · ')+'</span></div>'
      :'<p style="font-size:13px;color:var(--bad);margin:8px 0 0">조건에 맞는 사람이 없어요. 기간을 늘리거나 최소 판수를 낮춰 보세요.</p>';}
  return h;}
function vPs(){const A=assigned(),names=new Set(L.ps.map(p=>p.n));const pl=G().pool.map(p=>String(p.n||'').trim()).filter(n=>n&&!names.has(n)).sort((a,b)=>a.localeCompare(b,'ko'));
  const rows=L.ps.slice().sort((a,b)=>(+a.at||0)-(+b.at||0)).map((p,i)=>{const s=stat(p.n),t=L.teams.find(x=>x.id===A.get(p.n));
    return '<tr><td class="n">'+(i+1)+'</td><td><b>'+E(p.n)+'</b>'+(p.src==='sg'?'<span class="lg-tag">신청</span>':p.src==='pool'?'<span class="lg-tag p">풀</span>':'<span class="lg-tag c">직접</span>')+(s.inPool?'':'<span class="lg-tag c" title="참가자 풀에 없는 이름이라 내전 기록을 못 찾아요">풀에 없음</span>')+'</td><td>'+E(p.g||'')+'</td><td>'+lnCell(p)+'</td><td>'+E(s.t||'')+'</td><td class="n">'+s.g+'판 '+(s.g?Math.round(s.w/s.g*100)+'%':'')+'</td><td class="n">'+(s.cs!=null?s.cs:'-')+'</td><td>'+chCell(p)+'</td><td>'+avCell(p)+'</td><td>'+E(p.memo||'')+'</td><td>'+(t?E(t.name):'')+'</td><td><button type="button" class="sm" data-lgdel="'+E(p.n)+'">빼기</button></td></tr>';}).join('');
  return '<div class="lg-card"><h3>참가자 풀에서 추가</h3><div class="lg-row"><input list="lgpl" id="lgpln" placeholder="이름 검색" style="min-width:200px"><datalist id="lgpl">'+pl.map(n=>'<option value="'+E(n)+'">').join('')+'</datalist><button type="button" class="go" data-lgact="addpool">추가</button>'+
    '<span style="font-size:12.5px;color:var(--muted)">쉼표로 여러 명을 한 번에 넣을 수 있어요.</span></div>'+
    apHtml()+'<h3 style="margin-top:14px">직접 추가 (풀에 없는 사람)</h3><div class="lg-row"><input id="lgan" placeholder="이름" maxlength="20" style="width:120px"><input id="lgag" placeholder="라이엇 ID (이름#태그)" maxlength="40" style="width:180px"><input id="lgat" placeholder="티어 (예: 다이아2)" maxlength="20" style="width:130px">'+
    '<select id="lgar1"><option value="">주 라인</option>'+LANES.map(x=>'<option>'+x+'</option>').join('')+'</select><select id="lgar2"><option value="">부 라인</option>'+LANES.map(x=>'<option>'+x+'</option>').join('')+'</select><button type="button" data-lgact="addman">추가</button></div></div>'+
    '<div class="lg-card"><h3>참가자 '+L.ps.length+'명 <small style="font-weight:400;color:var(--muted);font-size:12.5px">공개 리그 사이트 신청('+(L.open?'받는 중':'마감')+')은 접수함을 읽을 때 자동으로 들어옵니다</small></h3><div class="lg-scroll"><table class="lg-t"><thead><tr><th>#</th><th>이름</th><th>라이엇 ID</th><th>라인</th><th>티어</th><th>내전</th><th>점수</th><th>챔프폭</th><th>가능 시간</th><th>메모</th><th>팀</th><th></th></tr></thead><tbody>'+(rows||'<tr><td colspan="12" style="color:var(--muted)">아직 참가자가 없어요.</td></tr>')+'</tbody></table></div></div>';}
function memRow(t,n,canX){const s=stat(n),po=posOf(t),Li=po[n],lc=Li!=null?laneCost(n,Li,false):null;return '<div class="lg-mem"><select data-lgpos="'+E(t.id)+'|'+E(n)+'" title="맡을 라인" style="width:auto;padding:2px 4px;font-size:12px"><option value="">'+(Li==null?'라인?':'후보')+'</option>'+KO5.map((x,i)=>'<option value="'+i+'"'+(Li===i?' selected':'')+'>'+x+'</option>').join('')+'</select><b>'+E(n)+'</b>'+(lc===0?'<span class="lg-tag p">주</span>':lc!=null&&lc<4?'<span class="lg-tag">부</span>':lc!=null?'<span class="lg-tag c">오프</span>':'')+(t.cap===n?'<span class="lg-tag c">팀장</span>':'')+(t.pr&&t.pr[n]!=null?'<span class="lg-tag" title="경매 낙찰가">'+t.pr[n]+'점</span>':'')+'<small>'+E((s.r||'').replace(/\|/g,'·'))+' · '+E(s.t||'-')+' · '+(s.cs!=null?s.cs:'-')+'</small>'+
  (canX?'<button type="button" data-lgx="'+E(t.id)+'|'+E(n)+'" title="팀에서 빼기">×</button>':'')+'</div>';}
function teamAvg(t){const po=posOf(t),ks=Object.keys(po);if(ks.length){const v=ks.map(n=>{const x=stat(n).ls[po[n]];return x!=null?x:val(n);});return R1(v.reduce((a,b)=>a+b,0)/v.length);}const v=t.m.map(val).sort((a,b)=>b-a).slice(0,5);return v.length?R1(v.reduce((a,b)=>a+b,0)/v.length):'-';}
function vTeam(){const A=assigned(),free=L.ps.filter(p=>!A.has(p.n)).map(p=>p.n),mode=L.tm||'auto',dr=L.dr||{caps:[],picks:[]},N=L.teams.length;
  const modes=[['auto','자동 밸런스'],['man','직접 배치'],['draft','팀장 드래프트'],['auc','경매']];
  let h='<div class="lg-card"><div class="lg-row" style="align-items:center">'+modes.map(([k,n])=>'<button type="button" data-lgtm="'+k+'"'+(mode===k?' class="go"':'')+'>'+n+'</button>').join('')+
    '<span style="font-size:12.5px;color:var(--muted)">팀 '+N+'개 · 참가자 '+L.ps.length+'명 · 팀당 약 '+(N?R1(L.ps.length/N):0)+'명 · 남은 사람 '+free.length+'명</span></div>';
  if(mode==='auto')h+='<p style="font-size:13.5px;margin:10px 0">팀마다 탑·정글·미드·원딜·서폿을 한 명씩 꼭 넣습니다. 라인은 주 라인 → 부 라인 → (모자랄 때만) 다른 라인 순서로 정하고, 같은 라인끼리 라인 점수(티어 환산 + 내전 성적)로 팀 합계를 맞춥니다. 남는 사람은 후보로 들어가요. 나눈 뒤 아래에서 라인·팀을 직접 고칠 수 있어요.</p><label style="display:flex;align-items:center;gap:6px;font-size:13.5px;margin:0 0 10px"><input type="checkbox" data-lgstrict'+(L.lnStrict?' checked':'')+' style="width:auto"> 신청한 주·부 라인으로만 배치 (못 채우면 알려 줌)</label><div class="lg-row"><button type="button" class="go" data-lgact="auto">자동 밸런스로 나누기</button><button type="button" data-lgact="seed">평균 점수순으로 시드 정렬</button><button type="button" data-lgact="clear">팀 비우기</button></div>';
  if(mode==='man')h+='<p style="font-size:13.5px;margin:10px 0">남은 사람 옆에서 팀을 고르면 바로 들어갑니다. 팀 카드의 ×로 뺄 수 있어요.</p>'+(free.length?'<div class="lg-scroll"><table class="lg-t"><tbody>'+free.map(n=>{const s=stat(n);return '<tr><td><b>'+E(n)+'</b></td><td>'+E((s.r||'').replace(/\|/g,'·'))+'</td><td>'+E(s.t||'')+'</td><td class="n">'+(s.cs!=null?s.cs:'-')+'</td><td><select data-lgput="'+E(n)+'"><option value="">팀 고르기</option>'+L.teams.map(t=>'<option value="'+E(t.id)+'">'+E(t.name)+' ('+t.m.length+')</option>').join('')+'</select></td></tr>';}).join('')+'</tbody></table></div>':'<p style="font-size:13px;color:var(--muted)">모든 참가자가 팀에 들어갔어요.</p>')+'<div class="lg-row" style="margin-top:8px"><button type="button" data-lgact="seed">평균 점수순으로 시드 정렬</button><button type="button" data-lgact="clear">팀 비우기</button></div>';
  if(mode==='auc'){const a=auO(),on=L.au&&L.au.on;
    if(!on){const capOpt=i=>'<select data-lgcap="'+i+'"><option value="">팀장</option>'+L.ps.map(p=>'<option'+(dr.caps[i]===p.n?' selected':'')+'>'+E(p.n)+'</option>').join('')+'</select>',num=(k,v,w)=>'<input type="number" data-lgau="'+k+'" value="'+v+'" min="0" step="10" style="width:'+(w||90)+'px">';
      h+='<p style="font-size:13.5px;margin:10px 0">팀장마다 같은 예산을 주고, 참가자를 한 명씩 올려 가장 높게 부른 팀이 데려갑니다. 남은 자리마다 최소 입찰가는 남겨 둬야 해서 한 팀이 독식할 수 없어요. 아무도 안 부르면 유찰(맨 뒤로), 마지막에 남은 사람은 최소가로 자동 배정할 수 있어요.</p>'+
        '<div class="lg-row">'+L.teams.map((t,i)=>'<label class="f">'+E(t.name)+capOpt(i)+'<span style="display:flex;align-items:center;gap:4px;margin-top:4px">예산 <input type="number" data-lgaubt="'+E(t.id)+'" value="'+(a.bt&&a.bt[t.id]!=null?a.bt[t.id]:'')+'" placeholder="'+a.bud+'" min="0" step="10" style="width:80px"></span></label>').join('')+'</div>'+
        '<div class="lg-row" style="margin-top:6px;font-size:12.5px;color:var(--muted);align-items:center">팀 예산 칸을 비우면 아래 기본 예산을 써요.<button type="button" class="sm" data-lgact="aubtauto">팀장 점수로 자동 조정</button><button type="button" class="sm" data-lgact="aubtclr">모두 같게</button></div>'+
        '<div class="lg-row" style="margin-top:10px"><label class="f">팀 예산(점)'+num('bud',a.bud)+'</label><label class="f">최소 입찰가'+num('min',a.min,80)+'</label><label class="f">올림 단위'+num('inc',a.inc,80)+'</label><label class="f">팀 인원(팀장 포함)'+num('size',a.size,80).replace('step="10"','step="1"')+'</label>'+
        '<label class="f">올리는 순서<select data-lgau="ord"><option value="score"'+(a.ord==='score'?' selected':'')+'>점수 높은 순</option><option value="rand"'+(a.ord==='rand'?' selected':'')+'>무작위</option><option value="sg"'+(a.ord==='sg'?' selected':'')+'>신청 순</option></select></label></div>'+
        capRuleBox()+'<div class="lg-row" style="margin-top:10px"><button type="button" data-lgact="capsauto">점수 높은 순으로 팀장 채우기</button><button type="button" class="go" data-lgact="austart">'+(L.au&&(L.au.log||[]).length?'경매 다시 시작':'경매 시작')+' (팀을 비우고 시작)</button></div>'+
        (L.teams.some(t=>t.m.length)?'<div style="margin-top:14px"><b style="font-size:13px">라인 배치표 (지금 팀)</b>'+laneTbl('')+'</div>':'');}
    else{const A=L.au,n=A.q[0],s=n?stat(n):null,bt=A.bid&&L.teams.find(t=>t.id===A.bid.t);
      h+='<div class="lg-row" style="margin:8px 0;font-size:13px;align-items:center"><label style="display:flex;align-items:center;gap:6px"><input type="checkbox" data-lgauauto'+(A.auto?' checked':'')+' style="width:auto"> 자동 진행</label>'+
        '<label class="f" style="flex-direction:row;align-items:center;gap:4px">입찰 뒤 <input type="number" data-lgaut="tb" value="'+A.tb+'" min="5" max="120" style="width:64px">초 안에 더 없으면 낙찰</label>'+
        '<label class="f" style="flex-direction:row;align-items:center;gap:4px">첫 입찰 기다림 <input type="number" data-lgaut="ts" value="'+A.ts+'" min="5" max="300" style="width:64px">초 (없으면 유찰)</label>'+
        (A.auto&&A.end?'<b style="color:var(--accent)">남은 시간 <span id="lgaucd">'+Math.max(0,Math.ceil((A.end-Date.now())/1000))+'초</span></b>':'')+'</div>'+
        (G().OWNER?'':'<p style="font-size:12.5px;color:var(--bad);margin:0 0 8px">팀장 입찰 받기와 자동 진행은 주인 화면이 열려 있을 때 돌아가요.</p>')+
        '<details style="margin:0 0 10px"><summary style="font-size:13px;cursor:pointer">팀장 규칙 (공개)</summary>'+capRuleBox()+'</details>'+
        '<details style="margin:0 0 10px"><summary style="font-size:13px;cursor:pointer">팀장 PIN (팀장에게 따로 알려 주세요 · 공개 리그 사이트 [경매] 탭에서 입찰)</summary><div class="lg-row" style="margin-top:6px;font-size:13px">'+L.teams.map(t=>'<span style="border:1px solid var(--line);border-radius:6px;padding:4px 8px">'+E(t.name)+' ('+E(t.cap)+') <b style="font-family:ui-monospace,monospace;letter-spacing:1px">'+E((A.pins||{})[t.id]||'-')+'</b> <button type="button" class="sm" data-lgaupin="'+E(t.id)+'">새로</button></span>').join('')+'</div></details>'+
        ((A.rj||[]).length?'<p style="font-size:12px;color:var(--muted);margin:0 0 8px">최근 거절된 팀장 입찰: '+A.rj.slice(-4).reverse().map(x=>E(((L.teams.find(t=>t.id===x.t)||{}).name)||'?')+' — '+E(x.why)).join(' · ')+'</p>':'');
      h+=(n?'<div class="lg-auc"><div class="lg-auc-p"><span class="lg-auc-k">경매 중 · 남은 '+A.q.length+'명</span><b>'+E(n)+'</b><small>'+E((s.r||'').replace(/\|/g,'·'))+' · '+E(s.t||'-')+' · 점수 '+(s.cs!=null?s.cs:'-')+' · 내전 '+s.g+'판'+(s.g?' '+Math.round(s.w/s.g*100)+'%':'')+((mainChamps(n)||[]).length?' · '+E(mainChamps(n).map(x=>x[0]).slice(0,3).join(', ')):'')+'</small></div>'+
          '<div class="lg-auc-b"><span class="lg-auc-k">현재 최고가</span><b>'+(A.bid?A.bid.p+'점':'-')+'</b><small>'+(bt?E(bt.name)+' (팀장 '+E(bt.cap)+')'+(A.bid.src==='cap'?' · 팀장 입찰':''):'아직 입찰 없음 · 최소 '+A.min+'점')+'</small></div></div>'+
          '<div class="lg-aug"><div><b style="font-size:13px">입찰</b><div class="lg-scroll"><table class="lg-t"><thead><tr><th>팀</th><th>남은 예산</th><th>남은 자리</th><th>최대 입찰</th><th>입찰</th></tr></thead><tbody>'+L.teams.map(t=>{const mx=auMax(t),nx=A.bid?A.bid.p+A.inc:A.min;
            return '<tr'+(A.bid&&A.bid.t===t.id?' style="background:var(--ok-bg)"':'')+'><td><b>'+E(t.name)+'</b> <small style="color:var(--muted)">'+E(t.cap)+'</small></td><td class="n">'+auLeft(t)+' <small style="color:var(--muted)">/ '+budOf(t)+'</small></td><td class="n">'+auNeed(t)+'</td><td class="n">'+mx+'</td><td style="white-space:nowrap"><button type="button" class="sm go" data-lgaub="'+E(t.id)+'"'+(mx>=nx&&!(A.bid&&A.bid.t===t.id)?'':' disabled')+'>+'+(A.bid?A.inc:A.min)+' → '+nx+'</button> <input type="number" data-lgaui="'+E(t.id)+'" placeholder="금액" step="'+A.inc+'" style="width:80px"'+(mx>=A.min?'':' disabled')+'> <button type="button" class="sm" data-lgaux="'+E(t.id)+'"'+(mx>=A.min?'':' disabled')+'>부르기</button></td></tr>';}).join('')+'</tbody></table></div>'+
          '<div class="lg-row" style="margin-top:10px"><button type="button" class="go" data-lgact="ausell"'+(A.bid?'':' disabled')+'>낙찰</button><button type="button" data-lgact="aupass">유찰 (맨 뒤로)</button><button type="button" data-lgact="aubidx"'+(A.bid?'':' disabled')+'>입찰 취소</button><button type="button" data-lgact="auundo"'+(A.log.length?'':' disabled')+'>한 명 되돌리기</button><button type="button" data-lgact="aufill">남은 사람 최소가로 자동 배정</button><button type="button" data-lgact="auend">경매 끝내기</button></div>'+
          (A.q.length>1?'<p style="font-size:12.5px;color:var(--muted);margin:8px 0 0">다음 순서: '+A.q.slice(1,9).map(E).join(' › ')+(A.q.length>9?' …':'')+'</p>':'')+'</div><div><b style="font-size:13px">라인 배치표 (팀별)</b>'+laneTbl(n)+'</div><div><b style="font-size:13px">신청자 라인표 (주 라인별)</b>'+plHtml(auPl(),id=>((L.teams.find(t=>t.id===id)||{}).name)||'?')+'</div></div>'
        :'<div style="margin:8px 0"><b style="font-size:13px">라인 배치표</b>'+laneTbl('')+'</div><p class="lg-turn">경매가 끝났어요. 남은 예산: '+L.teams.map(t=>E(t.name)+' '+auLeft(t)+'점').join(' · ')+'</p><div class="lg-row"><button type="button" data-lgact="auundo"'+(A.log.length?'':' disabled')+'>한 명 되돌리기</button><button type="button" data-lgact="auend">경매 끝내기</button></div>')+
        (A.log.length?'<details style="margin-top:10px"><summary style="font-size:13px;cursor:pointer">경매 기록 '+A.log.length+'건</summary><ol style="font-size:13px;margin:6px 0 0;padding-left:20px">'+A.log.map(x=>'<li>'+E(x.n)+' — '+(x.t?E((L.teams.find(t=>t.id===x.t)||{}).name||'?')+' '+x.p+'점'+(x.auto?' (자동)':''):'유찰')+'</li>').join('')+'</ol></details>':'');}}
  if(mode==='draft'){if(!dr.on){const capOpt=i=>'<select data-lgcap="'+i+'"><option value="">팀장</option>'+L.ps.map(p=>'<option'+(dr.caps[i]===p.n?' selected':'')+'>'+E(p.n)+'</option>').join('')+'</select>';
      h+='<p style="font-size:13.5px;margin:10px 0">팀마다 팀장을 고르고 시작하면, 1팀→'+N+'팀, '+N+'팀→1팀 순서(스네이크)로 한 명씩 뽑습니다. 팀 순서(시드)가 첫 픽 순서예요.</p><div class="lg-row">'+L.teams.map((t,i)=>'<label class="f">'+E(t.name)+capOpt(i)+'</label>').join('')+'</div><div class="lg-row" style="margin-top:10px"><button type="button" data-lgact="capsauto">점수 높은 순으로 팀장 채우기</button><button type="button" class="go" data-lgact="drstart">드래프트 시작 (팀을 비우고 시작)</button></div>';}
    else{const t=L.teams[drTurn()],k=dr.picks.length,q=DRQ.trim().toLowerCase();
      h+=(free.length?'<p class="lg-turn">'+(k+1)+'픽 · '+(Math.floor(k/N)+1)+'라운드 — <span style="color:var(--accent)">'+E(t.name)+' (팀장 '+E(t.cap)+')</span> 차례</p>':'<p class="lg-turn">드래프트가 끝났어요.</p>')+
        '<div class="lg-row" style="margin-bottom:8px"><input id="lgdrq" placeholder="이름·라인 검색" value="'+E(DRQ)+'" style="width:160px"><button type="button" data-lgact="drundo"'+(k?'':' disabled')+'>한 픽 되돌리기</button><button type="button" data-lgact="drend">드래프트 끝내기</button></div>'+
        '<div class="lg-av">'+free.map(n=>({n,s:stat(n)})).filter(x=>!q||x.n.toLowerCase().includes(q)||String(x.s.r).includes(q)).sort((a,b)=>(b.s.cs||0)-(a.s.cs||0)).map(x=>'<button type="button" data-lgpick="'+E(x.n)+'"><b>'+E(x.n)+'</b><small>'+E((x.s.r||'').replace(/\|/g,'·'))+' '+E(x.s.t||'')+' '+(x.s.cs!=null?x.s.cs:'')+'</small></button>').join('')+'</div>';}}
  h+='</div><div class="lg-teams">'+L.teams.map((t,i)=>'<div class="lg-team'+(mode==='draft'&&dr.on&&drTurn()===i&&free.length?' turn':'')+'"><div class="lg-th"><span class="sd">'+(i+1)+'시드</span><input data-lgtn="'+E(t.id)+'" value="'+E(t.name)+'" maxlength="20" aria-label="팀 이름"><button type="button" class="sm" data-lgup="'+i+'" title="시드 올리기"'+(i?'':' disabled')+'>▲</button><button type="button" class="sm" data-lgdn="'+i+'" title="시드 내리기"'+(i<N-1?'':' disabled')+'>▼</button></div>'+
    '<label class="f" style="flex-direction:row;align-items:center;gap:6px;margin-bottom:6px">팀장 <select data-lgtc="'+E(t.id)+'"><option value="">(없음)</option>'+t.m.map(n=>'<option'+(t.cap===n?' selected':'')+'>'+E(n)+'</option>').join('')+'</select></label>'+
    t.m.map(n=>memRow(t,n,!(mode==='draft'&&dr.on)&&!(L.au&&L.au.on))).join('')+'<div class="lg-avg">'+t.m.length+'명 · 평균 '+teamAvg(t)+(t.pr&&Object.keys(t.pr).length?' · 쓴 예산 '+auSpent(t)+' / 남은 '+auLeft(t):'')+((()=>{const have=new Set(Object.values(posOf(t))),miss=KO5.filter((_,i)=>!have.has(i));return t.m.length&&miss.length?' · <span style="color:var(--bad)">빈 라인: '+miss.join('·')+'</span>':'';})())+'</div></div>').join('')+'</div>';
  return h;}
function matchName(R,m,side){const id=side==='a'?m.A:m.B;return id?(id==='BYE'?'부전승':R.nm(id)):(side==='a'?m.pa:m.pb)||'미정';}
function vSch(){const R=LG.resolve(L),ms=R.M.filter(m=>!m.bye&&!(m.A==='BYE'||m.B==='BYE'));
  const today=toIn(Date.now()).slice(0,10);
  return '<div class="lg-card"><h3>한 번에 배정</h3><div class="lg-row"><label class="f">시작 날짜<input type="date" id="lgsd" value="'+today+'"></label><label class="f">첫 경기 시각<input type="time" id="lgst" value="21:00"></label><label class="f">하루 경기 수<input type="number" id="lgsn" value="2" min="1" max="12" style="width:70px"></label><label class="f">경기 간격(분)<input type="number" id="lgsi" value="60" min="10" step="10" style="width:80px"></label><label class="f">다음 경기일까지(일)<input type="number" id="lgsg" value="1" min="1" max="14" style="width:80px"></label><label class="f" style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" id="lgso"> 이미 정한 일정도 덮어쓰기</label><button type="button" class="go" data-lgact="bulk">배정</button><button type="button" data-lgact="schclr">일정 모두 지우기</button></div>'+
    '<p style="font-size:12.5px;color:var(--muted);margin:8px 0 0">시각은 모두 한국 시간입니다. 대진이 아직 안 정해진 경기(플레이오프 등)도 미리 날짜를 잡을 수 있어요.</p></div>'+
    avGrid()+'<div class="lg-card"><h3>경기 '+ms.length+'개</h3><div class="lg-scroll"><table class="lg-t"><thead><tr><th>단계</th><th>경기</th><th>방식</th><th>일시</th><th>가능 인원</th><th></th></tr></thead><tbody>'+
    ms.map(m=>'<tr><td>'+E(m.rl)+'</td><td><b>'+E(matchName(R,m,'a'))+'</b> vs <b>'+E(matchName(R,m,'b'))+'</b>'+(m.done?' <span class="lg-tag p">'+m.wa+':'+m.wb+'</span>':'')+'</td><td>'+bo(m.bo)+'</td><td><input type="datetime-local" data-lgsch="'+E(m.id)+'" value="'+toIn(m.at)+'"></td><td>'+avMatch(m)+'</td><td>'+(m.at?'<button type="button" class="sm" data-lgschx="'+E(m.id)+'">지우기</button>':'')+'</td></tr>').join('')+'</tbody></table></div></div>';}
function avMatch(m){if(!m.at||!m.A||!m.B||m.A==='BYE'||m.B==='BYE')return '';const A=LG.AV,mem=[m.A,m.B].flatMap(id=>((L.teams.find(t=>t.id===id)||{}).m||[]));if(!mem.length)return '';
  const no=mem.filter(n=>{const p=L.ps.find(x=>x.n===n);return p&&!A.ok(p,m.at);});
  return '<span style="font-size:12.5px;'+(no.length?'color:var(--bad)':'color:var(--ok)')+'" title="'+E(no.length?'안 되는 사람: '+no.join(', '):'모두 가능')+'">'+(mem.length-no.length)+'/'+mem.length+'명'+(no.length?' (안 됨: '+E(no.slice(0,3).join(', '))+(no.length>3?' 외':'')+')':'')+'</span>';}
function vRes(){const R=LG.resolve(L),ms=R.M.filter(m=>!m.bye);
  const h=ms.map(m=>{let s='';
    const ready=m.A&&m.B&&m.A!=='BYE'&&m.B!=='BYE',r=L.res[m.id],sets=ready?(r&&r.a===m.A&&r.b===m.B?r.s:[]):[];
    let box='';if(ready){let wa=0,wb=0;const nd=LG.need(m.bo);
      for(let i=0;i<m.bo;i++){const x=sets[i],dis=(wa>=nd||wb>=nd)&&!x;const w=x&&x.w;if(w==='a')wa++;if(w==='b')wb++;
        const ch=x&&x.pc?Object.entries(x.pc).map(([n,c])=>n+':'+c).join(', '):'';
        box+='<span class="lg-set">'+(m.bo>1?(i+1)+'세트 ':'')+'<select data-lgset="'+E(m.id)+'|'+i+'"'+(dis||(i>0&&!(sets[i-1]&&sets[i-1].w))?' disabled':'')+'><option value="">-</option><option value="a"'+(w==='a'?' selected':'')+'>'+E(R.nm(m.A))+' 승</option><option value="b"'+(w==='b'?' selected':'')+'>'+E(R.nm(m.B))+' 승</option></select>'+
          (dis||(i>0&&!(sets[i-1]&&sets[i-1].w))?'':'<label title="리플레이(.rofl)로 승패·챔피언 넣기">리플레이<input type="file" accept=".rofl" hidden data-lgrofl="'+E(m.id)+'|'+i+'"></label>')+(ch?'<span class="ch" title="'+E(ch)+'">'+E(ch)+'</span>':'')+'</span>';}
      box='<div class="lg-sets">'+box+(sets.length?'<button type="button" class="sm" data-lgrx="'+E(m.id)+'">결과 지우기</button>':'')+'</div>';}
    s='<div class="lg-m"><div class="lg-mh"><span class="rl">'+E(m.rl)+(m.at?' · '+fmtD(m.at):'')+'</span><span class="vs">'+E(matchName(R,m,'a'))+' <span class="sc">'+(m.done||m.wa||m.wb?m.wa+' : '+m.wb:'vs')+'</span> '+E(matchName(R,m,'b'))+'</span><span style="font-size:12px;color:var(--muted)">'+bo(m.bo)+'</span>'+(m.done?'<span class="lg-tag p">'+E(R.nm(m.win))+' 승</span>':'')+(m.stale?'<span class="lg-stale">앞 경기 결과가 바뀌어 예전 결과는 무시됨</span>':'')+(ready?'':'<span style="font-size:12.5px;color:var(--muted)">대진이 정해지면 입력할 수 있어요</span>')+'</div>'+box+'</div>';
    return s;}).join('');
  const champ=R.champ?'<div class="lg-card"><b>🏆 우승: '+E(R.nm(R.champ))+'</b></div>':'';
  return champ+'<div class="lg-card"><h3>순위</h3>'+standHtml(R)+'</div><div class="lg-card"><h3>경기 결과 입력</h3><p style="font-size:12.5px;color:var(--muted);margin:0 0 10px">세트마다 이긴 팀을 고르거나, 리플레이 파일을 올리면 선수를 팀과 맞춰 승패와 챔피언을 넣습니다(내전 기록에는 남지 않아요).</p>'+(h||'<p style="color:var(--muted)">팀을 먼저 구성해 주세요.</p>')+'</div>';}
function standHtml(R){const blk=(title,rows)=>'<div class="lg-scroll"><b style="font-size:13px">'+E(title)+'</b><table class="lg-t"><thead><tr><th>순위</th><th>팀</th><th>경기</th><th>승</th><th>패</th><th>세트</th><th>승점</th><th></th></tr></thead><tbody>'+rows.map(r=>'<tr><td class="n">'+r.rk+'</td><td><b>'+E(R.nm(r.id))+'</b></td><td class="n">'+r.p+'</td><td class="n">'+r.w+'</td><td class="n">'+r.l+'</td><td class="n">'+r.sw+'-'+r.sl+'</td><td class="n">'+r.pts+'</td><td style="font-size:12px;color:var(--muted)">'+(r.why?E(r.why):'')+'</td></tr>').join('')+'</tbody></table></div>';
  const out=[];if(R.st.rr)out.push(blk('정규리그'+(R.st.rr.ok?' (끝)':''),R.st.rr.rows));
  if(R.X.groups)R.X.groups.forEach((_,g)=>{const s=R.st['g'+g];if(s)out.push(blk(String.fromCharCode(65+g)+'조'+(s.ok?' (끝)':''),s.rows));});
  if(R.st.sw)out.push(blk('스위스'+(R.st.sw.ok?' (끝)':''),R.st.sw.rows));
  return out.join('')||'<p style="font-size:13px;color:var(--muted);margin:0">토너먼트 방식이라 순위표 대신 대진표로 봅니다.</p>';}
function styBar(y){const c={t:'var(--blue)',f:'var(--red)',s:'var(--ok)'};return '<span style="display:inline-flex;width:160px;height:8px;vertical-align:middle;border-radius:4px;overflow:hidden">'+['t','f','s'].map(k=>'<i style="width:'+y[k]+'%;background:'+c[k]+'"></i>').join('')+'</span> <b>'+(y.m?STN[y.m]+' 중심':'혼합')+'</b> <small style="color:var(--muted)">한타 '+y.t+' · 교전 '+y.f+' · 사이드 '+y.s+'</small>';}
function vAn(){const A=analyze(),TM=L.teams.filter(t=>t.m.length);if(!TM.length)return '<div class="lg-card">팀을 먼저 구성해 주세요.</div>';
  return '<p style="font-size:13px;color:var(--muted)">내전 기록(점수·라인 점수·챔피언·같은 팀 승률·최근 10판)으로 규칙에 따라 자동으로 만든 분석입니다. 운영진 코멘트는 한 줄에 하나씩 적으면 공개 사이트에 함께 보여요.</p><div class="lg-an">'+
    TM.map(t=>{const a=A[t.id];return '<div class="lg-card"><h3>'+E(t.name)+' <small style="font-weight:400;color:var(--muted)">평균 '+a.avg+' · 전력 '+a.rk+'위'+(a.fr!=null?' · 최근 승률 '+a.fr+'%':'')+'</small></h3>'+
      '<div style="font-size:12.5px;color:var(--muted)">예상 라인업: '+a.lu.map((x,i)=>KO5[i]+' '+E(x[0]||'-')+(x[1]!=null?'('+x[1]+')':'')).join(' · ')+'</div>'+
      (a.sty?'<div style="font-size:12.5px;margin-top:4px">운영 성향: '+styBar(a.sty)+'</div>':'')+'<h4>장점</h4><ul class="pro">'+(a.pro.map(s=>'<li>'+E(s)+'</li>').join('')||'<li>뚜렷한 강점 없음</li>')+'</ul><h4>단점</h4><ul class="con">'+(a.con.map(s=>'<li>'+E(s)+'</li>').join('')||'<li>뚜렷한 약점 없음</li>')+'</ul>'+
      '<details><summary style="font-size:13px;cursor:pointer">상대 팀별 대처</summary>'+TM.filter(o=>o.id!==t.id).map(o=>'<h4>vs '+E(o.name)+'</h4><ul>'+(a.vs[o.id]||[]).map(s=>'<li>'+E(s)+'</li>').join('')+'</ul>').join('')+'</details>'+
      '<h4>운영진 코멘트</h4><textarea data-lgcm="'+E(t.id)+'" style="min-height:64px" placeholder="한 줄에 하나씩">'+E(L.cm[t.id]||'')+'</textarea></div>';}).join('')+'</div>';}

function vSp(){const q=L.sp.filter(d=>d.st==='q').sort((a,b)=>(a.at||0)-(b.at||0)),ok=L.sp.filter(d=>d.st==='ok').sort((a,b)=>(a.ok||0)-(b.ok||0));
  const row=(d,btn)=>'<tr><td><b>'+E(d.n)+'</b></td><td>'+E(d.c||'-')+'</td><td style="white-space:pre-wrap">'+E(d.b)+'</td><td class="n" style="font-size:12px;color:var(--muted)">'+(d.at?fmtD(d.at):'')+'</td><td style="white-space:nowrap">'+btn(d)+'</td></tr>';
  const tb=(rows,empty)=>'<div class="lg-scroll"><table class="lg-t"><thead><tr><th>후원자</th><th>조건</th><th>내용</th><th>신청</th><th></th></tr></thead><tbody>'+(rows||'<tr><td colspan="5" style="color:var(--muted)">'+empty+'</td></tr>')+'</tbody></table></div>';
  return '<div class="lg-card"><h3>후원 신청 '+q.length+'건</h3><p style="font-size:12.5px;color:var(--muted);margin:0 0 8px">공개 리그 사이트 "후원" 탭에서 보낸 신청입니다(접수함을 읽을 때 자동으로 들어옴). 승인하면 후원 목록에 올라가요. 신청 목록도 공개 사이트에 "승인 대기"로 보입니다.</p>'+
    tb(q.map(d=>row(d,d=>'<button type="button" class="sm go" data-lgspok="'+E(d.id)+'">승인</button> <button type="button" class="sm" data-lgspx="'+E(d.id)+'">거절</button>')).join(''),'새 후원 신청이 없어요.')+'</div>'+
    '<div class="lg-card"><h3>후원 목록 '+ok.length+'건</h3>'+tb(ok.map(d=>row(d,d=>'<button type="button" class="sm" data-lgspq="'+E(d.id)+'">승인 취소</button> <button type="button" class="sm" data-lgspx="'+E(d.id)+'">삭제</button>')).join(''),'아직 후원이 없어요.')+
    '<h3 style="margin-top:14px">직접 추가</h3><div class="lg-row"><input id="lgspn" placeholder="후원자 이름" maxlength="20" style="width:130px"><input id="lgspc" placeholder="후원 조건 (예: 우승팀, MVP)" maxlength="100" style="width:220px"><input id="lgspb" placeholder="후원 내용 (예: 치킨 기프티콘 5개)" maxlength="300" style="min-width:240px;flex:1"><button type="button" data-lgact="spadd">후원 목록에 추가</button></div></div>';}

/* ---------- 입력 처리 ---------- */
function bind(){const root=$('lgroot');
  root.addEventListener('focusout',()=>setTimeout(()=>{if(root._pend&&!root.contains(document.activeElement))draw();},50));
  root.addEventListener('input',e=>{const t=e.target;if(t.id==='lgdrq'){DRQ=t.value;const q=DRQ.trim().toLowerCase();root.querySelectorAll('[data-lgpick]').forEach(b=>{b.hidden=!!q&&!b.textContent.toLowerCase().includes(q);});}});
  root.addEventListener('change',async e=>{const t=e.target,d=t.dataset;
    if(d.lgk){const v=t.value;if(d.lgk==='nT'){change(()=>setTeamCount(+v));}else change(()=>{L[d.lgk]=v.slice(0,d.lgk==='rules'?5000:d.lgk==='caprule'?3000:40);},false);return;}
    if(d.lgo){const v=t.value;change(()=>{if(d.lgo==='fmt'){L.o.fmt=v;if(v==='rr3')L.o.bo=3;if(v==='rr1')L.o.bo=1;}else if(d.lgo==='open')L.open=v==='1';else if(d.lgo==='gf2')L.o.gf2=v==='1';else L.o[d.lgo]=+v;});return;}
    if(d.lgp!==undefined){change(()=>{L.o.pts=Object.assign({},LG.DEF.pts,L.o.pts||{});L.o.pts[d.lgp]=+t.value||0;});return;}
    if(d.lgtb!==undefined){change(()=>{const a=(L.o.tb||LG.DEF.tb).slice();a[+d.lgtb]=t.value;L.o.tb=a.filter((x,i)=>x&&a.indexOf(x)===i);});return;}
    if(d.lgtn){change(()=>{const tm=L.teams.find(x=>x.id===d.lgtn);if(tm)tm.name=t.value.trim().slice(0,20)||tm.name;});return;}
    if(d.lgstrict!==undefined){change(()=>{L.lnStrict=t.checked;},false);return;}
    if(d.lgpos){const [tid,n]=d.lgpos.split('|'),v=t.value;change(()=>{const tm=L.teams.find(x=>x.id===tid);if(!tm)return;const po=tm.pos=posOf(tm),old=po[n];
      tm.posm=tm.posm||{};if(v===''){delete po[n];tm.posm[n]='b';return;}const Li=+v,o=Object.keys(po).find(k=>k!==n&&po[k]===Li);if(o){if(old!=null)po[o]=old;else delete po[o];tm.posm[o]=1;}po[n]=Li;tm.posm[n]=1;
      tm.m.sort((a,b)=>(po[a]??9)-(po[b]??9));});return;}
    if(d.lgtc){change(()=>{const tm=L.teams.find(x=>x.id===d.lgtc);if(tm)tm.cap=t.value;});return;}
    if(d.lgput){const id=t.value;if(!id)return;change(()=>{const tm=L.teams.find(x=>x.id===id);if(tm&&!assigned().has(d.lgput))tm.m.push(d.lgput);});return;}
    if(d.lgauauto!==undefined&&L.au){change(()=>{L.au.auto=t.checked?1:0;L.au.np=0;L.au.end=L.au.auto&&L.au.on&&L.au.q.length?Date.now()+(L.au.bid?L.au.tb:L.au.ts)*1000:0;});return;}
    if(d.lgaut&&L.au){change(()=>{L.au[d.lgaut]=Math.max(5,Math.min(300,Math.floor(+t.value||0)));});return;}
    if(d.lgaubt){change(()=>{L.au=Object.assign(auO(),L.au||{});L.au.bt=Object.assign({},L.au.bt||{});const v=String(t.value).trim();if(v==='')delete L.au.bt[d.lgaubt];else L.au.bt[d.lgaubt]=Math.max(0,Math.floor(+v||0));},false);return;}
    if(d.lgau){change(()=>{L.au=Object.assign(auO(),L.au&&L.au.on?L.au:{});const k=d.lgau;L.au[k]=k==='ord'?t.value:Math.max(0,Math.floor(+t.value||0));if(k==='size')L.au.size=Math.max(2,Math.min(10,L.au.size));},false);return;}
    if(d.lgapc&&AP){if(t.checked)AP.on.add(d.lgapc);else AP.on.delete(d.lgapc);draw(true);return;}
    if(d.lgapall!==undefined&&AP){AP.on=new Set(t.checked?AP.list.map(x=>x.n):[]);draw(true);return;}
    if(d.lglr1||d.lglr2){const n=d.lglr1||d.lglr2,v=t.value;change(()=>{const p=L.ps.find(x=>x.n===n);if(!p)return;
      if(!p.r1&&!p.r2){const pf=prefOf(n).all;p.r1=pf[0]||'';p.r2=pf.slice(1).join('|');}
      if(d.lglr1){p.r1=v;const r2=String(p.r2||'').split('|').filter(x=>x&&x!==v);p.r2=v==='전라인'?'':r2.join('|');}else{p.r2=v&&v!==p.r1?v:'';}});
      say(n+' 님 라인을 '+(()=>{const p=L.ps.find(x=>x.n===n)||{};return (p.r1||'-')+(p.r2?' / 부 '+p.r2.replace(/\|/g,'·'):'');})()+'(으)로 바꿨어요.');return;}
    if(d.lgcap!==undefined){change(()=>{L.dr.caps[+d.lgcap]=t.value;},false);return;}
    if(d.lgsch){change(()=>{const ms=fromIn(t.value);if(ms)L.sch[d.lgsch]=ms;else delete L.sch[d.lgsch];},false);return;}
    if(d.lgcm){change(()=>{const v=t.value.slice(0,1000);if(v.trim())L.cm[d.lgcm]=v;else delete L.cm[d.lgcm];},false);return;}
    if(d.lgset){const [id,i]=d.lgset.split('|'),R=LG.resolve(L),m=R.byId[id];if(!m||!m.A||!m.B)return;
      change(()=>{let r=L.res[id];if(!r||r.a!==m.A||r.b!==m.B)r=L.res[id]={a:m.A,b:m.B,s:[]};const k=+i;
        if(!t.value){r.s=r.s.slice(0,k);}else{r.s[k]=Object.assign({},r.s[k]&&r.s[k].w===t.value?r.s[k]:{},{w:t.value});for(let q=0;q<k;q++)if(!r.s[q])r.s[q]=null;}
        if(!r.s.length)delete L.res[id];});return;}
    if(d.lgrofl){const f=t.files&&t.files[0];t.value='';if(!f)return;const [id,i]=d.lgrofl.split('|'),R=LG.resolve(L),m=R.byId[id];if(!m)return;
      try{const X=await readRofl(f),A=new Set((L.teams.find(x=>x.id===m.A)||{m:[]}).m),B=new Set((L.teams.find(x=>x.id===m.B)||{m:[]}).m);
        const wn=X.ps.filter(p=>p.win).map(p=>p.who).filter(Boolean),ca=wn.filter(n=>A.has(n)).length,cb=wn.filter(n=>B.has(n)).length;
        if(Math.max(ca,cb)<3||ca===cb){say('리플레이 속 이긴 쪽 선수를 두 팀 멤버와 맞추지 못했어요(맞은 사람 '+R.nm(m.A)+' '+ca+'명, '+R.nm(m.B)+' '+cb+'명). 직접 골라 주세요.',1);return;}
        const pc={},kda={};X.ps.forEach(p=>{if(p.who&&(A.has(p.who)||B.has(p.who))){pc[p.who]=p.ch;if(p.k!=null)kda[p.who]=p.k+'/'+p.d+'/'+p.a;}});
        change(()=>{let r=L.res[id];if(!r||r.a!==m.A||r.b!==m.B)r=L.res[id]={a:m.A,b:m.B,s:[]};r.s[+i]={w:ca>cb?'a':'b',pc,kda,len:Math.round((X.len||0)/1000),f:String(X.file||'').slice(0,60)};for(let q=0;q<+i;q++)if(!r.s[q])r.s[q]=null;});
        say('리플레이로 '+(+i+1)+'세트 결과를 넣었어요: '+R.nm(ca>cb?m.A:m.B)+' 승.');}
      catch(err){say('리플레이를 읽지 못했어요: '+((err&&err.message)||err),1);}return;}});
  root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b||!root.contains(b))return;const d=b.dataset;
    if(d.lgsub){SUB=d.lgsub;try{localStorage.setItem('lg-sub',SUB);}catch(_){}say('');draw();return;}
    if(d.lgtm){change(()=>{L.tm=d.lgtm;});return;}
    if(d.lgdel){const n=d.lgdel;if(!confirm(n+' 님을 리그 참가자에서 뺄까요? (팀에서도 빠집니다)'))return;
      change(()=>{const p=L.ps.find(x=>x.n===n);if(p&&p.src==='sg')L.rm[p.k||nidL(p.g)||nidL(p.n)]=Date.now();L.ps=L.ps.filter(x=>x.n!==n);L.teams.forEach(t=>{t.m=t.m.filter(x=>x!==n);if(t.cap===n)t.cap='';});});return;}
    if(d.lgx){const [tid,n]=d.lgx.split('|');change(()=>{const t=L.teams.find(x=>x.id===tid);if(t){t.m=t.m.filter(x=>x!==n);if(t.cap===n)t.cap='';}});return;}
    if(d.lgaub){change(()=>auBid(d.lgaub));return;}
    if(d.lgaupin){if(!confirm('이 팀의 PIN을 새로 만들까요? 예전 PIN으로는 입찰할 수 없게 돼요.'))return;change(()=>{L.au.pins=Object.assign({},L.au.pins,{[d.lgaupin]:String(1000+Math.floor(Math.random()*9000))});});return;}
    if(d.lgaux){const i=root.querySelector('[data-lgaui="'+d.lgaux+'"]'),v=Math.floor(+(i&&i.value)||0);if(!v){say('금액을 적어 주세요.',1);return;}change(()=>auBid(d.lgaux,v));return;}
    if(d.lgpick){change(()=>drPick(d.lgpick));return;}
    if(d.lgup!==undefined||d.lgdn!==undefined){const i=+(d.lgup!==undefined?d.lgup:d.lgdn),j=d.lgup!==undefined?i-1:i+1;if(j<0||j>=L.teams.length)return;change(()=>{const a=L.teams;[a[i],a[j]]=[a[j],a[i]];});return;}
    if(d.lgschx){change(()=>{delete L.sch[d.lgschx];});return;}
    if(d.lgrx){if(!confirm('이 경기 결과를 지울까요?'))return;change(()=>{delete L.res[d.lgrx];});return;}
    if(d.lgched!==undefined){CHED=d.lgched;draw(true);if(CHED){const i=root.querySelector('[data-lgchin]');if(i)i.focus();}return;}
    if(d.lgchok){const n=d.lgchok,cell=b.closest('td'),r=parseChamps(cell.querySelector('[data-lgchin]').value),w=cell.querySelector('[data-lgcwin]').value;CHED='';
      change(()=>{const p=L.ps.find(x=>x.n===n);if(p){p.ch=r.out.map(x=>x[0]).slice(0,8);p.cw=CWS.includes(w)?w:'';}});
      say(n+' 님 챔프폭을 저장했어요'+(r.bad.length?' (못 알아본 이름: '+r.bad.join(', ')+')':'')+'.',!!r.bad.length);return;}
    if(d.lgaved!==undefined){AVED=d.lgaved;draw(true);return;}
    if(d.lgavok){const n=d.lgavok,row=b.closest('td'),pick=k=>[...row.querySelectorAll('[data-lgav="'+k+'"]:checked')].map(x=>+x.value);const dy=pick('d'),hr=pick('h');AVED='';
      change(()=>{const p=L.ps.find(x=>x.n===n);if(p){p.dy=dy;p.hr=hr;}});return;}
    if(d.lgspok||d.lgspq){const id=d.lgspok||d.lgspq;change(()=>{const x=L.sp.find(y=>y.id===id);if(x){x.st=d.lgspok?'ok':'q';x.ok=d.lgspok?Date.now():0;}});say(d.lgspok?'후원 목록에 올렸어요.':'후원 신청 목록으로 되돌렸어요.');return;}
    if(d.lgspx){const x=L.sp.find(y=>y.id===d.lgspx);if(!x||!confirm(x.n+' 님의 후원을 '+(x.st==='q'?'거절':'삭제')+'할까요?'))return;change(()=>{L.sp=L.sp.filter(y=>y.id!==x.id);L.sprm[x.id]=Date.now();});return;}
    const act=d.lgact;if(!act)return;
    if(act==='spadd'){const n=($('lgspn').value||'').trim().slice(0,20),c=($('lgspc').value||'').trim().slice(0,100),b2=($('lgspb').value||'').trim().slice(0,300);
      if(!n||!b2){say('후원자 이름과 내용을 적어 주세요.',1);return;}change(()=>{L.sp.push({id:'d'+Date.now().toString(36),n,c,b:b2,at:Date.now(),st:'ok',ok:Date.now(),src:'admin'});});say(n+' 님 후원을 추가했어요.');return;}
    if(act==='ptsdef')change(()=>{L.o.pts=Object.assign({},LG.DEF.pts);});
    if(act==='relot'){if(!confirm('동점 마지막 기준인 추첨 순서를 새로 뽑을까요?'))return;change(()=>{L.teams.forEach(t=>{L.lot[t.id]=Math.random();});});}
    if(act==='pub')publish(true);
    if(act==='newlg'){if(!confirm('지금 리그를 보관하고 새 리그를 시작할까요?'))return;const g=G();try{await g.DB.doc('league/arc-'+L.id).set(L);}catch(err){say('보관하지 못했어요 ('+((err&&err.code)||'오류')+').',1);return;}
      L=blank();save(true);SUB='set';draw();say('새 리그를 시작했어요. 예전 리그는 보관했습니다.');}
    if(act==='apgo'){const o=Object.assign({},APD,AP&&AP.o||{});root.querySelectorAll('[data-lgap]').forEach(i=>{const k=i.dataset.lgap;o[k]=i.type==='checkbox'?(i.checked?1:0):k==='by'?i.value:+i.value||0;});
      const list=apPick(o);AP={o,list,on:new Set(list.map(x=>x.n))};draw(true);say(list.length?list.length+'명을 뽑았어요. 확인하고 추가하세요.':'');return;}
    if(act==='apx'){AP=null;draw(true);return;}
    if(act==='apadd'){const ns=AP?AP.list.filter(x=>AP.on.has(x.n)).map(x=>x.n):[];let ok=0;
      change(()=>{ns.forEach(n=>{const p=poolOf(n);if(!p||L.ps.some(x=>x.n===n))return;const rs=String(p.r||'').split(/[|,\/\s]+/).filter(Boolean);L.ps.push({n,g:p.g||'',t:p.t||'',r1:rs[0]||'',r2:rs.slice(1).join('|'),memo:'',src:'pool',at:Date.now()});ok++;});AP=null;});
      say(ok+'명을 리그 참가자로 추가했어요.');return;}
    if(act==='addpool'){const v=($('lgpln')||{}).value||'';const ns=v.split(',').map(s=>s.trim()).filter(Boolean);let ok=0,bad=[];
      change(()=>{ns.forEach(n=>{const p=poolOf(n);if(!p){bad.push(n);return;}const nm=String(p.n).trim();if(L.ps.some(x=>x.n===nm))return;
        const rs=String(p.r||'').split(/[|,\/\s]+/).filter(Boolean);L.ps.push({n:nm,g:p.g||'',t:p.t||'',r1:rs[0]||'',r2:rs.slice(1).join('|'),memo:'',src:'pool',at:Date.now()});ok++;});});
      say((ok?ok+'명 추가했어요.':'')+(bad.length?' 풀에 없는 이름: '+bad.join(', '):''),!ok);}
    if(act==='addman'){const n=($('lgan').value||'').trim().slice(0,20),g=($('lgag').value||'').trim().replace(/\s*#\s*/,'#').slice(0,40),tr=($('lgat').value||'').trim().slice(0,20),r1=$('lgar1').value,r2=$('lgar2').value;
      if(!n){say('이름을 적어 주세요.',1);return;}if(L.ps.some(x=>x.n===n)){say('이미 있는 이름이에요.',1);return;}
      change(()=>{L.ps.push({n,g,t:tr,r1,r2:r2!==r1?r2:'',memo:'',src:'admin',at:Date.now()});});say(n+' 님을 추가했어요.');}
    if(act==='auto'){if(L.teams.some(t=>t.m.length)&&!confirm('지금 팀 구성을 지우고 자동으로 다시 나눌까요?'))return;change(()=>{autoBalance();});}
    if(act==='seed')change(seedByScore);
    if(act==='clear'){if(!confirm('모든 팀을 비울까요?'))return;change(()=>{L.teams.forEach(t=>{t.m=[];t.cap='';});L.dr={caps:[],picks:[],on:0};L.teams.forEach(t=>{delete t.pr;});if(L.au)L.au.on=0;});}
    if(act==='capsauto'){const A=L.ps.map(p=>p.n).sort((a,b)=>val(b)-val(a));change(()=>{L.dr.caps=L.teams.map((_,i)=>A[i]||'');});}
    if(act==='drstart'){if(L.teams.some(t=>t.m.length)&&!confirm('지금 팀 구성을 비우고 드래프트를 시작할까요?'))return;let ok=false;change(()=>{ok=drStart();});if(ok)say('드래프트를 시작했어요.');}
    if(act==='aubtauto'){const caps=L.teams.map((t,i)=>L.dr.caps[i]||t.cap||''),sc=caps.map(c=>c?val(c):null);if(sc.some(x=>x==null)){say('팀장을 먼저 모두 골라 주세요.',1);return;}
      const a=auO(),mu=sc.reduce((x,y)=>x+y,0)/sc.length,r10=x=>Math.round(x/10)*10;
      /* 팀장 점수가 평균보다 1점 높을 때마다 예산 −2% (최대 ±30%) */
      change(()=>{L.au=Object.assign(auO(),L.au||{});L.au.bt={};L.teams.forEach((t,i)=>{const f=Math.max(.7,Math.min(1.3,1-(sc[i]-mu)*.02));L.au.bt[t.id]=r10(a.bud*f);});});
      say('팀장 점수로 예산을 조정했어요: '+L.teams.map(t=>t.name+' '+budOf(t)).join(' · ')+' (평균보다 1점 높을 때마다 −2%, 최대 ±30%). 칸에서 직접 고칠 수 있어요.');return;}
    if(act==='aubtclr'){change(()=>{if(L.au)L.au.bt={};});say('모든 팀 예산을 기본 예산으로 맞췄어요.');return;}
    if(act==='austart'){if(L.teams.some(t=>t.m.length)&&!confirm('지금 팀 구성을 비우고 경매를 시작할까요?'))return;let ok=false;change(()=>{ok=auStart();});if(ok){auListen();say('경매를 시작했어요. 팀장 PIN을 팀장에게 알려 주세요.');}}
    if(act==='ausell')change(auSell);
    if(act==='aupass')change(auPass);
    if(act==='aubidx')change(()=>{if(L.au)L.au.bid=null;});
    if(act==='auundo')change(auUndo);
    if(act==='aufill'){if(!confirm('남은 '+((L.au&&L.au.q.length)||0)+'명을 자리가 빈 팀에 최소가로 넣을까요?'))return;change(auFill);}
    if(act==='auend'){if(!confirm('경매를 끝낼까요? (낙찰 결과와 낙찰가는 그대로 남아요)'))return;change(()=>{if(L.au){L.au.on=0;L.au.bid=null;L.au.end=0;auPosAll(true);}});}
    if(act==='drundo')change(drUndo);
    if(act==='drend')change(()=>{L.dr.on=0;});
    if(act==='bulk'){const R=LG.resolve(L),over=$('lgso').checked,ms=R.M.filter(m=>!m.bye&&!(m.A==='BYE'||m.B==='BYE')&&(over||!L.sch[m.id]));
      const d=$('lgsd').value,tm=$('lgst').value||'21:00',per=Math.max(1,+$('lgsn').value||1),gap=Math.max(10,+$('lgsi').value||60),dd=Math.max(1,+$('lgsg').value||1);
      const t0=fromIn(d+'T'+tm);if(!t0){say('시작 날짜를 골라 주세요.',1);return;}
      /* 경기 순서대로 하루 경기 수만큼 채우고 다음 경기일로 */
      change(()=>{let day=0,k=0;ms.forEach(m=>{if(k>=per){day++;k=0;}L.sch[m.id]=t0+day*dd*864e5+k*gap*6e4;k++;});});say(ms.length+'경기 일정을 배정했어요.');}
    if(act==='schclr'){if(!confirm('일정을 모두 지울까요?'))return;change(()=>{L.sch={};});}});}

/* ---------- 시작: 운영진 화면(로그인·권한 확인 끝)일 때만 ---------- */
function start(){const root=$('lgroot');if(!root)return;const g=G();
  const st=document.createElement('style');st.textContent=CSS;document.head.appendChild(st);
  try{SUB=localStorage.getItem('lg-sub')||'set';}catch(_){}
  root.hidden=false;root.innerHTML='<p class="sub">리그 정보를 불러오는 중…</p>';bind();
  g.DB.doc('league/cur').onSnapshot(s=>{const d=s.exists?s.data():null;const j=JSON.stringify(d||null);if(d&&j===lastSaved)return;if(d&&pending())return; /* 아직 저장 안 한 내 변경이 있으면 그걸 먼저 저장(곧 다시 들어옴) */
    if(!d){L=blank();READY=true;if(g.CAN)save(true);draw();return;}
    L=norm(JSON.parse(j));lastSaved=JSON.stringify(L);READY=true;draw();schedulePub(1500);if(L.au&&L.au.on)auListen();auPub();},err=>{root.innerHTML='<div class="err">리그 정보를 읽지 못했어요 ('+E((err&&err.code)||'오류')+').</div>';});
  if(g.OWNER){g.DB.doc('pub/league').get().then(s=>{const d=s.exists?s.data():null;PUBK=d&&d.key||null;schedulePub(2000);}).catch(()=>{});
    setInterval(()=>{if(READY&&!document.hidden)schedulePub(0);},30000);}}
let n=0;(function wait(){try{if(typeof SNAPMODE!=='undefined'&&SNAPMODE)return;if(typeof DB!=='undefined'&&DB){start();return;}}catch(_){}if(++n<120)setTimeout(wait,500);})();
})();
