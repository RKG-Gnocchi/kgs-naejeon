/* 사과게임 칭호(사과 농부 63·사과 장인 66·사과의 신 71)가 랭킹(apSnap)과 같은 기록으로 정해지는지: 운영진이 지운 기록·검사 못 통과한 기록은 빠짐. node tests/site/run.js tests/site/apt.js */
module.exports=async({page})=>{const assert=require('assert'),N=['가람','나래','다온'],J=o=>({j:JSON.stringify(o),u:1}),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'탑',c:'일반',g:n+'#KR'+i});});fs['games/g1']=J({w:['가람','나래','다온','a1','a2'],l:['b1','b2','b3','b4','b5'],t:Date.now()-864e5,k:0.2,m:1});
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await page.goto('http://kgs.test/');
 await page.waitForFunction(()=>typeof ttGet==='function'&&!SNAPMODE&&OWNER&&APDEL!==null,null,{timeout:15000});
 const r=await page.evaluate(()=>{const k=new Date(Date.now()+9*36e5),pm=new Date(Date.UTC(k.getUTCFullYear(),k.getUTCMonth()-1,15,3))-9*36e5;
   /* 지난달: 가람 144점(운영진이 지움), 나래 128점, 다온 120점(진행 기록 없음 → 랭킹에서 빠짐) */
   APR=[{n:'가람',g:'kr0',s:144,at:pm,ts:1},{n:'나래',g:'kr1',s:128,at:pm+1000,ts:1},{n:'다온',g:'kr2',s:120,at:pm+2000}];APDEL=['가람|'+pm];TTC=null;
   const ids=n=>ttGet(n).filter(e=>[63,66,71].includes(e[0])).map(e=>e[0]+':'+(e[1]||'')).sort();
   return {rank:apSnap().all.map(x=>x[0]),a:ids('가람'),b:ids('나래'),c:ids('다온')};});
 assert.deepEqual(r.rank,['나래']);assert.deepEqual(r.a,[]);assert.deepEqual(r.c,[]);
 assert(r.b.some(x=>/^71:/.test(x))&&r.b.some(x=>/^66:/.test(x))&&r.b.some(x=>/^63:/.test(x)),JSON.stringify(r.b));
 /* 지운 기록을 되돌리면 다시 1위 */const r2=await page.evaluate(()=>{APDEL=[];TTC=null;return ttGet('가람').filter(e=>e[0]===71).length+'/'+ttGet('나래').filter(e=>e[0]===71).length;});assert.equal(r2,'1/0');
 console.log('사과게임 칭호 = 랭킹 기준 OK',r.b);};
