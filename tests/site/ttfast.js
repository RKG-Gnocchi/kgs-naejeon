/* 칭호 73 “단식”(영웅): 원딜(라인 기록 4번째 칸)로 킬 0개인 채 끝난 판(승패 무관, 띄어쓰기 허용). 다른 라인 0킬·라인 기록 없는 판·킬 있는 원딜은 없음. node tests/site/run.js tests/site/ttfast.js */
module.exports=async({page})=>{const assert=require('assert'),N=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오'],J=o=>({j:JSON.stringify(o),u:1}),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}},t=Date.UTC(2027,0,2,12)-9*36e5;
 N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'탑',c:'일반'});});
 const W=N.slice(0,5),L=N.slice(5);
 fs['games/g1']=J({w:W,l:L,t,m:1,ln:{w:W,l:L},pc:{'라온':'진'},kda:{'라온':'0/3/8','자람':'2/0/0','마루':'0/2/10'}});            // 이긴 원딜 라온 0킬 → 받음, 진 원딜 자람 2킬 → 없음, 서폿 마루 0킬 → 없음
 fs['games/g2']=J({w:L,l:W,t:t+36e5,m:1,ln:{w:L,l:W},kda:{'라온':'0 / 0 / 5','자람':'0/1/1'}});                                  // 진 원딜 라온 0킬(띄어쓰기) → 두 번째라 칭호는 그대로 하나, 이긴 원딜 자람 0킬 → 받음
 fs['games/g3']=J({w:W,l:L,t:t+72e5,m:1,kda:{'바다':'0/4/4'}});                                                                  // 라인 기록 없음 → 없음
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await page.goto('http://kgs.test/');
 await page.waitForFunction(()=>typeof ttGet==='function'&&!SNAPMODE&&OWNER&&games.length===3,null,{timeout:15000});
 const r=await page.evaluate(()=>{TTC=null;const f=n=>ttGet(n).filter(e=>e[0]===73).map(e=>e[1]).sort();const S=ttSnap();
   return {def:TTD[73],old:TTD[72][0],a:f('라온'),b:f('자람'),c:f('마루'),d:f('바다'),snap:(S.t['라온']||[]).some(e=>e[0]===73),cat:JSON.stringify(S.c||'').includes('단식')};});
 assert.deepEqual(r.def,['단식',2,'원딜로 킬 0개인 채 경기 종료 (승패 무관, 라인 기록이 있는 판)']);assert.equal(r.old,'쉬었음청년');
 assert.deepEqual(r.a,['진 · 0/3/8 · 1/2 승'],'여러 번이어도 칭호는 하나, 설명은 처음 판');assert.deepEqual(r.b,['0/1/1 · 1/2 승']);assert.deepEqual(r.c,[]);assert.deepEqual(r.d,[]);
 assert(r.snap,'공개 저장본 칭호');assert(r.cat,'공개 저장본 카탈로그');
 console.log('단식 OK',r.a,r.b);};
