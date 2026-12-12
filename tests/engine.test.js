/* node tests/engine.test.js — 대진 생성·순위 계산 확인 */
require('../league/engine.js');const LG=globalThis.LG,assert=require('assert');
const mk=(n,o)=>({teams:Array.from({length:n},(_,i)=>({id:'t'+(i+1),name:'팀'+(i+1),m:[]})),o,res:{},sch:{},lot:{}});
const win=(L,R,id,w,s)=>{const m=R.byId[id];L.res[id]={a:m.A,b:m.B,s:s||[w]};};
const playAll=(L,pick,filter)=>{for(let k=0;k<200;k++){const R=LG.resolve(L);const m=R.M.find(x=>!x.done&&x.A&&x.B&&x.A!=='BYE'&&x.B!=='BYE'&&(!filter||filter(x)));if(!m)return R;
  const w=pick(m);const nd=LG.need(m.bo);L.res[m.id]={a:m.A,b:m.B,s:Array(nd).fill(w)};}throw new Error('loop');};
let ok=0;const t=(name,f)=>{f();ok++;console.log('ok',name);};
// 풀리그 단판: n팀 → n(n-1)/2 경기, 홀수면 라운드마다 한 팀 휴식
for(const n of [3,4,5,6,7,8,9,10,11,12])t('rr1 '+n,()=>{const L=mk(n,{fmt:'rr1'}),R=LG.resolve(L);
  assert.equal(R.M.length,n*(n-1)/2);const seen=new Set(R.M.map(m=>[m.A,m.B].sort().join()));assert.equal(seen.size,n*(n-1)/2);
  const rounds=new Set(R.M.map(m=>m.rd));assert.equal(rounds.size,n%2?n:n-1);
  R.rest.forEach(r=>assert.equal(r.rest.length,n%2));
  // 라운드마다 한 팀이 두 번 나오지 않음
  [...rounds].forEach(rd=>{const ts=R.M.filter(m=>m.rd===rd).flatMap(m=>[m.A,m.B]);assert.equal(new Set(ts).size,ts.length);});});
t('drr 5',()=>{const R=LG.resolve(mk(5,{fmt:'drr'}));assert.equal(R.M.length,20);});
// 순위: 승점(3/0) → 승자승 → 세트득실 → 추첨
t('rank h2h',()=>{const L=mk(3,{fmt:'rr1'});let R=LG.resolve(L);
  // 3팀 모두 1승1패 → 승자승도 동률(순환) → 세트 득실 동률 → 추첨
  const f=(a,b)=>R.M.find(m=>[m.A,m.B].sort().join()===[a,b].sort().join());
  const set=(a,b,w)=>{const m=f(a,b);L.res[m.id]={a:m.A,b:m.B,s:[m.A===w?'a':'b']};};
  set('t1','t2','t1');set('t2','t3','t2');set('t3','t1','t3');L.lot={t1:1,t2:3,t3:2};R=LG.resolve(L);
  assert.deepEqual(R.st.rr.rows.map(r=>r.id),['t2','t3','t1']);assert.equal(R.st.rr.rows[0].why,'추첨');assert.equal(R.champ,'t2');});
t('rank h2h 2-way',()=>{const L=mk(4,{fmt:'rr1'});let R=LG.resolve(L);const f=(a,b)=>R.M.find(m=>[m.A,m.B].sort().join()===[a,b].sort().join());
  const set=(a,b,w)=>{const m=f(a,b);L.res[m.id]={a:m.A,b:m.B,s:[m.A===w?'a':'b']};};
  // t3·t4 둘 다 2승, t4 가 t3 이김
  set('t1','t2','t1');set('t3','t4','t4');set('t1','t3','t3');set('t2','t4','t2');set('t1','t4','t4');set('t2','t3','t3');
  R=LG.resolve(L);const rows=R.st.rr.rows;assert.equal(rows[0].id,'t4');assert.equal(rows[0].why,'승자승');assert.equal(rows[1].id,'t3');assert.equal(rows[0].pts,6);});
t('bo3 points',()=>{const L=mk(3,{fmt:'rr3'});let R=LG.resolve(L);const m=R.M[0];L.res[m.id]={a:m.A,b:m.B,s:['a','b','a']};R=LG.resolve(L);
  const rr=R.st.rr.rows,ra=rr.find(r=>r.id===m.A),rb=rr.find(r=>r.id===m.B);assert.equal(ra.pts,2);assert.equal(rb.pts,1);assert.equal(ra.sw,2);assert.equal(rb.sw,1);
  L.res[m.id]={a:m.A,b:m.B,s:['b','b']};R=LG.resolve(L);assert.equal(R.st.rr.rows.find(r=>r.id===m.B).pts,3);});
t('stale result ignored',()=>{const L=mk(4,{fmt:'se'});let R=LG.resolve(L);const m=R.M[0];L.res[m.id]={a:m.B,b:m.A,s:['a']};R=LG.resolve(L);assert.equal(R.byId[m.id].done,false);assert.equal(R.byId[m.id].stale,true);});
// 싱글 엘리미네이션: 부전승은 시드 상위
for(const n of [3,5,6,7,8,9,12])t('se '+n,()=>{const L=mk(n,{fmt:'se',pbo:1,fbo:1});let R=LG.resolve(L);const P=2**Math.ceil(Math.log2(n));
  const byes=R.M.filter(m=>m.bye);assert.equal(byes.length,P-n);byes.forEach(m=>assert.ok(+m.win.slice(1)<=P-n));
  R=playAll(L,m=>'a');assert.ok(R.champ);const real=R.M.filter(m=>!m.bye);assert.equal(real.length,n-1);});
// 더블 엘리미네이션: 우승 전까지 경기 수 = 2n-2 (리셋 없음)
for(const n of [3,4,5,6,8,11,12])t('de '+n,()=>{const L=mk(n,{fmt:'de',pbo:1,fbo:1});const R=playAll(L,m=>(+m.A.slice(1)<+m.B.slice(1))?'a':'b');
  assert.equal(R.champ,'t1');const real=R.M.filter(m=>!m.bye&&m.A!=='BYE'&&m.B!=='BYE'&&m.done);assert.equal(real.length,2*n-2);
  // 모든 팀은 2패 또는 우승
  const loss={};real.forEach(m=>{loss[m.lose]=(loss[m.lose]||0)+1;});Object.entries(loss).forEach(([k,v])=>assert.ok(v<=2));assert.ok(!loss.t1);});
t('de reset',()=>{const L=mk(4,{fmt:'de',pbo:1,fbo:1,gf2:true});let R=playAll(L,m=>m.id==='gf1'?'b':(+m.A.slice(1)<+m.B.slice(1))?'a':'b');
  assert.equal(R.byId.gf2.off,false);assert.ok(R.byId.gf2.done);assert.equal(R.champ,R.byId.gf2.win);});
// 풀리그 + 플레이오프 4팀: 1-4, 2-3
t('rr_po4',()=>{const L=mk(6,{fmt:'rr_po4',pbo:1,fbo:1});let R=playAll(L,m=>(+m.A.slice(1)<+m.B.slice(1))?'a':'b',m=>m.st==='rr');
  assert.deepEqual(R.st.rr.rows.map(x=>x.id),['t1','t2','t3','t4','t5','t6']);const po=R.M.filter(m=>m.st==='po');
  assert.deepEqual(po.slice(0,2).map(m=>[m.A,m.B]),[['t1','t4'],['t2','t3']]);R=playAll(L,m=>'b');assert.equal(R.champ,R.byId['po2-1'].win);});
t('rr placeholder',()=>{const R=LG.resolve(mk(5,{fmt:'rr_f2'}));const f=R.byId.f1;assert.equal(f.A,null);assert.equal(f.pa,'정규리그 1위');});
t('ladder',()=>{const L=mk(5,{fmt:'ladder',lad:4,pbo:1,fbo:1});let R=playAll(L,m=>(+m.A.slice(1)<+m.B.slice(1))?'a':'b',m=>m.st==='rr');
  assert.deepEqual([R.byId.ld1.A,R.byId.ld1.B],['t4','t3']);R=playAll(L,m=>'a');assert.equal(R.byId.ld2.A,'t4');assert.equal(R.byId.ld2.B,'t2');assert.equal(R.byId.ld3.B,'t1');assert.equal(R.champ,'t4');});
t('groups',()=>{for(const n of [4,6,7,8,9,12]){const L=mk(n,{fmt:'groups',grp:2,adv:2,pbo:1,fbo:1});let R=LG.resolve(L);
  assert.equal(R.X.groups.length,2);assert.equal(R.X.groups.flat().length,n);
  R=playAll(L,m=>(+m.A.slice(1)<+m.B.slice(1))?'a':'b',m=>m.st==='gr');const p=R.M.filter(m=>m.st==='po'&&m.rd===1);
  // 첫 판은 다른 조끼리
  p.forEach(m=>{if(m.bye)return;const ga=R.X.groups.findIndex(g=>g.includes(m.A)),gb=R.X.groups.findIndex(g=>g.includes(m.B));assert.notEqual(ga,gb);});
  R=playAll(L,m=>'a');assert.ok(R.champ);}
  const L=mk(12,{fmt:'groups',grp:4,adv:2,pbo:1,fbo:1});let R=playAll(L,m=>'a',m=>m.st==='gr');R.M.filter(m=>m.st==='po'&&m.rd===1).forEach(m=>{const ga=R.X.groups.findIndex(g=>g.includes(m.A)),gb=R.X.groups.findIndex(g=>g.includes(m.B));assert.notEqual(ga,gb);});
  const L3=mk(9,{fmt:'groups',grp:3,adv:2,pbo:1,fbo:1});R=playAll(L3,m=>'a',m=>m.st==='gr');R.M.filter(m=>m.st==='po'&&m.rd===1&&!m.bye).forEach(m=>{const ga=R.X.groups.findIndex(g=>g.includes(m.A)),gb=R.X.groups.findIndex(g=>g.includes(m.B));assert.notEqual(ga,gb);});});
for(const n of [4,5,7,8,12])t('swiss '+n,()=>{const L=mk(n,{fmt:'swiss',swr:3,bo:1,fbo:1});let R=LG.resolve(L);assert.equal(R.M.filter(m=>m.rd===2&&m.st==='sw'&&m.A).length,0);
  R=playAll(L,m=>(+m.A.slice(1)<+m.B.slice(1))?'a':'b');
  const sw=R.M.filter(m=>m.st==='sw'&&!m.bye);const pairs=sw.map(m=>[m.A,m.B].sort().join());assert.equal(new Set(pairs).size,pairs.length,'재대결 없음');
  if(n%2){const by=R.M.filter(m=>m.bye).map(m=>m.win);assert.equal(new Set(by).size,by.length,'부전승 한 번씩');}
  assert.equal(R.byId.sf.A,R.st.sw.rows[0].id);assert.ok(R.champ);});
t('summary',()=>{const s=LG.summary(mk(5,{fmt:'rr3'}));assert.ok(s.join('\n').includes('2:1 승 2점'));});
console.log('\n모두 통과:',ok);
// 가능 요일·시간
{const A=LG.AV;assert.deepEqual(A.clean(undefined,A.D),[]);assert.deepEqual(A.clean('',A.D),[]);assert.deepEqual(A.clean([6,0,9],A.D),[6,0]);assert.deepEqual(A.clean('21|22',A.H),[21,22]);
 const sat21=Date.UTC(2026,11,19,12,0);/* 토 21시 KST */assert.ok(A.ok({dy:[6],hr:[21]},sat21));assert.ok(!A.ok({dy:[0]},sat21));assert.ok(!A.ok({hr:[22]},sat21));assert.ok(A.ok({},sat21));
 assert.equal(A.txt([6,0],[]),'토일 · 시간 무관');console.log('ok 가능 시간');}
