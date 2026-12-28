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
 await page.click('[data-tabbtn="pool"]');await page.evaluate(()=>setPV('card'));assert.ok(!(await page.isVisible('#nbchk')),'명단 화면에서는 안 뜸');
 assert.equal((await page.textContent('#pvnb')).trim(),'신입 점검 2');assert.ok(!(await page.isVisible('#pttf')));
 await page.click('[data-pv="nb"]');await page.waitForSelector('#nbchk [data-nbcadj="a"][data-v="1"][data-n="새싹"]',{state:'visible'});assert.ok(!(await page.isVisible('#pgrid')),'탭에선 명단 숨김');
 assert.ok((await page.textContent('#nbchk')).includes('🔴 새싹'));assert.ok((await page.innerHTML('#pt')).includes('nbc-tag'));
 await page.evaluate(()=>setPV('card'));
 /* 그 밖에 → 신입 점검 거르기 */
 await page.waitForSelector('#pxf [data-pxf="nb"]');assert.ok((await page.textContent('#pxf [data-pxf="nb"]')).includes('신입 점검 2'));
 await page.click('#pxf [data-pxf="nb"]');const gt=await page.textContent('#pgrid');assert.ok(gt.includes('새싹')&&gt.includes('풋내')&&!gt.includes('가람'),'신입 점검 대상만');
 /* 거른 명단에서 바로 조정 */
 const G='#pgrid [data-n="풋내"]';await page.click(G+'[data-nbcadj="a"][data-v="1"]');await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>pool.find(p=>p.n==='풋내').a),'1');assert.ok((await page.textContent('#pgrid')).includes('조정함'));
 await page.click(G+'[data-nbcadj="a"][data-v="-1"]');await page.waitForTimeout(200);assert.equal(await page.evaluate(()=>pool.find(p=>p.n==='풋내').a),'0');
 await page.click(G+'[data-nbc="keep"]');await page.waitForTimeout(200);assert.ok(!(await page.textContent('#pgrid')).includes('풋내'),'처리하면 명단에서 빠짐');
 await page.evaluate(()=>{const m={...NBCM};delete m['풋내'];NBCM=m;DB.doc('meta/nbchk').set({m});nbcAll();});await page.waitForTimeout(200);
 for(const w of [1200,390]){await page.setViewportSize({width:w,height:850});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+w);if(process.env.SHOT)await page.screenshot({path:process.env.SHOT+w+'.png'});}
 await page.setViewportSize({width:1280,height:720});
 await page.click('#pxf [data-pxf="nb"]');assert.ok((await page.textContent('#pgrid')).includes('가람'),'끄면 전체');assert.equal(await page.locator('#pgrid [data-nbcadj]').count(),0,'끄면 버튼 없음');
 /* 팀 짜기: 참가자에 신입이 있으면 경고 */
 await page.evaluate(()=>{rows[0].n='새싹';draw();});assert.ok(await page.evaluate(()=>!document.getElementById('nbwarn').hidden&&document.getElementById('nbwarn').textContent.includes('새싹')));
 /* 티어 한 단계 */
 assert.deepEqual(await page.evaluate(()=>[nbcTier('에메랄드3',1),nbcTier('에메랄드1',1),nbcTier('플래4',-1),nbcTier('다이아1',1),nbcTier('마스터 300',1),nbcTier('마스터 0',-1),nbcTier('아이언4',-1),nbcTier('골드',1)]),['에메랄드2','다이아4','골드1','마스터 0','마스터 400','다이아1','','골드3']);
 /* 보정 +1 두 번·−1 한 번, 티어 +1단계 → 경보는 그대로(조정함), 이대로 두기로 마무리 */
 await page.evaluate(()=>setPV('nb'));
 for(const v of ['1','1','-1','1']){await page.click('[data-nbcadj="a"][data-v="'+v+'"][data-n="새싹"]');}
 await page.click('[data-nbcadj="t"][data-v="1"][data-n="새싹"]');await page.waitForTimeout(800);
 assert.deepEqual(await page.evaluate(()=>{const p=pool.find(p=>p.n==='새싹');return [p.a,p.t];}),['2','플래티넘4']);
 assert.ok((await page.textContent('#nbchk')).includes('조정함'),'조정 뒤에도 보임');assert.ok(await page.evaluate(()=>nbcOn().some(x=>x.n==='새싹')));
 await page.click('[data-nbc="keep"][data-n="새싹"]');assert.ok(!(await page.evaluate(()=>nbcOn().some(x=>x.n==='새싹'))));
 assert.ok(await page.evaluate(()=>document.getElementById('nbwarn').hidden),'경고도 사라짐');
 const fsx=await page.evaluate(()=>JSON.parse(localStorage.getItem('fakefs'))),nb=JSON.parse(fsx['meta/nbchk'].j).m['새싹'];assert.equal(nb.st,'keep');assert.equal(nb.add,2);assert.equal(nb.tt,'플래티넘4');assert.equal(nb.tf,'골드1');
 assert.ok(JSON.stringify(fsx['pool/p10']).includes('\\"a\\":\\"2\\"'),'풀 저장');
 /* 이대로 두기 → 사라지고, 신호가 더 세지면(🔴) 다시 */
 await page.click('[data-nbc="keep"][data-n="풋내"]');assert.ok(!(await page.evaluate(()=>nbcOn().some(x=>x.n==='풋내'))));
 assert.ok(await page.evaluate(()=>{NBCM['풋내'].lv=0;return nbcOn().some(x=>x.n==='풋내');}),'더 센 신호면 다시 뜸');
 await page.evaluate(()=>setPV('nb'));const tx=await page.textContent('#nbchk');assert.ok(tx.includes('처리한 사람 2명'),'처리 목록');
 await page.click('#nbchk summary');await page.click('[data-nbcun="풋내"]');assert.ok(await page.evaluate(()=>!NBCM['풋내']&&nbcOn().some(x=>x.n==='풋내')),'다시 보기');
 console.log('ok 신입 점검: 🔴/🟡 판정·신입 점검 탭·처리 목록·다시 보기·풀 표시·그 밖에 거르기·팀 짜기 경고·보정 적용·이대로 두기 | 오류:',errs.length?errs.join(' / '):'없음');};
