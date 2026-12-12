/* 기사단 리그전 — 대진 생성 · 결과 반영 · 순위 계산 (공개 리그 사이트와 운영진 화면이 같이 씀)
 * 대진은 저장하지 않고 매번 설정(L.o)과 팀 목록(L.teams)에서 다시 만든다(결정적).
 * 결과 L.res[경기ID]={a,b,s:[{w:'a'|'b',...}]} 는 그 경기의 두 팀(a,b)이 지금 대진과 같을 때만 반영한다.
 * 일정 L.sch[경기ID]=시각(ms). */
(function(root){
'use strict';
const FMT={
  rr1:{n:'풀리그 단판',d:'모든 팀이 한 번씩 단판으로 만납니다.'},
  rr3:{n:'풀리그 3판 2선승',d:'모든 팀이 한 번씩 3판 2선승으로 만납니다.'},
  drr:{n:'더블 풀리그',d:'모든 팀이 두 번씩(홈·원정 바꿔) 만납니다.'},
  rr_po4:{n:'풀리그 + 상위 4팀 플레이오프',d:'풀리그 뒤 상위 4팀이 준결승(1위–4위, 2위–3위)과 결승을 치릅니다.'},
  rr_f2:{n:'풀리그 + 상위 2팀 결승',d:'풀리그 뒤 1위와 2위가 결승을 치릅니다.'},
  ladder:{n:'풀리그 + 계단식 플레이오프',d:'풀리그 뒤 아래 순위부터 한 계단씩 올라가며 싸우고, 마지막에 1위와 결승을 치릅니다.'},
  groups:{n:'조별리그 → 토너먼트',d:'조별 풀리그 뒤 조 상위 팀이 토너먼트로 우승을 가립니다.'},
  swiss:{n:'스위스 N라운드 + 결승',d:'같은 성적끼리 만나는 스위스 방식으로 N라운드를 치르고 상위 2팀이 결승을 치릅니다.'},
  se:{n:'싱글 엘리미네이션',d:'지면 바로 탈락하는 토너먼트입니다. 시드가 높은 팀은 부전승을 받을 수 있습니다.'},
  de:{n:'더블 엘리미네이션',d:'두 번 져야 탈락합니다. 승자조에서 지면 패자조로 내려갑니다.'}
};
const TBN={h2h:'승자승',sd:'세트 득실',sw:'세트 다승',w:'승수',lot:'추첨'};
const DEF={fmt:'rr1',bo:1,pbo:3,fbo:3,grp:2,adv:2,swr:0,lad:4,gf2:false,
  pts:{w:3,l:0,w20:3,w21:2,l12:1,l02:0},tb:['h2h','sd','lot']};
function opts(L){const o=Object.assign({},DEF,(L&&L.o)||{});o.pts=Object.assign({},DEF.pts,(L&&L.o&&L.o.pts)||{});
  o.tb=Array.isArray(o.tb)&&o.tb.length?o.tb.filter(x=>TBN[x]):DEF.tb.slice();
  if(o.fmt==='rr1')o.bo=1;if(o.fmt==='rr3')o.bo=3;
  o.bo=[1,3,5].includes(+o.bo)?+o.bo:1;o.pbo=[1,3,5].includes(+o.pbo)?+o.pbo:3;o.fbo=[1,3,5].includes(+o.fbo)?+o.fbo:o.pbo;
  return o;}
const need=bo=>Math.floor(bo/2)+1;
const p2=n=>{let p=1;while(p<n)p*=2;return p;};
function seedOrder(P){let a=[1];while(a.length<P){const m=a.length*2+1,b=[];a.forEach(s=>{b.push(s,m-s);});a=b;}return a;}
const rlabel=(left,fin)=>left<=2?(fin||'결승'):left===4?'준결승':left+'강';

/* ---------- 풀리그(원형 방식). 홀수면 BYE(휴식) ---------- */
function rrPairs(ids){const a=ids.slice();if(a.length%2)a.push(null);const N=a.length,R=[];
  for(let r=0;r<N-1;r++){const ps=[],rest=[];
    for(let i=0;i<N/2;i++){let x=a[i],y=a[N-1-i];if(r%2&&i===0){const t=x;x=y;y=t;}
      if(x===null||y===null)rest.push(x===null?y:x);else ps.push([x,y]);}
    R.push({ps,rest});a.splice(1,0,a.pop());}
  return R;}
function rrBuild(M,ids,o,pre,leg2,extra){const R=rrPairs(ids),out=[];
  const legs=leg2?2:1;
  for(let lg=0;lg<legs;lg++)R.forEach((rd,ri)=>{const rn=lg*R.length+ri+1;
    rd.ps.forEach(([x,y])=>{const a=lg?y:x,b=lg?x:y;
      M.push(Object.assign({id:pre+(lg+1)+'-'+[a,b].sort().join('-'),st:pre==='rr'?'rr':'gr',rd:rn,rl:rn+'라운드',a:{t:a},b:{t:b},bo:o.bo},extra||{}));});
    out.push({rd:rn,rest:rd.rest,extra});});
  return out;}

/* ---------- 토너먼트(싱글). ent: 시드 순서의 출전 팀 출처 목록 ---------- */
function seBuild(M,ent,o,pre,st,fin){const n=ent.length,P=p2(n),ord=seedOrder(P),K=Math.log2(P);let prev=[];
  for(let r=1;r<=K;r++){const cnt=P>>r,cur=[],left=P>>(r-1);
    for(let i=0;i<cnt;i++){const id=pre+r+'-'+(i+1);let a,b;
      if(r===1){const s1=ord[2*i],s2=ord[2*i+1];a=s1<=n?ent[s1-1]:{bye:1};b=s2<=n?ent[s2-1]:{bye:1};}
      else{a={w:prev[2*i]};b={w:prev[2*i+1]};}
      M.push({id,st,rd:r,rl:rlabel(left,fin),a,b,bo:r===K?o.fbo:o.pbo});cur.push(id);}
    prev=cur;}
  return prev[0];}
/* ---------- 더블 엘리미네이션 ---------- */
function deBuild(M,ent,o){const n=ent.length,P=p2(n),K=Math.log2(P),W=[];
  const ord=seedOrder(P);
  for(let r=1;r<=K;r++){const cnt=P>>r,cur=[];
    for(let i=0;i<cnt;i++){const id='wb'+r+'-'+(i+1);let a,b;
      if(r===1){const s1=ord[2*i],s2=ord[2*i+1];a=s1<=n?ent[s1-1]:{bye:1};b=s2<=n?ent[s2-1]:{bye:1};}
      else{a={w:W[r-2][2*i]};b={w:W[r-2][2*i+1]};}
      M.push({id,st:'wb',rd:r,rl:'승자조 '+(r===K?'결승':rlabel(P>>(r-1))),a,b,bo:o.pbo});cur.push(id);}
    W.push(cur);}
  let lb=[];const LR=2*(K-1);
  for(let r=1;r<=LR;r++){const cur=[];
    if(r===1){for(let i=0;i<P/4;i++){const id='lb1-'+(i+1);M.push({id,st:'lb',rd:1,a:{l:W[0][2*i]},b:{l:W[0][2*i+1]},bo:o.pbo});cur.push(id);}}
    else if(r%2===0){const j=r/2,wl=W[j],c=wl.length;
      for(let i=0;i<c;i++){const id='lb'+r+'-'+(i+1),k=j%2?c-1-i:i;M.push({id,st:'lb',rd:r,a:{w:lb[i]},b:{l:wl[k]},bo:o.pbo});cur.push(id);}}
    else{for(let i=0;i<lb.length/2;i++){const id='lb'+r+'-'+(i+1);M.push({id,st:'lb',rd:r,a:{w:lb[2*i]},b:{w:lb[2*i+1]},bo:o.pbo});cur.push(id);}}
    lb=cur;}
  M.filter(m=>m.st==='lb').forEach(m=>{m.rl='패자조 '+(m.rd===LR?'결승':m.rd+'라운드');});
  const wf=W[K-1][0],lf=lb[0];
  M.push({id:'gf1',st:'gf',rd:1,rl:'결승',a:{w:wf},b:lf?{w:lf}:{l:wf},bo:o.fbo});
  if(o.gf2)M.push({id:'gf2',st:'gf',rd:2,rl:'결승 리셋',a:{w:'gf1'},b:{l:'gf1'},bo:o.fbo,cond:'gf2'});}

/* ---------- 대진 구조 ---------- */
function structure(L,o){const T=(L.teams||[]).map(t=>t.id),n=T.length,M=[],rest=[],X={T,n};
  if(n<2)return {M,rest,X};
  const f=o.fmt;
  if(['rr1','rr3','drr','rr_po4','rr_f2','ladder'].includes(f)){
    rest.push(...rrBuild(M,T,o,'rr',f==='drr'));X.rr=true;
    if(f==='rr_po4'&&n>=4){X.po=true;seBuild(M,[1,2,3,4].map(k=>({sd:'rr',k})),o,'po','po');}
    if(f==='rr_f2'){X.po=true;M.push({id:'f1',st:'po',rd:1,rl:'결승',a:{sd:'rr',k:1},b:{sd:'rr',k:2},bo:o.fbo});}
    if(f==='ladder'){const K=Math.max(2,Math.min(+o.lad||4,n));X.po=true;let prev=null;
      for(let i=1;i<K;i++){const id='ld'+i,fin=i===K-1;
        M.push({id,st:'po',rd:i,rl:fin?'결승':K-i===2?'플레이오프':(i===1?'준플레이오프':'계단 '+i+'단계'),a:prev?{w:prev}:{sd:'rr',k:K},b:{sd:'rr',k:K-i},bo:fin?o.fbo:o.pbo});prev=id;}}
  }else if(f==='groups'){const G=Math.max(2,Math.min(+o.grp||2,Math.floor(n/2))),A=Math.max(1,Math.min(+o.adv||2,2)),gs=Array.from({length:G},()=>[]);
    T.forEach((id,i)=>{const r=Math.floor(i/G),c=i%G;gs[r%2?G-1-c:c].push(id);});X.groups=gs;X.G=G;X.A=A;
    gs.forEach((g,gi)=>rest.push(...rrBuild(M,g,o,'g'+(gi+1)+'-',false,{grp:gi})));
    M.forEach(m=>{m.st='gr';m.rl=String.fromCharCode(65+m.grp)+'조 '+m.rd+'라운드';});
    const ent=[];for(let k=1;k<=A;k++){const idx=gs.map((_,i)=>i);if(k===2&&G%2)idx.reverse();idx.forEach(g=>ent.push({gs:g,k}));}
    if(ent.length>=2){X.po=true;seBuild(M,ent,o,'po','po');}
  }else if(f==='swiss'){const R=Math.max(1,Math.min(+o.swr||Math.ceil(Math.log2(n)),n-1));X.swiss=R;X.po=true;
    M.push({id:'sf',st:'po',rd:1,rl:'결승',a:{sd:'sw',k:1},b:{sd:'sw',k:2},bo:o.fbo});
  }else if(f==='se'){seBuild(M,T.map(t=>({t})),o,'se','se');}
  else if(f==='de'){deBuild(M,T.map(t=>({t})),o);}
  return {M,rest,X};}

/* ---------- 결과 · 순위 ---------- */
function setsOf(L,m,A,B){const r=L.res&&L.res[m.id];if(!r||r.a!==A||r.b!==B)return null;
  let wa=0,wb=0;const nd=need(m.bo),s=[];
  for(const x of (r.s||[])){if(wa>=nd||wb>=nd)break;const w=x&&(x.w||x);if(w==='a')wa++;else if(w==='b')wb++;else continue;s.push(x);}
  return {wa,wb,s,done:wa>=nd||wb>=nd};}
function table(L,o,ids,ms,swiss){const P=o.pts,row={};ids.forEach(id=>{row[id]={id,p:0,w:0,l:0,sw:0,sl:0,pts:0,by:0};});
  ms.forEach(m=>{if(!m.done)return;
    if(m.bye){const r=row[m.win];if(r&&swiss){r.w++;r.pts+=1;r.by++;}return;}
    const a=row[m.A],b=row[m.B];if(!a||!b)return;const aw=m.win===m.A,W=aw?a:b,Lr=aw?b:a,ws=aw?m.wa:m.wb,ls=aw?m.wb:m.wa;
    a.p++;b.p++;W.w++;Lr.l++;a.sw+=m.wa;a.sl+=m.wb;b.sw+=m.wb;b.sl+=m.wa;
    if(swiss){W.pts+=1;}else if(m.bo===1){W.pts+=+P.w||0;Lr.pts+=+P.l||0;}
    else if(ls===0){W.pts+=+P.w20||0;Lr.pts+=+P.l02||0;}else{W.pts+=+P.w21||0;Lr.pts+=+P.l12||0;}});
  return row;}
function rank(L,o,ids,ms,swiss){const row=table(L,o,ids,ms,swiss),seed={};(L.teams||[]).forEach((t,i)=>{seed[t.id]=i;});const lot=L.lot||{};
  const val=(c,id,grp)=>{const r=row[id];
    if(c==='h2h'){const g=new Set(grp);let v=0;const sub=table(L,o,grp,ms.filter(m=>!m.bye&&g.has(m.A)&&g.has(m.B)),swiss);return sub[id].pts*1000+(sub[id].sw-sub[id].sl);}
    if(c==='sd')return r.sw-r.sl;if(c==='sw')return r.sw;if(c==='w')return r.w;if(c==='lot')return +lot[id]||0;return 0;};
  const out=[];
  const split=(grp,ci,why)=>{if(grp.length===1||ci>=o.tb.length){grp.sort((a,b)=>seed[a]-seed[b]).forEach(id=>out.push({id,why:grp.length>1?'시드':why}));return;}
    const c=o.tb[ci],v={};grp.forEach(id=>{v[id]=val(c,id,grp);});
    const s=grp.slice().sort((a,b)=>v[b]-v[a]);let i=0;
    while(i<s.length){let j=i;while(j+1<s.length&&v[s[j+1]]===v[s[i]])j++;const sub=s.slice(i,j+1);
      split(sub,ci+1,sub.length===1&&s.length>1?TBN[c]:why);i=j+1;}};
  const byP=ids.slice().sort((a,b)=>row[b].pts-row[a].pts);let i=0;
  while(i<byP.length){let j=i;while(j+1<byP.length&&row[byP[j+1]].pts===row[byP[i]].pts)j++;split(byP.slice(i,j+1),0,'');i=j+1;}
  return out.map((x,k)=>Object.assign({rk:k+1,why:x.why},row[x.id]));}

/* ---------- 스위스 짝짓기(같은 성적끼리, 재대결 피하기, 홀수면 아래 순위부터 부전승) ---------- */
function swissPair(order,met,byes){let list=order.slice(),bye=null;
  if(list.length%2){for(let i=list.length-1;i>=0;i--)if(!byes.has(list[i])){bye=list[i];break;}if(bye===null)bye=list[list.length-1];list=list.filter(x=>x!==bye);}
  const met2=(a,b)=>met.has(a+'|'+b)||met.has(b+'|'+a);
  const go=rem=>{if(!rem.length)return [];const a=rem[0];
    for(let k=1;k<rem.length;k++){if(met2(a,rem[k]))continue;const r=go(rem.slice(1,k).concat(rem.slice(k+1)));if(r)return [[a,rem[k]]].concat(r);}
    return null;};
  let ps=list.length<=16?go(list):null;
  if(!ps){ps=[];for(let i=0;i<list.length;i+=2)ps.push([list[i],list[i+1]]);}
  return {ps,bye};}

function resolve(L){const o=opts(L),S=structure(L,o),M=S.M,X=S.X,byId={},TN={};(L.teams||[]).forEach(t=>{TN[t.id]=t;});
  const out=[],st={};let rrDone=null;
  const stageRank=(key)=>{if(st[key])return st[key];
    if(key==='rr'){const ms=out.filter(m=>m.st==='rr');const ok=ms.every(m=>m.done);st.rr={ok,rows:rank(L,o,X.T,ms,false)};return st.rr;}
    if(key==='sw'){const ms=out.filter(m=>m.st==='sw');const ok=ms.length>0&&ms.every(m=>m.done);st.sw={ok,rows:rank(L,o,X.T,ms,true)};return st.sw;}
    if(key.startsWith('g')){const g=+key.slice(1),ids=X.groups[g],ms=out.filter(m=>m.st==='gr'&&m.grp===g);const ok=ms.every(m=>m.done);st[key]={ok,rows:rank(L,o,ids,ms,false)};return st[key];}
    return {ok:false,rows:[]};};
  const nm=id=>id==='BYE'?'부전승':TN[id]?TN[id].name:'?';
  const src=s=>{if(!s)return {v:null,ph:'미정'};
    if(s.t)return {v:s.t};if(s.bye)return {v:'BYE',ph:'BYE'};
    if(s.w||s.l){const m=byId[s.w||s.l];const lb=m?(m.rl||m.id):'';if(!m||!m.done)return {v:null,ph:lb+(s.w?' 승자':' 패자')};return {v:s.w?m.win:m.lose};}
    if(s.sd){const r=stageRank(s.sd);const ph=(s.sd==='sw'?'스위스 ':'정규리그 ')+s.k+'위';if(!r.ok)return {v:null,ph};const x=r.rows[s.k-1];return x?{v:x.id,ph}:{v:'BYE',ph};}
    if(s.gs!==undefined){const r=stageRank('g'+s.gs);const ph=String.fromCharCode(65+s.gs)+'조 '+s.k+'위';if(!r.ok)return {v:null,ph};const x=r.rows[s.k-1];return x?{v:x.id,ph}:{v:'BYE',ph};}
    return {v:null,ph:'미정'};};
  const add=m=>{const a=src(m.a),b=src(m.b),A=a.v,B=b.v,x=Object.assign({},m,{A,B,pa:a.ph||'',pb:b.ph||'',at:(L.sch&&+L.sch[m.id])||0,wa:0,wb:0,s:[],done:false,win:null,lose:null});
    if(A==='BYE'||B==='BYE'){if(A&&B){x.bye=true;x.done=true;x.win=A==='BYE'?B:A;x.lose='BYE';}}
    else if(A&&B){const r=setsOf(L,m,A,B);if(r){x.wa=r.wa;x.wb=r.wb;x.s=r.s;x.done=r.done;if(r.done){x.win=r.wa>r.wb?A:B;x.lose=r.wa>r.wb?B:A;}}
      x.stale=!!(L.res&&L.res[m.id]&&!r);}
    if(m.cond==='gf2'){const g=byId.gf1;x.off=!(g&&g.done&&g.win===g.B);}
    byId[m.id]=x;out.push(x);return x;};
  /* 스위스는 앞 라운드가 끝나야 다음 라운드 짝이 정해짐 */
  if(X.swiss){const T=X.T,met=new Set(),byes=new Set();
    for(let r=1;r<=X.swiss;r++){let ps,bye=null;const ms=out.filter(m=>m.st==='sw'),ok=ms.every(m=>m.done);
      if(r===1){let U=T.slice();if(U.length%2){bye=U.pop();}const h=U.length/2;ps=[];
        for(let i=0;i<h;i++)ps.push([U[i],U[h+i]]);}
      else if(ok){const rows=rank(L,o,T,ms,true).map(x=>x.id);const p=swissPair(rows,met,byes);ps=p.ps;bye=p.bye;}
      else{ps=Array.from({length:Math.floor(T.length/2)},()=>[null,null]);bye=T.length%2?undefined:null;}
      ps.forEach(([a,b],i)=>{const m=add({id:'sw'+r+'-'+(i+1),st:'sw',rd:r,rl:r+'라운드',a:a?{t:a}:{},b:b?{t:b}:{},bo:o.bo});
        if(!a){m.pa=m.pb=(r-1)+'라운드 결과 뒤 결정';}if(a&&b)met.add(a+'|'+b);});
      if(bye){byes.add(bye);add({id:'sw'+r+'-by',st:'sw',rd:r,rl:r+'라운드',a:{t:bye},b:{bye:1},bo:o.bo});}}}
  M.forEach(add);
  const keys=[];if(X.rr)keys.push('rr');if(X.groups)X.groups.forEach((_,g)=>keys.push('g'+g));if(X.swiss)keys.push('sw');keys.forEach(stageRank);
  const live=out.filter(m=>!m.off);
  const last=live.filter(m=>m.st==='po'||m.st==='se'||m.st==='gf').slice(-1)[0];
  let champ=null;
  if(last){if(last.done)champ=last.win;if(last.id==='gf1'&&byId.gf2&&!byId.gf2.off)champ=byId.gf2.done?byId.gf2.win:null;}
  else if(st.rr&&st.rr.ok&&live.some(m=>m.st==='rr'))champ=st.rr.rows[0]&&st.rr.rows[0].id;
  return {o,M:live,all:out,st,X,rest:S.rest,champ,nm,byId};}

/* 규칙 자동 요약(공개 사이트 "규칙"과 운영진 미리보기) */
function summary(L){const o=opts(L),n=(L.teams||[]).length,f=FMT[o.fmt]||FMT.rr1,P=o.pts,out=[],bo=b=>b===1?'단판':b===3?'3판 2선승':'5판 3선승';
  out.push('방식: '+f.n+' — '+f.d);out.push('참가 팀: '+n+'팀'+(n%2&&['rr1','rr3','drr','rr_po4','rr_f2','ladder','groups'].includes(o.fmt)?' (홀수라 라운드마다 한 팀씩 쉽니다)':''));
  const rrish=['rr1','rr3','drr','rr_po4','rr_f2','ladder','groups','swiss'].includes(o.fmt);
  if(rrish)out.push((o.fmt==='swiss'?'스위스 라운드: ':o.fmt==='groups'?'조별리그: ':'리그 경기: ')+bo(o.bo));
  if(o.fmt==='groups')out.push('조 편성: '+Math.max(2,Math.min(+o.grp||2,Math.floor(n/2)))+'개 조, 조 상위 '+Math.max(1,Math.min(+o.adv||2,2))+'팀 토너먼트 진출');
  if(o.fmt==='swiss')out.push('스위스 '+Math.max(1,Math.min(+o.swr||Math.ceil(Math.log2(Math.max(2,n))),n-1))+'라운드 뒤 상위 2팀 결승. 같은 승수끼리 만나고 다시 만난 팀은 피합니다. 홀수면 부전승(1승)');
  if(o.fmt==='ladder')out.push('계단식: 정규 '+Math.max(2,Math.min(+o.lad||4,n))+'위부터 아래 순위끼리 먼저 붙고, 이긴 팀이 다음 순위와 붙습니다');
  if(['rr_po4','rr_f2','ladder','groups','se','de'].includes(o.fmt))out.push('토너먼트 경기: '+bo(o.pbo)+' · 결승: '+bo(o.fbo));
  if(o.fmt==='swiss'||o.fmt==='rr_f2')out.push('결승: '+bo(o.fbo));
  if(o.fmt==='se'||o.fmt==='de'){const Pn=p2(n);if(Pn>n)out.push('부전승: 시드 상위 '+(Pn-n)+'팀은 1라운드를 쉽니다');}
  if(o.fmt==='de')out.push('결승: 승자조 우승팀 대 패자조 우승팀'+(o.gf2?' (패자조 팀이 이기면 한 번 더: 결승 리셋)':''));
  if(rrish&&o.fmt!=='swiss'){const b=o.bo===1?'승 '+P.w+'점 · 패 '+P.l+'점':(o.bo===3?'2:0':'3:0·3:1')+' 승 '+P.w20+'점 · '+(o.bo===3?'2:1':'3:2')+' 승 '+P.w21+'점 · '+(o.bo===3?'1:2':'2:3')+' 패 '+P.l12+'점 · '+(o.bo===3?'0:2':'0:3·1:3')+' 패 '+P.l02+'점';out.push('승점: '+b);}
  if(rrish)out.push('동점 처리: '+o.tb.map(x=>TBN[x]).join(' → ')+(o.tb.includes('lot')?'':' → 시드'));
  return out;}

/* 신청 가능 요일·시간대(한국 시간). dy: 요일(0=일…6=토), hr: 시작 시각(시). 비어 있으면 '상관없음' */
const AV={D:[[1,'월'],[2,'화'],[3,'수'],[4,'목'],[5,'금'],[6,'토'],[0,'일']],H:[[18,'18시'],[19,'19시'],[20,'20시'],[21,'21시'],[22,'22시'],[23,'23시']]};
AV.clean=(a,ok)=>[...new Set((Array.isArray(a)?a:String(a==null?'':a).split('|')).filter(x=>x!==''&&x!=null).map(Number).filter(x=>ok.some(o=>o[0]===x)))];
AV.txt=(dy,hr)=>{const d=AV.clean(dy,AV.D),h=AV.clean(hr,AV.H);return (d.length&&d.length<7?AV.D.filter(o=>d.includes(o[0])).map(o=>o[1]).join(''):'요일 무관')+' · '+(h.length&&h.length<AV.H.length?h.sort((a,b)=>a-b).map(x=>x+'시').join('·'):'시간 무관');};
/* ms(시각)에 가능한가: 요일과 시작 시각이 맞으면(시간대는 그 시각이 속한 한 시간) */
AV.ok=(p,ms)=>{const d=new Date(+ms+9*36e5),dy=AV.clean(p&&p.dy,AV.D),hr=AV.clean(p&&p.hr,AV.H);return (!dy.length||dy.includes(d.getUTCDay()))&&(!hr.length||hr.includes(d.getUTCHours()));};
root.LG={AV,FMT,TBN,DEF,opts,resolve,summary,seedOrder,rrPairs,swissPair,need};
})(typeof window!=='undefined'?window:globalThis);
