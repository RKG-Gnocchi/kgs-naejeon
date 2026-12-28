/* 신입 점검: 3전 3승 + 맞라인 우세 → 🔴 +2, 3전 3패(리플 없음) → 🟡 −1. 보정 적용·이대로 두기·팀 짜기 경고. node tests/site/run.js tests/site/nbc.js */
module.exports=async({page,errs})=>{const assert=require('assert'),V=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오'],J=o=>({j:JSON.stringify(o),u:1}),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}},t0=Date.now()-30*864e5;
 V.concat(['새싹','풋내']).forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'미드',c:'일반',a:''});});
 for(let i=0;i<6;i++){const a=V.slice(0,5),b=V.slice(5);fs['games/v'+i]=J({w:i%2?a:b,l:i%2?b:a,t:t0+i*36e5,k:0.1,m:1});}
 const st=(d,g,c)=>({TOTAL_DAMAGE_DEALT_TO_CHAMPIONS:d,GOLD_EARNED:g,MINIONS_KILLED:c,NEUTRAL_MINIONS_KILLED:0,CHAMPIONS_KILLED:8,NUM_DEATHS:2,ASSISTS:6});
 for(let i=0;i<3;i++){const W=['가람','나래','새싹','라온','마루'],L=['바다','사랑','아라','풋내','차오'];
   fs['games/n'+i]=J({w:W,l:L,t:t0+(10+i)*36e5,k:0.1,m:1,ln:{w:W,l:L},st:{'새싹':st(30000,15000,250),'아라':st(15000,10000,180)}});}
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await page.goto('http://kgs.test/');
 await page.waitForFunction(()=>typeof nbcCalc==='function'&&!SNAPMODE&&OWNER&&games.length===9&&pool.length===12,null,{timeout:15000});
 const C=await page.evaluate(()=>nbcCalc());assert.deepEqual(Object.keys(C).sort(),['새싹','풋내'],'신입 둘만(6판 넘은 사람은 제외)');
 assert.equal(C['새싹'].lv,2);assert.equal(C['새싹'].add,2);assert.ok(C['새싹'].ld>0.25);assert.equal(C['새싹'].C,1);
 assert.equal(C['풋내'].lv,1);assert.equal(C['풋내'].add,-1);assert.equal(C['풋내'].ld,null);
 /* 데이터 풀 표 이름 옆 표시 + 기사단원 탭 패널 */
 await page.click('[data-tabbtn="pool"]');await page.waitForSelector('#nbchk:not([hidden]) [data-nbc="app"][data-n="새싹"]');
 assert.ok((await page.textContent('#nbchk')).includes('🔴 새싹'));assert.ok((await page.innerHTML('#pt')).includes('nbc-tag'));
 /* 그 밖에 → 신입 점검 거르기 */
 await page.waitForSelector('#pxf [data-pxf="nb"]');assert.ok((await page.textContent('#pxf [data-pxf="nb"]')).includes('신입 점검 2'));
 await page.click('#pxf [data-pxf="nb"]');const gt=await page.textContent('#pgrid');assert.ok(gt.includes('새싹')&&gt.includes('풋내')&&!gt.includes('가람'),'신입 점검 대상만');
 await page.click('#pxf [data-pxf="nb"]');assert.ok((await page.textContent('#pgrid')).includes('가람'),'끄면 전체');
 /* 팀 짜기: 참가자에 신입이 있으면 경고 */
 await page.evaluate(()=>{rows[0].n='새싹';draw();});assert.ok(await page.evaluate(()=>!document.getElementById('nbwarn').hidden&&document.getElementById('nbwarn').textContent.includes('새싹')));
 /* 보정 적용 → 추가 보정 +2, 경보 사라짐, meta/nbchk 저장 */
 await page.click('[data-nbc="app"][data-n="새싹"]');await page.waitForTimeout(800);
 assert.equal(await page.evaluate(()=>pool.find(p=>p.n==='새싹').a),'2');assert.ok(!(await page.evaluate(()=>nbcOn().some(x=>x.n==='새싹'))));
 assert.ok(await page.evaluate(()=>document.getElementById('nbwarn').hidden),'경고도 사라짐');
 const fsx=await page.evaluate(()=>JSON.parse(localStorage.getItem('fakefs')));assert.ok(JSON.stringify(fsx['meta/nbchk']).includes('새싹'));assert.ok(JSON.stringify(fsx['pool/p10']).includes('\\"a\\":\\"2\\"'),'풀 저장');
 /* 이대로 두기 → 사라지고, 신호가 더 세지면(🔴) 다시 */
 await page.click('[data-nbc="keep"][data-n="풋내"]');assert.ok(!(await page.evaluate(()=>nbcOn().some(x=>x.n==='풋내'))));
 assert.ok(await page.evaluate(()=>{NBCM['풋내'].lv=0;return nbcOn().some(x=>x.n==='풋내');}),'더 센 신호면 다시 뜸');
 assert.ok(await page.evaluate(()=>document.getElementById('nbchk').hidden||!document.getElementById('nbchk').textContent.includes('새싹')));
 console.log('ok 신입 점검: 🔴/🟡 판정·풀 표시·그 밖에 거르기·팀 짜기 경고·보정 적용·이대로 두기 | 오류:',errs.length?errs.join(' / '):'없음');};
