/* 자동 칭호 빼기(meta/ttx): 주인 화면에서 자동 칭호를 빼고 되돌리기. node tests/site/run.js tests/site/ttx.js */
module.exports=async({page,errs})=>{const assert=require('assert'),N=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오'],J=o=>({j:JSON.stringify(o),u:1}),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'탑',c:'일반'});});fs['games/g1']=J({w:N.slice(0,5),l:N.slice(5),t:Date.now()-864e5,k:0.2,m:1});
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await page.goto('http://kgs.test/');
 await page.waitForFunction(()=>typeof ttGet==='function'&&!SNAPMODE&&OWNER&&ttGet('가람').some(e=>e[0]===0),null,{timeout:15000});
 const has=k=>page.evaluate(k=>ttGet('가람').some(e=>ttKey(e)===k),k);assert.ok(await has('0'));assert.ok(await has('5'),'승리의 맛');
 const box=async()=>page.evaluate(()=>{let d=document.getElementById('ttxt');if(!d){d=document.createElement('div');d.id='ttxt';document.body.appendChild(d);}d.innerHTML=ttAdm('가람');});
 await box();await page.click('#ttxt [data-ttaxdel="0"]');
 assert.ok(!(await has('0')),'첫 발걸음 빠짐');assert.ok(await has('5'),'다른 칭호는 그대로');
 assert.deepEqual(await page.evaluate(()=>TTX),{'가람':['0']});
 await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>JSON.stringify(JSON.parse(localStorage.getItem('fakefs'))['meta/ttx']||'').includes('가람')),'meta/ttx 저장');
 await box();assert.ok(await page.isVisible('#ttxt [data-ttaxundo="0"]'),'뺀 칭호 목록');assert.ok((await page.textContent('#ttxt')).includes('첫 발걸음'));
 /* 운영진이 직접 같은 칭호를 주면 다시 보임 */
 await page.evaluate(()=>{TTCM={'가람':[['첫 발걸음','운영진 지급',0,0]]};TTC=null;});assert.ok(await has('0'),'직접 준 칭호는 안 빠짐');await page.evaluate(()=>{TTCM={};TTC=null;});
 await page.click('#ttxt [data-ttaxundo="0"]');assert.ok(await has('0'),'되돌리기');assert.deepEqual(await page.evaluate(()=>TTX),{});
 console.log('ok 자동 칭호 빼기·되돌리기·직접 준 칭호 유지·meta/ttx 저장 | 오류:',errs.length?errs.join(' / '):'없음');};
