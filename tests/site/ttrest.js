/* 칭호 72 “쉬었음청년”(전설): K/D/A 0/0/0 으로 끝난 판이 있으면(승패 무관, 띄어쓰기 허용), 0/0/1 이나 기록 없는 사람은 없음, 공개 저장본 칭호 목록·카탈로그에 들어가는지. node tests/site/run.js tests/site/ttrest.js */
module.exports=async({page})=>{const assert=require('assert'),N=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오'],J=o=>({j:JSON.stringify(o),u:1}),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}},t=Date.UTC(2027,0,1,12)-9*36e5;
 N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'탑',c:'일반'});});
 fs['games/g1']=J({w:N.slice(0,5),l:N.slice(5),t,m:1,pc:{'바다':'아리'},kda:{'바다':'0/0/0','가람':'0 / 0 / 0','다온':'0/0/1','라온':'4/4/4'}});
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await page.goto('http://kgs.test/');
 await page.waitForFunction(()=>typeof ttGet==='function'&&!SNAPMODE&&OWNER&&games.length===1,null,{timeout:15000});
 const r=await page.evaluate(()=>{TTC=null;const f=n=>ttGet(n).filter(e=>e[0]===72).map(e=>e[1]);const S=ttSnap();return {def:TTD[72],a:f('가람'),b:f('바다'),c:f('다온'),d:f('라온'),sat:ttGet('라온').some(e=>e[0]===46),snap:(S.t['바다']||[]).some(e=>e[0]===72),cat:JSON.stringify(S.c||'').includes('쉬었음청년')};});
 assert.deepEqual(r.def,['쉬었음청년',3,'K/D/A 0/0/0으로 경기 종료 (승패 무관)']);
 assert.deepEqual(r.a,['1/1 승']);assert.deepEqual(r.b,['아리 · 1/1 패']);assert.deepEqual(r.c,[]);assert.deepEqual(r.d,[]);assert(r.sat,'사신은 그대로');
 assert(r.snap,'공개 저장본 칭호');assert(r.cat,'공개 저장본 카탈로그');
 console.log('쉬었음청년 OK',r.a,r.b);};
