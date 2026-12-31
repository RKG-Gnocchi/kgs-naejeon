/* 기사단 리그전 — 공개 리그 사이트
 * pub/league (운영진 화면이 만든 저장본, {j: JSON}) 를 읽어 그린다. 신청은 INBOX 링크(#L1:)로 보내면 shim.js 가 inbox 에 넣는다. */
(function(){
'use strict';
const LG=window.LG;
const INBOX='https://script.google.com/macros/s/INBOX/exec';
const REST='https://firestore.googleapis.com/v1/projects/rkg-lol/databases/(default)/documents/pub/league';
const KO5=['탑','정글','미드','원딜','서폿'],LANES=KO5.concat(['전라인']);
const $=s=>document.querySelector(s);
const E=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const KST=9*36e5,pad=n=>String(n).padStart(2,'0'),WD='일월화수목금토';
const kd=ms=>{const d=new Date(+ms+KST);return {y:d.getUTCFullYear(),m:d.getUTCMonth(),d:d.getUTCDate(),w:d.getUTCDay(),h:d.getUTCHours(),mi:d.getUTCMinutes()};};
const fmtD=ms=>{const k=kd(ms);return (k.m+1)+'/'+k.d+'('+WD[k.w]+')';};
const fmtT=ms=>{const k=kd(ms);return pad(k.h)+':'+pad(k.mi);};
const b64e=o=>btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const boN=b=>b===1?'단판':b===3?'3판 2선승':'5판 3선승';
let D=null,R=null,TAB='rules',CM=null,SEL=null;

/* ---------- 데이터 읽기 ---------- */
function apply(j){let d=null;try{d=JSON.parse(j);}catch(_){}if(!d||!d.id){empty();return;}D=d;R=LG.resolve(D);render();}
function empty(){document.querySelectorAll('section[data-p]').forEach(s=>{s.innerHTML='<div class="emp">아직 공개된 리그가 없어요.</div>';});$('#lname').textContent='리그 준비 중';}
/* ---------- 경매(실시간): pub/lgauc 를 구독, 팀장은 PIN 으로 입찰(접수함 #A1) ---------- */
let AU=null,AUOFF=0,AUSENT=null;
function aucListen(){if(!(window.firebase&&firebase.apps&&firebase.apps.length))return;try{firebase.firestore().doc('pub/lgauc').onSnapshot(s=>{const x=s.exists&&s.data();let d=null;
  if(x&&typeof x.j==='string'){try{d=JSON.parse(x.j);}catch(_){}}AU=d;if(d&&d.at)AUOFF=d.at-Date.now();if(D)drawAuc();},()=>{});}catch(_){}}
const aucMe=()=>{try{return JSON.parse(localStorage.getItem('lg-cap-'+(D&&D.id))||'null');}catch(_){return null;}};
function drawAuc(){const b=document.querySelector('[data-t="auc"]'),sec=$('[data-p="auc"]'),A=AU&&D&&AU.lg===D.id?AU:null,show=!!(A&&(A.on||(A.log||[]).length));
  if(b){b.hidden=!show;const lv=b.querySelector('.live');if(lv)lv.hidden=!(A&&A.on);}if(!show){if(TAB==='auc')setTab('teams',true);sec.innerHTML='';return;}
  const me=aucMe(),mt=me&&A.teams.find(t=>t.id===me.t),nx=A.bid?A.bid.p+A.inc:A.min,TT=id=>(A.teams.find(t=>t.id===id)||{name:'?'}).name;
  let h='';
  if(A.on&&A.cur){const c=A.cur;h+='<div class="card"><div class="ax"><div class="axp"><span class="lbl">지금 경매 중 · 남은 '+A.left+'명</span><b class="nm">'+E(c.n)+'</b><small>'+E(String(c.r||'').replace(/\|/g,'·'))+' · '+E(c.t||'티어 미입력')+(c.cs!=null?' · 점수 '+c.cs:'')+' · 내전 '+(c.g||0)+'판'+(c.g?' '+Math.round(c.w/c.g*100)+'%':'')+'</small>'+((c.mm||[]).length?'<small>주요 챔프 '+E(c.mm.join(', '))+'</small>':'')+
      ((A.next||[]).length?'<small>다음: '+A.next.map(E).join(' › ')+'</small>':'')+'</div>'+
      '<div class="axb"><span class="lbl">현재 최고가</span><b>'+(A.bid?A.bid.p+'점':'-')+'</b><small>'+(A.bid?E(TT(A.bid.t)):'아직 입찰 없음 · 최소 '+A.min+'점')+'</small>'+(A.auto&&A.end?'<span class="axt" id="aucd"></span>':'<small>운영진이 낙찰을 정해요</small>')+'</div></div></div>';}
  else if(A.on)h+='<div class="card"><b>모든 참가자 경매가 끝났어요.</b> 운영진이 마무리하는 중이에요.</div>';
  else h+='<div class="card"><b>경매가 끝났어요.</b></div>';
  const cr=capRules(A.min!=null?A:D.aur,A.note!=null?A.note:D.aur&&D.aur.note);
  if(A.on){h+='<div class="card cap"><h2>팀장 입찰</h2>';
    if(!mt)h+='<p class="mute" style="margin:0;font-size:13.5px">팀장만 입찰할 수 있어요. 운영진에게 받은 PIN을 넣어 주세요.</p><div class="row"><select id="acT"><option value="">내 팀 고르기</option>'+A.teams.map(t=>'<option value="'+E(t.id)+'">'+E(t.name)+' · 팀장 '+E(t.cap)+'</option>').join('')+'</select><input id="acP" inputmode="numeric" maxlength="6" placeholder="PIN" style="width:110px"><button type="button" class="btn dark" data-ac="in">팀장으로 들어가기</button></div>';
    else{const can=mt.max>=nx&&!(A.bid&&A.bid.t===mt.id)&&!!A.cur,rj=(A.rj||[]).filter(x=>x.t===mt.id&&AUSENT&&x.at>=AUSENT-5000).slice(-1)[0];
      h+='<div class="me">'+E(mt.name)+' 팀장 <b>'+E(mt.cap)+'</b> · 남은 예산 <b>'+mt.left+'</b>점 · 남은 자리 <b>'+mt.need+'</b> · 최대 입찰 <b>'+mt.max+'</b>점 <button type="button" class="btn sm" data-ac="out">나가기</button></div>'+
        '<div class="row"><button type="button" class="btn dark bb" data-ac="bid" data-p="'+nx+'"'+(can?'':' disabled')+'>'+nx+'점 부르기</button>'+(mt.max>=nx+A.inc*4?'<button type="button" class="btn bb" data-ac="bid" data-p="'+(nx+A.inc*4)+'"'+(can?'':' disabled')+'>'+(nx+A.inc*4)+'점</button>':'')+
        '<input id="acA" type="number" step="'+A.inc+'" min="'+nx+'" max="'+mt.max+'" placeholder="금액" style="width:110px"><button type="button" class="btn" data-ac="bidx"'+(A.cur&&mt.max>=A.min?'':' disabled')+'>부르기</button></div>'+
        '<p class="msg'+(rj?' bad':'')+'" id="acM" role="status">'+(A.bid&&A.bid.t===mt.id?'지금 우리 팀이 최고가예요.':rj?'입찰이 거절됐어요: '+E(rj.why):AUSENT&&Date.now()-AUSENT<15000?'입찰을 보냈어요. 잠시 뒤 반영돼요.':mt.need<=0?'팀 인원이 다 찼어요.':'')+'</p>';}
    h+='</div>';}
  {const cp=A.cur&&A.on?String(A.cur.r||'').split('|').filter(Boolean):[],KO=['탑','정글','미드','원딜','서폿'],hl=i=>cp[0]===KO[i]?' class="m1"':cp.slice(1).includes(KO[i])?' class="m2"':'';
    h+='<div class="card"><h2>라인 배치표</h2><div class="scroll"><table class="axtm axln"><thead><tr><th>팀</th>'+KO.map((l,i)=>'<th'+hl(i)+'>'+l+'</th>').join('')+'<th>후보</th></tr></thead><tbody>'+
      A.teams.map(t=>{const po=t.pos||{},by={},pr={};(t.m||[]).forEach(([n,p])=>{pr[n]=p;if(po[n]!=null)by[po[n]]=n;});const c=n=>E(n)+(pr[n]!=null?' <small>'+pr[n]+'</small>':'');
        return '<tr class="'+(mt&&mt.id===t.id?'mine':'')+'"><td><b>'+E(t.name)+'</b></td>'+KO.map((_,i)=>'<td'+hl(i)+'>'+(by[i]?c(by[i]):'<span class="mm">–</span>')+'</td>').join('')+'<td>'+(t.m||[]).filter(([n])=>po[n]==null).map(([n])=>c(n)).join('<br>')+'</td></tr>';}).join('')+'</tbody></table></div>'+
      (cp.length?'<p class="mute" style="font-size:12px;margin:8px 0 0">초록 칸 = 지금 매물의 주 라인, 파란 칸 = 부 라인. 빈 칸(–)이 그 라인이 아직 비어 있는 팀이에요.</p>':'')+'</div>';}
  if((A.pl||[]).length){const KO=['탑','정글','미드','원딜','서폿','전라인'],grp={},oth=[];KO.forEach(c=>{grp[c]=[];});A.pl.forEach(x=>{(grp[x.r1]||oth).push(x);});
    const ord={cur:0,wait:1,pass:2,cap:3,sold:4,out:5},stx=x=>x.st==='cap'?E(TT(x.tm))+' 팀장':x.st==='sold'?E(TT(x.tm))+(x.p!=null?' '+x.p+'점':'')+(x.ln&&x.ln!==x.r1?' · '+x.ln+' 배정':''):x.st==='cur'?'지금 경매 중':x.st==='pass'?'유찰 · 다시 나와요':x.st==='wait'?(x.q>0?x.q+'명 뒤':'대기'):'';
    const box=(c,L2)=>{L2.sort((a,b)=>ord[a.st]-ord[b.st]||(b.cs||0)-(a.cs||0));const left=L2.filter(x=>x.st==='wait'||x.st==='cur'||x.st==='pass').length;
      return '<div class="plc"><h3>'+E(c)+' <small>남은 '+left+' / '+L2.length+'명</small></h3><ul>'+L2.map(x=>'<li class="'+x.st+'"><b>'+E(x.n)+'</b><small>'+E(x.ti||'')+(x.cs!=null?' · '+x.cs:'')+(x.r2?' · 부 '+E(x.r2):'')+'</small><em>'+stx(x)+'</em></li>').join('')+'</ul></div>';};
    h+='<div class="card"><h2>신청자 라인표</h2><p class="mute" style="font-size:12.5px;margin:-4px 0 12px">신청한 주 라인별로 모았어요. 위쪽이 아직 남은 사람(점수 높은 순), 아래쪽 흐린 줄이 이미 팀이 정해진 사람이에요.</p><div class="plg">'+KO.filter(c=>grp[c].length||c!=='전라인').map(c=>box(c,grp[c])).join('')+(oth.length?box('라인 미정',oth):'')+'</div></div>';}
  h+='<div class="card"><h2>팀 현황</h2><div class="scroll"><table class="axtm"><thead><tr><th>팀</th><th>남은 예산</th><th>남은 자리</th><th>최대 입찰</th><th>멤버 (낙찰가)</th></tr></thead><tbody>'+
    A.teams.map(t=>'<tr class="'+(A.bid&&A.bid.t===t.id?'top ':'')+(mt&&mt.id===t.id?'mine':'')+'"><td><b>'+E(t.name)+'</b><div class="mm">팀장 '+E(t.cap)+'</div></td><td>'+t.left+(t.bud!=null?' <span class="mm">/ '+t.bud+'</span>':'')+'</td><td>'+t.need+'</td><td>'+t.max+'</td><td class="mm">'+t.m.map(([n,p])=>E(n)+(p!=null?' '+p:'')).join(', ')+'</td></tr>').join('')+'</tbody></table></div></div>';
  if((A.log||[]).length)h+='<div class="card"><h2>최근 결과</h2><ol class="axl">'+A.log.map(x=>'<li>'+E(x.n)+' → '+(x.t?E(TT(x.t))+' '+x.p+'점'+(x.auto?' (자동 배정)':''):'유찰')+'</li>').join('')+'</ol></div>';
  if(cr)h+='<details class="card"'+(mt?'':' open')+'><summary style="cursor:pointer;font-size:17px;font-weight:800;color:var(--ink)">팀장 규칙</summary><div style="margin-top:12px">'+cr+'</div></details>';
  sec.innerHTML=h;aucTick();}
function aucTick(){const el=document.getElementById('aucd');if(!el||!AU||!AU.end)return;const s=Math.max(0,Math.ceil((AU.end-(Date.now()+AUOFF))/1000));el.textContent=s>0?'남은 시간 '+s+'초'+(AU.bid?' (더 부르면 '+AU.tb+'초로 늘어나요)':''):'마감 처리 중…';el.className='axt'+(s<=5?' hot':'');}
setInterval(aucTick,500);
function aucSend(p){const me=aucMe(),A=AU,m=$('#acM');if(!me||!A||!A.on)return;p=Math.floor(+p||0);const mt=A.teams.find(t=>t.id===me.t),nx=A.bid?A.bid.p+A.inc:A.min,bad=t=>{if(m){m.textContent=t;m.className='msg bad';}};
  if(!(p>=nx))return bad(nx+'점 이상 불러야 해요.');if(mt&&p>mt.max)return bad('최대 '+mt.max+'점까지 부를 수 있어요.');
  const txt='[리그 경매] '+(mt?mt.name:'')+' '+p+'점\n#A1:'+b64e({v:1,lg:D.id,t:me.t,pin:me.pin,k:A.lot,p,at:Date.now()});
  AUSENT=Date.now();if(m){m.textContent='입찰을 보내는 중…';m.className='msg';}
  firebase.firestore().collection('inbox').add({c:txt,t:firebase.firestore.FieldValue.serverTimestamp()}).then(()=>{if(m&&m.textContent==='입찰을 보내는 중…')m.textContent='입찰을 보냈어요. 잠시 뒤 반영돼요.';}).catch(err=>bad('보내지 못했어요 ('+((err&&err.code)||'오류')+'). 다시 눌러 주세요.'));}
function load(){aucListen();
  if(window.firebase&&firebase.apps&&firebase.apps.length){try{firebase.firestore().doc('pub/league').onSnapshot(s=>{const x=s.exists&&s.data();if(x&&typeof x.j==='string')apply(x.j);else empty();},()=>rest());return;}catch(_){}}
  rest();}
function rest(){fetch(REST).then(r=>r.ok?r.json():null).then(x=>{const j=x&&x.fields&&x.fields.j&&x.fields.j.stringValue;if(j)apply(j);else empty();}).catch(()=>{document.querySelectorAll('section[data-p]').forEach(s=>{s.innerHTML='<div class="emp">리그 정보를 불러오지 못했어요. 잠시 뒤 새로고침해 주세요.</div>';});});}

/* ---------- 공통 ---------- */
const TN=id=>id==='BYE'?'부전승':(D.teams.find(t=>t.id===id)||{name:'?'}).name;
const side=(m,s)=>{const id=s==='a'?m.A:m.B;return id?TN(id):(s==='a'?m.pa:m.pb)||'미정';};
const real=m=>!m.bye&&m.A!=='BYE'&&m.B!=='BYE';
const isPo=m=>!['rr','gr','sw'].includes(m.st);
function render(){
  $('#lname').textContent=D.name||'기사단 리그';document.title=(D.name||'기사단 리그')+' · 기사단 리그전';
  $('#lfmt').textContent=(LG.FMT[R.o.fmt]||{}).n||'';
  const st=$('#lstate'),done=R.champ;st.textContent=done?'종료':D.open?'참가 신청 받는 중':R.M.some(m=>m.done&&real(m))?'진행 중':'준비 중';st.className='ks-chip'+(D.open&&!done?' on':' mute');
  $('#lat').textContent=(D.at||'')+' 기준';
  drawHome();drawRules();drawSch();drawTeams();drawBracket();drawStand();drawJoin();drawSp();drawAuc();}

/* ---------- 규칙 ---------- */
/* 개요: 우승·다가오는 경기·최근 결과·후원 요약 */
function drawHome(){const ms=R.M.filter(m=>real(m)&&!m.done&&m.at&&m.at>=Date.now()-3*36e5).sort((a,b)=>a.at-b.at).slice(0,4),
    rc=R.M.filter(m=>m.done&&real(m)).sort((a,b)=>(b.at||0)-(a.at||0)).slice(0,4),sp=(D.sp||[]).filter(d=>d.st==='ok');
  $('[data-p="home"]').innerHTML=(R.champ?'<div class="champ"><span>우승</span><b>🏆 '+E(TN(R.champ))+'</b></div>':'')+
    '<div class="card"><h2>한눈에 보기</h2><div class="nx">'+
      '<div class="nxi"><span class="d">방식</span><b>'+E((LG.FMT[R.o.fmt]||{}).n||'')+'</b></div>'+
      '<div class="nxi"><span class="d">참가</span><b>'+D.teams.length+'팀 · '+(D.ps||[]).length+'명</b></div>'+
      '<div class="nxi"><span class="d">진행</span><b>'+R.M.filter(m=>m.done&&real(m)).length+' / '+R.M.filter(real).length+' 경기</b></div>'+
      '<div class="nxi"><span class="d">신청</span><b>'+(D.open?'받는 중 — <a href="#join">신청하기</a>':'마감')+'</b></div></div></div>'+
    (ms.length?'<div class="card"><h2>다가오는 경기</h2><div class="nx">'+ms.map(m=>'<div class="nxi"><span class="d">'+fmtD(m.at)+' '+fmtT(m.at)+' · '+E(m.rl)+' · '+boN(m.bo)+'</span><b>'+E(side(m,'a'))+' vs '+E(side(m,'b'))+'</b></div>').join('')+'</div></div>':'')+
    (rc.length?'<div class="card"><h2>최근 결과</h2><div class="nx">'+rc.map(m=>'<div class="nxi"><span class="d">'+(m.at?fmtD(m.at)+' · ':'')+E(m.rl)+'</span><b>'+E(TN(m.A))+' <span class="sc">'+m.wa+' : '+m.wb+'</span> '+E(TN(m.B))+'</b></div>').join('')+'</div></div>':'')+
    (sp.length?'<div class="card"><h2>후원</h2><div class="nx">'+sp.slice(0,4).map(d=>'<div class="nxi"><span class="d">'+E(d.n)+(d.c?' · '+E(d.c):'')+'</span><b>'+E(d.b)+'</b></div>').join('')+'</div>'+(sp.length>4?'<p style="margin:10px 0 0"><a href="#sp">후원 '+sp.length+'건 모두 보기</a></p>':'')+'</div>':'');}
/* 팀장(경매) 규칙: 설정값으로 자동 요약 + 운영진 글 */
function capRules(o,note){if(!o)return '';const L=[];
  const bx=o.btx||(o.teams&&o.teams.some(t=>t.bud!=null&&t.bud!==o.bud)?o.teams.map(t=>[t.name,t.bud]):null);
  L.push((bx?'팀 예산은 팀마다 달라요('+bx.map(x=>x[0]+' '+x[1]+'점').join(', ')+')':'팀 예산은 '+o.bud+'점')+', 팀 인원은 팀장 포함 '+o.size+'명이에요. 팀장은 경매로 '+(o.size-1)+'명을 데려와요.');
  L.push('입찰은 최소 '+o.min+'점부터, '+o.inc+'점 단위로 올려요. 같은 팀이 연달아 부를 수는 없어요.');
  L.push('최대 입찰가 = 남은 예산 − 최소 입찰가 × (남은 자리 − 1). 남은 자리를 채울 돈은 남겨 둬야 해요.');
  L.push(o.auto?'첫 입찰을 '+o.ts+'초 기다리고, 아무도 안 부르면 유찰돼요. 입찰 뒤 '+o.tb+'초 동안 더 부르는 팀이 없으면 낙찰되고, 새 입찰이 들어오면 '+o.tb+'초부터 다시 세요.':'낙찰과 유찰은 운영진이 정해요.');
  L.push('유찰된 사람은 순서 맨 뒤로 가서 다시 나와요. 끝까지 남은 사람은 자리가 빈 팀에 최소 입찰가로 배정될 수 있어요.');
  L.push('입찰은 공개 리그 사이트 [경매] 탭에서 운영진이 준 PIN으로 해요. PIN은 다른 사람에게 알려 주지 마세요.');
  L.push('낙찰가와 남은 예산은 모두 공개돼요. 들어온 입찰은 되돌릴 수 없어요.');
  const nt=String(note||note===0?note:'').trim();
  return '<ul class="sum">'+L.map(s=>'<li>'+E(s)+'</li>').join('')+'</ul>'+(nt?'<p class="rules" style="margin-top:12px">'+E(nt)+'</p>':'');}
function drawRules(){
  $('[data-p="rules"]').innerHTML='<div class="card"><h2>방식 요약</h2><ul class="sum">'+LG.summary(D).map(s=>'<li>'+E(s)+'</li>').join('')+'</ul></div>'+
    (D.rules?'<div class="card"><h2>규칙</h2><p class="rules">'+E(D.rules)+'</p></div>':'<div class="emp">운영진이 아직 세부 규칙을 적지 않았어요.</div>')+
    (D.aur?'<div class="card" id="caprules"><h2>팀장 규칙 (경매)</h2>'+capRules(D.aur,D.aur.note)+'</div>':'');}

/* ---------- 일정: 월간 달력 + .ics ---------- */
function evs(){return R.M.filter(m=>real(m)&&m.at).sort((a,b)=>a.at-b.at);}
function drawSch(){const all=evs();
  if(!CM){const nx=all.find(m=>m.at>=Date.now())||all[all.length-1];const k=kd(nx?nx.at:Date.now());CM={y:k.y,m:k.m};}
  const y=CM.y,mo=CM.m,first=new Date(Date.UTC(y,mo,1)).getUTCDay(),days=new Date(Date.UTC(y,mo+1,0)).getUTCDate(),tk=kd(Date.now());
  const by={};all.forEach(m=>{const k=kd(m.at);if(k.y===y&&k.m===mo)(by[k.d]=by[k.d]||[]).push(m);});
  let cells='';['일','월','화','수','목','금','토'].forEach((w,i)=>{cells+='<div class="wd'+(i===0?' su':i===6?' sa':'')+'">'+w+'</div>';});
  const prevDays=new Date(Date.UTC(y,mo,0)).getUTCDate();
  for(let i=0;i<first;i++)cells+='<div class="c o"><span class="dn">'+(prevDays-first+1+i)+'</span></div>';
  for(let d=1;d<=days;d++){const w=(first+d-1)%7,L=by[d]||[],td=tk.y===y&&tk.m===mo&&tk.d===d;
    cells+='<div class="c'+(td?' td':'')+'"><span class="dn'+(w===0?' su':w===6?' sa':'')+'">'+d+'</span>'+L.slice(0,3).map(m=>'<button type="button" class="ev'+(m.done?' dn2':isPo(m)?' po':'')+'" data-ev="'+E(m.id)+'" title="'+E(fmtT(m.at)+' '+side(m,'a')+' vs '+side(m,'b'))+'">'+fmtT(m.at)+' '+E(side(m,'a'))+' vs '+E(side(m,'b'))+'</button>').join('')+(L.length>3?'<span class="more">+'+(L.length-3)+'</span>':'')+'</div>';}
  const tail=(7-(first+days)%7)%7;for(let i=1;i<=tail;i++)cells+='<div class="c o"><span class="dn">'+i+'</span></div>';
  const list=all.filter(m=>{const k=kd(m.at);return k.y===y&&k.m===mo;}),un=R.M.filter(m=>real(m)&&!m.at&&!m.done);
  $('[data-p="sch"]').innerHTML='<div class="card"><div class="calh"><button type="button" class="btn sm" data-cm="-1" aria-label="이전 달">◀</button><b>'+y+'년 '+(mo+1)+'월</b><button type="button" class="btn sm" data-cm="1" aria-label="다음 달">▶</button><button type="button" class="btn sm" data-cm="0">이번 달</button><span class="sp"></span>'+
    (all.length?'<button type="button" class="btn" data-ics="all">전체 일정 내 캘린더에 추가 (.ics)</button>':'')+'</div><div class="cal">'+cells+'</div>'+
    '<div class="ml">'+(list.length?list.map(mItem).join(''):'<div class="mute" style="font-size:14px">이 달에는 잡힌 경기가 없어요.</div>')+'</div></div>'+
    (un.length?'<div class="card"><h2>일정 미정 경기</h2><div class="ml" style="margin-top:0">'+un.map(m=>'<div class="mi"><div class="d"><b>미정</b>'+E(m.rl)+'</div><div class="v"><b>'+E(side(m,'a'))+' vs '+E(side(m,'b'))+'</b><small>'+boN(m.bo)+'</small></div><div></div></div>').join('')+'</div></div>':'');}
function mItem(m){return '<div class="mi'+(SEL===m.id?' hl':'')+'" id="m-'+E(m.id)+'"><div class="d"><b>'+fmtD(m.at)+' '+fmtT(m.at)+'</b>'+E(m.rl)+'</div><div class="v"><b>'+E(side(m,'a'))+(m.done?' <span class="sc">'+m.wa+' : '+m.wb+'</span> ':' vs ')+E(side(m,'b'))+'</b><small>'+boN(m.bo)+(m.done?' · '+E(TN(m.win))+' 승':'')+'</small></div>'+
  '<div class="a">'+(m.done?'':'<button type="button" class="btn sm" data-ics="'+E(m.id)+'">.ics</button><a class="btn sm" target="_blank" rel="noopener" href="'+E(gcal(m))+'">구글 캘린더</a>')+'</div></div>';}
const dur=m=>(m.bo===1?60:m.bo===3?150:240)*6e4;
const icsT=ms=>{const d=new Date(ms);return d.getUTCFullYear()+pad(d.getUTCMonth()+1)+pad(d.getUTCDate())+'T'+pad(d.getUTCHours())+pad(d.getUTCMinutes())+'00Z';};
const icsE=s=>String(s).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\r?\n/g,'\\n');
const title=m=>'['+(D.name||'기사단 리그')+'] '+side(m,'a')+' vs '+side(m,'b')+' ('+m.rl+')';
const detail=m=>m.rl+' · '+boN(m.bo)+'\n'+location.href.split('#')[0];
function fold(line){const out=[];let s=line;while(new TextEncoder().encode(s).length>73){let i=Math.min(s.length,60);while(new TextEncoder().encode(s.slice(0,i)).length>73)i--;out.push(s.slice(0,i));s=' '+s.slice(i);}out.push(s);return out.join('\r\n');}
function ics(ms){const now=icsT(Date.now()),L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//KGS//League//KO','CALSCALE:GREGORIAN','METHOD:PUBLISH','X-WR-CALNAME:'+icsE(D.name||'기사단 리그'),'X-WR-TIMEZONE:Asia/Seoul'];
  ms.forEach(m=>{L.push('BEGIN:VEVENT','UID:'+m.id+'.'+D.id+'@kgs-league','DTSTAMP:'+now,'DTSTART:'+icsT(m.at),'DTEND:'+icsT(m.at+dur(m)),'SUMMARY:'+icsE(title(m)),'DESCRIPTION:'+icsE(detail(m)),'URL:'+icsE(location.href.split('#')[0]),'END:VEVENT');});
  L.push('END:VCALENDAR');return L.map(fold).join('\r\n')+'\r\n';}
function dl(name,txt){const b=new Blob([txt],{type:'text/calendar;charset=utf-8'}),u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);}
function gcal(m){const q=new URLSearchParams({action:'TEMPLATE',text:title(m),dates:icsT(m.at)+'/'+icsT(m.at+dur(m)),details:detail(m),ctz:'Asia/Seoul'});return 'https://calendar.google.com/calendar/render?'+q.toString();}

/* ---------- 팀 ---------- */
function fm(f){return f?'<span class="fm" title="최근 '+f.length+'판 (왼쪽이 오래된 판)">'+f.split('').map(c=>'<b class="'+c+'">'+(c==='W'?'승':'패')+'</b>').join('')+'</span>':'';}
/* 멤버 한 사람 = 한 줄: 라인·이름 | 선호 라인·티어 | 점수 | 내전 | 라인 점수 | 챔피언 | 최근 폼 (좁은 화면은 접어서) */
function memHtml(t,n){const s=(D.st&&D.st[n])||{},ls=s.ls||[],mx=Math.max(...ls.filter(v=>v!=null),-1e9),ps=(D.ps||[]).find(p=>p.n===n)||{};
  const lanes=[ps.r1,ps.r2].filter(Boolean).join('·')||String(s.r||'').replace(/\|/g,'·');
  const mm=(s.mm||[]).join(', '),mc=(s.mc||[]).map(c=>c[0]+' '+c[1]+'판').join(', '),champ=(mm?'주요 '+mm:'')+(s.cw&&s.cw!=='일반'?' ('+s.cw+')':'')+(mc?(mm?' · ':'')+'내전 '+mc:'');
  return '<div class="mr"><div class="nm">'+(t.pos&&t.pos[n]!=null?'<span class="chip t">'+KO5[t.pos[n]]+'</span>':t.pos&&Object.keys(t.pos).length?'<span class="chip">후보</span>':'')+'<b title="'+E(n)+'">'+E(n)+'</b>'+(t.cap===n?'<span class="chip cap">팀장</span>':'')+(t.pr&&t.pr[n]!=null?'<span class="chip" title="경매 낙찰가">'+t.pr[n]+'점</span>':'')+'</div>'+
    '<div class="ln">'+E(lanes||'-')+' <small>'+E(s.t||ps.t||'티어 미입력')+'</small></div>'+
    '<div class="scv" title="내전 점수">'+(s.cs!=null?s.cs:'-')+'</div>'+
    '<div class="gw">'+(s.g?s.g+'판 '+Math.round(s.w/s.g*100)+'%':'0판')+(s.g?' <small>'+(s.s>0?'+':'')+s.s+'</small>':'')+'</div>'+
    '<div class="lsw">'+(ls.some(v=>v!=null)?'<span class="lsc">'+ls.map((v,i)=>'<span class="'+(v===mx?'top':'')+'" title="'+KO5[i]+' 라인 점수">'+KO5[i][0]+(v!=null?' '+Math.round(v):'')+'</span>').join('')+'</span>':'')+'</div>'+
    '<div class="chm" title="'+E(champ)+'">'+E(champ||'-')+'</div>'+
    '<div class="fw">'+(s.f?fm(s.f):'')+'</div></div>';}
const memHead='<div class="mr mh"><div>라인 · 이름</div><div>선호 라인 · 티어</div><div class="scv">점수</div><div>내전 (판·승률·보정)</div><div>라인 점수</div><div>챔피언</div><div>최근 폼</div></div>';
/* 접힌 팀 카드: 라인업 한 줄 + 성향·강약 한 줄 */
const TOPEN=new Set();
function tSum(t,a){const pos=t.pos||{},order=t.m.slice().sort((x,y)=>(pos[x]??9)-(pos[y]??9));
  const mem='<div class="tsm">'+order.map(n=>{const s=(D.st&&D.st[n])||{};return '<span>'+(pos[n]!=null?'<i>'+KO5[pos[n]]+'</i>':Object.keys(pos).length?'<i class="b">후보</i>':'')+E(n)+(t.cap===n?' <em>팀장</em>':'')+(s.cs!=null?' <small>'+s.cs+'</small>':'')+'</span>';}).join('')+'</div>';
  if(!a)return mem;const sty=a.sty?(a.sty.m?{t:'한타',f:'교전',s:'사이드'}[a.sty.m]+' 중심':'혼합형'):'',
    up=(a.diff||[]).map((d,i)=>[d,i]).filter(x=>x[0]!=null&&x[0]>=1.5).sort((p,q)=>q[0]-p[0]).map(x=>KO5[x[1]]),dn=(a.diff||[]).map((d,i)=>[d,i]).filter(x=>x[0]!=null&&x[0]<=-1.5).sort((p,q)=>p[0]-q[0]).map(x=>KO5[x[1]]);
  const bits=[sty?'<span>운영 <b>'+sty+'</b></span>':'',up.length?'<span>강한 라인 <b class="u">'+up.join('·')+'</b></span>':'',dn.length?'<span>약한 라인 <b class="d">'+dn.join('·')+'</b></span>':'',a.fr!=null?'<span>최근 승률 <b>'+a.fr+'%</b></span>':''].filter(Boolean);
  return mem+(bits.length?'<div class="tsl">'+bits.join('')+'</div>':'');}
function drawTeams(){const TM=D.teams.filter(t=>t.m.length);
  if(!TM.length){$('[data-p="teams"]').innerHTML='<div class="emp">아직 팀이 구성되지 않았어요.</div>';return;}
  const allOpen=TM.every(t=>TOPEN.has(t.id)),au=D.au,left=t=>au?((au.bt&&au.bt[t.id]!=null)?au.bt[t.id]:au.bud)-Object.values(t.pr||{}).reduce((a,b)=>a+(+b||0),0):null;
  const auc=au&&au.on?'<div class="card auc"><div class="aucg"><div><span class="lbl">경매 진행 중 · 남은 '+au.left+'명</span><b>'+E(au.cur||'-')+'</b>'+(au.cur&&D.st&&D.st[au.cur]?'<small>'+E(String(D.st[au.cur].r||'').replace(/\|/g,'·'))+' · '+E(D.st[au.cur].t||'')+(D.st[au.cur].cs!=null?' · 점수 '+D.st[au.cur].cs:'')+'</small>':'')+'</div>'+
    '<div class="aucb"><span class="lbl">현재 최고가</span><b>'+(au.bid?au.bid.p+'점':'-')+'</b><small>'+(au.bid?E(TN(au.bid.t)):'아직 입찰 없음')+'</small></div></div>'+
    '<div class="aucl">'+TM.map(t=>'<span>'+E(t.name)+' <b>'+left(t)+'</b>점</span>').join('')+'</div>'+
    ((au.last||[]).length?'<div class="aucr">'+au.last.map(x=>'<span>'+E(x.n)+' → '+(x.t?E(TN(x.t))+' '+x.p+'점':'유찰')+'</span>').join('')+'</div>':'')+'<p class="mute" style="font-size:12px;margin:8px 0 0">운영진 화면 기준으로 몇 초 늦게 바뀌어요.</p></div>':'';
  $('[data-p="teams"]').innerHTML=auc+'<div class="tbar"><span class="mute">팀을 누르면 멤버 기록과 전력 분석이 펼쳐져요.</span><button type="button" class="btn sm" data-topen="all">'+(allOpen?'모두 접기':'모두 펼치기')+'</button></div><div class="teams">'+D.teams.map((t,i)=>{if(!t.m.length)return '';const a=(D.an||{})[t.id],cm=(D.cm||{})[t.id]||[],op=TOPEN.has(t.id);
    return '<article class="tc'+(op?' open':'')+'" data-tc="'+E(t.id)+'"><button type="button" class="tch" data-topen="'+E(t.id)+'" aria-expanded="'+op+'"><div><span class="lbl">'+(i+1)+'시드</span><h2>'+E(t.name)+'</h2></div><div class="r">'+(a&&a.avg!=null?'<b>'+a.avg+'</b>평균 · 전력 '+a.rk+'위':'')+(au&&t.pr&&Object.keys(t.pr).length?'<span>남은 예산 '+left(t)+'점</span>':'')+'</div><span class="tog">'+(op?'접기 ▴':'자세히 ▾')+'</span></button>'+
      tSum(t,a)+'<div class="tdet"'+(op?'':' hidden')+'>'+
      '<div class="mem">'+memHead+t.m.map(n=>memHtml(t,n)).join('')+'</div>'+
      (a?'<div class="an">'+(a.sty?'<div><h4>운영 성향</h4><div class="sty"><span class="bar">'+['t','f','s'].map(k=>'<i class="'+k+'" style="width:'+a.sty[k]+'%"></i>').join('')+'</span><b>'+(a.sty.m?{t:'한타',f:'교전',s:'사이드'}[a.sty.m]+' 중심':'혼합형')+'</b></div><div class="styl"><span><i class="t"></i>한타 '+a.sty.t+'%</span><span><i class="f"></i>교전 '+a.sty.f+'%</span><span><i class="s"></i>사이드 '+a.sty.s+'%</span></div></div>':'')+'<div><h4>예상 라인업</h4><div class="lu">'+a.lu.map((x,k)=>'<span>'+KO5[k]+' <b>'+E(x[0]||'-')+'</b></span>').join('')+'</div></div>'+
        (a.pro.length?'<div><h4>장점</h4><ul class="pro">'+a.pro.map(s=>'<li>'+E(s)+'</li>').join('')+'</ul></div>':'')+
        (a.con.length?'<div><h4>단점</h4><ul class="con">'+a.con.map(s=>'<li>'+E(s)+'</li>').join('')+'</ul></div>':'')+
        (Object.keys(a.vs||{}).length?'<details><summary>상대 팀별 대처 전략</summary>'+D.teams.filter(o=>a.vs[o.id]).map(o=>'<div style="margin-top:8px"><h4>vs '+E(o.name)+'</h4><ul>'+a.vs[o.id].map(s=>'<li>'+E(s)+'</li>').join('')+'</ul></div>').join('')+'</details>':'')+
        (cm.length?'<div class="cm"><h4>운영진 코멘트</h4><ul>'+cm.map(s=>'<li>'+E(s)+'</li>').join('')+'</ul></div>':'')+'</div>':'')+'</div></article>';}).join('')+'</div>'+
    '<p class="mute" style="font-size:12.5px;margin:0">내전 점수·라인 점수·모스트·최근 폼은 기사단 내전 기록으로 계산했고, 분석은 그 기록을 규칙에 따라 자동으로 정리한 것입니다.</p>';}

/* ---------- 대진표 ---------- */
function bm(m){const sA=m.A===m.win&&m.done,sB=m.B===m.win&&m.done,row=(s,won,sc)=>{const id=s==='a'?m.A:m.B,ph=!id,by=id==='BYE';
    return '<div class="s'+(won?' win':'')+(ph?' ph':'')+(by?' by':'')+'"><span>'+E(side(m,s))+'</span><b class="sc">'+(m.done&&!m.bye?sc:'')+'</b></div>';};
  return '<div class="bm'+(m.bye?' byeonly':'')+'">'+row('a',sA,m.wa)+row('b',sB,m.wb)+(m.bye?'':'<div class="t">'+E(m.rl)+(m.at?' · '+fmtD(m.at)+' '+fmtT(m.at):'')+' · '+boN(m.bo)+'</div>')+'</div>';}
function tree(ms,title){const rd=[...new Set(ms.map(m=>m.rd))].sort((a,b)=>a-b);
  return '<div class="card"><h2>'+E(title)+'</h2><div class="bk"><div class="bkc">'+rd.map(r=>{const L=ms.filter(m=>m.rd===r);return '<div class="bkr"><h4>'+E(L[0].rl.replace(/^(승자조|패자조) /,''))+'</h4>'+L.map(bm).join('')+'</div>';}).join('')+'</div></div></div>';}
function rounds(ms,rest,title){const rd=[...new Set(ms.map(m=>m.rd))].sort((a,b)=>a-b);
  return '<div class="card"><h2>'+E(title)+'</h2><div class="rds">'+rd.map(r=>{const L=ms.filter(m=>m.rd===r),rs=(rest||[]).filter(x=>x.rd===r).flatMap(x=>x.rest||[]);
    return '<div class="rd"><h4>'+E(L[0]?L[0].rl:r+'라운드')+'</h4>'+L.filter(m=>!m.bye).map(m=>'<div class="rm"><span class="'+(m.done&&m.win===m.A?'wn':'')+'">'+E(side(m,'a'))+'</span><span class="sc'+(m.done?'':' no')+'">'+(m.done?m.wa+' : '+m.wb:m.at?fmtD(m.at):'vs')+'</span><span class="'+(m.done&&m.win===m.B?'wn':'')+'">'+E(side(m,'b'))+'</span></div>').join('')+
      ((rs.length||L.some(m=>m.bye))?'<div class="rest">휴식(BYE): '+E(rs.concat(L.filter(m=>m.bye).map(m=>m.win)).map(TN).join(', '))+'</div>':'')+'</div>';}).join('')+'</div></div>';}
function cross(ids,ms,title){const cell=(a,b)=>{if(a===b)return '<td class="me">—</td>';const L=ms.filter(m=>(m.A===a&&m.B===b)||(m.A===b&&m.B===a));
    const txt=L.map(m=>{if(!m.done)return m.at?fmtD(m.at):'·';const my=m.A===a?m.wa:m.wb,op=m.A===a?m.wb:m.wa;return m.bo===1?(m.win===a?'승':'패'):my+':'+op;}).join(' / ');
    const w=L.filter(m=>m.done&&m.win===a).length,l=L.filter(m=>m.done&&m.win===b).length;return '<td class="'+(w>l?'W':l>w?'L':'')+'">'+E(txt)+'</td>';};
  return '<div class="card"><h2>'+E(title)+'</h2><div class="scroll"><table class="xt"><thead><tr><th class="rh"></th>'+ids.map(id=>'<th>'+E(TN(id))+'</th>').join('')+'</tr></thead><tbody>'+ids.map(a=>'<tr><th class="rh">'+E(TN(a))+'</th>'+ids.map(b=>cell(a,b)).join('')+'</tr>').join('')+'</tbody></table></div></div>';}
function drawBracket(){const ms=R.M,out=[],ids=D.teams.map(t=>t.id);
  if(!ids.length||!ms.length){$('[data-p="bracket"]').innerHTML='<div class="emp">팀이 정해지면 대진표가 나와요.</div>';return;}
  const rr=ms.filter(m=>m.st==='rr');if(rr.length){out.push(cross(ids,rr,'풀리그 대진'));out.push(rounds(rr,R.rest.filter(x=>!x.extra),'라운드별 경기'));}
  if(R.X.groups)R.X.groups.forEach((g,gi)=>{const L=ms.filter(m=>m.st==='gr'&&m.grp===gi);out.push(cross(g,L,String.fromCharCode(65+gi)+'조'));out.push(rounds(L,R.rest.filter(x=>x.extra&&x.extra.grp===gi),String.fromCharCode(65+gi)+'조 라운드'));});
  const sw=ms.filter(m=>m.st==='sw');if(sw.length)out.push(rounds(sw,[],'스위스 라운드'));
  const po=ms.filter(m=>m.st==='po'||m.st==='se');if(po.length)out.push(tree(po,R.o.fmt==='se'?'토너먼트':R.o.fmt==='ladder'?'계단식 플레이오프':'플레이오프'));
  const wb=ms.filter(m=>m.st==='wb'),lb=ms.filter(m=>m.st==='lb'),gf=ms.filter(m=>m.st==='gf');
  if(wb.length)out.push(tree(wb,'승자조'));if(lb.length)out.push(tree(lb,'패자조'));if(gf.length)out.push(tree(gf.map(m=>Object.assign({},m,{rd:m.rd})),'결승'));
  $('[data-p="bracket"]').innerHTML=out.join('');}

/* ---------- 전적 ---------- */
function stTable(title,rows,q){return '<div class="card"><h2>'+E(title)+'</h2><div class="scroll"><table class="st"><thead><tr><th>순위</th><th class="tn">팀</th><th>경기</th><th>승</th><th>패</th><th>세트</th><th>득실</th><th>승점</th></tr></thead><tbody>'+
  rows.map(r=>'<tr class="'+(q&&r.rk<=q?'q':'')+'"><td>'+r.rk+'</td><td class="tn">'+E(TN(r.id))+(r.why?'<span class="why">'+E(r.why)+'</span>':'')+'</td><td>'+r.p+'</td><td>'+r.w+'</td><td>'+r.l+'</td><td>'+r.sw+'-'+r.sl+'</td><td>'+(r.sw-r.sl>0?'+':'')+(r.sw-r.sl)+'</td><td><b>'+r.pts+'</b></td></tr>').join('')+'</tbody></table></div>'+(q?'<p class="mute" style="font-size:12.5px;margin:8px 0 0">색칠된 팀이 다음 단계로 올라갑니다.</p>':'')+'</div>';}
function drawStand(){const out=[],o=R.o,n=D.teams.length;
  if(R.st.rr){const q=o.fmt==='rr_po4'?4:o.fmt==='rr_f2'?2:o.fmt==='ladder'?Math.max(2,Math.min(+o.lad||4,n)):0;out.push(stTable(R.st.rr.ok?'정규리그 최종 순위':'정규리그 순위',R.st.rr.rows,q));}
  if(R.X.groups)R.X.groups.forEach((_,g)=>{const s=R.st['g'+g];if(s)out.push(stTable(String.fromCharCode(65+g)+'조 순위',s.rows,R.X.A));});
  if(R.st.sw)out.push(stTable('스위스 순위 (승점 = 승수)',R.st.sw.rows,2));
  if(!out.length){const rec={};D.teams.forEach(t=>{rec[t.id]={w:0,l:0};});R.M.forEach(m=>{if(m.done&&real(m)){rec[m.win].w++;rec[m.lose].l++;}});
    out.push('<div class="card"><h2>팀 전적</h2><div class="scroll"><table class="st"><thead><tr><th class="tn">팀</th><th>승</th><th>패</th><th>상태</th></tr></thead><tbody>'+D.teams.map(t=>{const r=rec[t.id],lim=o.fmt==='de'?2:1;return '<tr><td class="tn">'+E(t.name)+'</td><td>'+r.w+'</td><td>'+r.l+'</td><td>'+(R.champ===t.id?'🏆 우승':r.l>=lim?'탈락':'생존')+'</td></tr>';}).join('')+'</tbody></table></div></div>');}
  const done=R.M.filter(m=>m.done&&real(m)).slice().sort((a,b)=>(b.at||0)-(a.at||0));
  out.push('<div class="card"><h2>경기 결과</h2><div class="rl">'+(done.length?done.map(m=>{const r=(D.res||{})[m.id],sets=(r&&r.s||[]).filter(Boolean);
    return '<div class="rr"><div class="h"><span>'+E(m.rl)+'</span>'+(m.at?'<span>'+fmtD(m.at)+' '+fmtT(m.at)+'</span>':'')+'<span>'+boN(m.bo)+'</span></div><div class="b"><span class="'+(m.win===m.A?'wn':'')+'">'+E(TN(m.A))+'</span><b class="sc">'+m.wa+' : '+m.wb+'</b><span class="'+(m.win===m.B?'wn':'')+'">'+E(TN(m.B))+'</span></div>'+
      (sets.some(s=>s.pc)?'<details class="sets"><summary>세트별 챔피언</summary>'+sets.map((s,i)=>s.pc?'<span>'+(i+1)+'세트 '+E(TN(s.w==='a'?m.A:m.B))+' 승 — '+E(Object.entries(s.pc).map(([n,c])=>n+' '+c+(s.kda&&s.kda[n]?' '+s.kda[n]:'')).join(', '))+'</span>':'').join('')+'</details>':'')+'</div>';}).join(''):'<div class="mute">아직 끝난 경기가 없어요.</div>')+'</div></div>');
  $('[data-p="stand"]').innerHTML=out.join('');}

/* ---------- 신청 ---------- */
function drawJoin(){const ps=D.ps||[],sent=(()=>{try{return localStorage.getItem('lg-sent-'+D.id)||'';}catch(_){return '';}})();
  const list='<div class="card"><h2>참가 확정 '+ps.length+'명</h2>'+(ps.length?'<div class="pl">'+ps.map(p=>'<span>'+E(p.n)+'<small>'+E([p.r1,p.r2].filter(Boolean).join('·'))+'</small></span>').join('')+'</div>':'<p class="mute" style="margin:0">아직 없어요.</p>')+'<p class="mute" style="font-size:12.5px;margin:10px 0 0">신청은 운영진 화면이 접수함을 읽으면 목록에 들어와요(보통 1분 안).</p></div>';
  if(!D.open){$('[data-p="join"]').innerHTML='<div class="emp">지금은 참가 신청을 받지 않아요.</div>'+list;return;}
  const opt=(id,ph)=>'<select id="'+id+'"><option value="">'+ph+'</option>'+LANES.map(x=>'<option>'+x+'</option>').join('')+'</select>';
  $('[data-p="join"]').innerHTML='<div class="card"><h2>리그 참가 신청</h2><form class="form" id="jf" novalidate>'+
    '<label>이름(내전 닉네임)<input id="jn" maxlength="20" autocomplete="nickname" required></label><label>라이엇 ID<input id="jg" maxlength="40" placeholder="이름#태그" required></label>'+
    '<label>주 라인'+opt('jr1','고르기')+'</label><label>부 라인'+opt('jr2','없음')+'</label>'+
    '<label>티어 (선택)<input id="jt" maxlength="20" placeholder="예: 다이아2, 마스터 300"></label><label>주요 챔피언 (선택)<input id="jc" maxlength="80" placeholder="예: 아리, 오리아나, 신드라"></label>'+avPick()+'<label class="full">메모 (선택)<textarea id="jm" maxlength="80" placeholder="하고 싶은 말"></textarea></label>'+
    '<div class="act"><button type="submit" class="btn dark">신청 보내기</button><span class="msg'+(sent?' ok':'')+'" id="jmsg" role="status">'+(sent?E(sent)+' 이름으로 신청을 보냈어요. 바꾸려면 다시 보내면 돼요.':'')+'</span></div></form></div>'+list;}
function avPick(){const A=LG.AV,ch=(k,v,l)=>'<label class="tg"><input type="checkbox" data-av="'+k+'" value="'+v+'"><span>'+l+'</span></label>';
  return '<div class="full avp"><span class="avl">가능한 요일 <small>(여러 개 · 안 고르면 상관없음)</small></span><div class="tgs">'+A.D.map(([v,l])=>ch('d',v,l)).join('')+'</div>'+
    '<span class="avl">가능한 시작 시간 <small>(여러 개 · 안 고르면 상관없음)</small></span><div class="tgs">'+A.H.map(([v,l])=>ch('h',v,l)).join('')+'</div></div>';}
function submit(e){e.preventDefault();const v=id=>String(($('#'+id)||{}).value||'').trim(),msg=$('#jmsg'),bad=t=>{msg.textContent=t;msg.className='msg bad';};
  const n=v('jn').slice(0,20),g=v('jg').replace(/\s*#\s*/,'#').slice(0,40),r1=v('jr1'),r2=v('jr2'),t=v('jt').slice(0,20),memo=v('jm').slice(0,80);
  if(!n)return bad('이름을 적어 주세요.');if(!/^[^#]+#[^#]+$/.test(g))return bad('라이엇 ID는 “이름#태그” 형식으로 적어 주세요.');if(!r1)return bad('주 라인을 골라 주세요.');
  const txt='[리그 신청] '+(D.name||'')+' · '+n+'\n#L1:'+b64e({v:1,lg:D.id,n,g,t,r1,r2:r2!==r1?r2:'',memo,ch:v('jc').slice(0,80),dy:[...document.querySelectorAll('[data-av="d"]:checked')].map(x=>+x.value),hr:[...document.querySelectorAll('[data-av="h"]:checked')].map(x=>+x.value),at:Date.now()});
  const a=document.createElement('a');a.href=INBOX+'?d='+encodeURIComponent(txt);a.hidden=true;document.body.appendChild(a);
  const onOk=()=>{try{localStorage.setItem('lg-sent-'+D.id,n);}catch(_){}msg.textContent='신청을 보냈어요! 운영진 확인 뒤 참가자 목록에 나와요.';msg.className='msg ok';};
  window.addEventListener('fb-inbox',onOk,{once:true});a.click();a.remove();}

/* ---------- 후원: 신청(#D1) → 운영진 승인 → 후원 목록 ---------- */
function drawSp(){const all=D.sp||[],ok=all.filter(d=>d.st==='ok').sort((a,b)=>(a.ok||0)-(b.ok||0)),q=all.filter(d=>d.st==='q').sort((a,b)=>(a.at||0)-(b.at||0));
  const card=d=>'<div class="nxi"><span class="d">'+E(d.n)+(d.c?' · 조건: '+E(d.c):'')+'</span><b style="white-space:pre-wrap">'+E(d.b)+'</b></div>';
  $('[data-p="sp"]').innerHTML='<div class="card"><h2>후원 목록 '+ok.length+'건</h2>'+(ok.length?'<div class="nx">'+ok.map(card).join('')+'</div>':'<p class="mute" style="margin:0">아직 승인된 후원이 없어요.</p>')+'</div>'+
    '<div class="card"><h2>후원 신청 목록 <small class="mute" style="font-size:13px;font-weight:400">승인 대기 '+q.length+'건</small></h2>'+(q.length?'<div class="nx">'+q.map(card).join('')+'</div>':'<p class="mute" style="margin:0">대기 중인 신청이 없어요.</p>')+'<p class="mute" style="font-size:12.5px;margin:10px 0 0">운영진이 승인하면 후원 목록으로 옮겨져요.</p></div>'+
    '<div class="card"><h2>후원 신청하기</h2><form class="form" id="spf" novalidate><label>후원자 이름<input id="spn" maxlength="20" autocomplete="nickname"></label><label>후원 조건<input id="spc" maxlength="100" placeholder="예: 우승팀, 결승 MVP, 전원"></label>'+
    '<label class="full">후원 내용<textarea id="spb" maxlength="300" placeholder="예: 치킨 기프티콘 5개"></textarea></label><div class="act"><button type="submit" class="btn dark">후원 신청 보내기</button><span class="msg" id="spmsg" role="status"></span></div></form></div>';}
function spSubmit(e){e.preventDefault();const v=id=>String(($('#'+id)||{}).value||'').trim(),msg=$('#spmsg'),bad=t=>{msg.textContent=t;msg.className='msg bad';};
  const n=v('spn').slice(0,20),c=v('spc').slice(0,100),b=v('spb').slice(0,300);if(!n)return bad('후원자 이름을 적어 주세요.');if(!b)return bad('후원 내용을 적어 주세요.');
  const txt='[리그 후원] '+(D.name||'')+' · '+n+'\n#D1:'+b64e({v:1,lg:D.id,n,c,b,at:Date.now()});
  const a=document.createElement('a');a.href=INBOX+'?d='+encodeURIComponent(txt);a.hidden=true;document.body.appendChild(a);
  window.addEventListener('fb-inbox',()=>{msg.textContent='후원 신청을 보냈어요! 운영진 확인 뒤 신청 목록에 나오고, 승인되면 후원 목록에 올라가요.';msg.className='msg ok';e.target.reset();},{once:true});a.click();a.remove();}

/* ---------- 탭 · 이벤트 ---------- */
function setTab(k,push){if(!document.querySelector('[data-p="'+k+'"]'))k='home';TAB=k;
  document.querySelectorAll('[data-t]').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.t===k)));
  document.querySelectorAll('section[data-p]').forEach(s=>{s.hidden=s.dataset.p!==k;});
  if(push&&location.hash!=='#'+k){try{history.replaceState(null,'','#'+k);}catch(_){}}}
document.querySelector('nav.lt').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b)setTab(b.dataset.t,true);});
addEventListener('hashchange',()=>setTab(location.hash.slice(1),false));
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!D)return;
  if(b.dataset.cm!==undefined){const d=+b.dataset.cm;if(!d){const k=kd(Date.now());CM={y:k.y,m:k.m};}else{let m=CM.m+d,y=CM.y;if(m<0){m=11;y--;}if(m>11){m=0;y++;}CM={y,m};}drawSch();return;}
  if(b.dataset.ac){const k=b.dataset.ac;
    if(k==='in'){const t=$('#acT').value,p=String($('#acP').value||'').trim();if(!t||!/^\d{4,6}$/.test(p)){const m=document.createElement('p');m.className='msg bad';m.textContent='팀과 PIN(숫자)을 넣어 주세요.';b.parentNode.after(m);return;}
      try{localStorage.setItem('lg-cap-'+D.id,JSON.stringify({t,pin:p}));}catch(_){}drawAuc();return;}
    if(k==='out'){try{localStorage.removeItem('lg-cap-'+D.id);}catch(_){}AUSENT=null;drawAuc();return;}
    if(k==='bid'){aucSend(b.dataset.p);return;}if(k==='bidx'){aucSend(($('#acA')||{}).value);return;}return;}
  if(b.dataset.topen){const k=b.dataset.topen,TM=D.teams.filter(t=>t.m.length);
    if(k==='all'){const all=TM.every(t=>TOPEN.has(t.id));TM.forEach(t=>{if(all)TOPEN.delete(t.id);else TOPEN.add(t.id);});drawTeams();return;}
    if(TOPEN.has(k))TOPEN.delete(k);else TOPEN.add(k);const c=document.querySelector('[data-tc="'+k+'"]'),op=TOPEN.has(k);
    if(c){c.classList.toggle('open',op);c.querySelector('.tdet').hidden=!op;b.setAttribute('aria-expanded',op);b.querySelector('.tog').textContent=op?'접기 ▴':'자세히 ▾';}
    const ab=document.querySelector('[data-topen="all"]');if(ab)ab.textContent=TM.every(t=>TOPEN.has(t.id))?'모두 접기':'모두 펼치기';return;}
  if(b.dataset.ev){SEL=b.dataset.ev;drawSch();const el=document.getElementById('m-'+SEL);if(el)el.scrollIntoView({behavior:'smooth',block:'center'});return;}
  if(b.dataset.ics){const all=evs();const L=b.dataset.ics==='all'?all:all.filter(m=>m.id===b.dataset.ics);if(L.length)dl(b.dataset.ics==='all'?'league-all.ics':'league-'+b.dataset.ics+'.ics',ics(L));return;}});
document.addEventListener('submit',e=>{if(e.target.id==='jf')submit(e);if(e.target.id==='spf')spSubmit(e);});
setTab(location.hash.slice(1)||'home',false);
window.LGAPP={ics:ms=>ics(ms),get D(){return D;},get R(){return R;}};
load();
})();
