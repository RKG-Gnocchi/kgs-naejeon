/* 신청 목록 시간 보드: 시간마다 칸, 인원(상관없음 포함)·한 판 가능·라인별 인원·점선(상관없음), 칼바람 칸, 너비별 넘침·어두운 화면. node tests/site/run.js tests/site/sutb.js */
const assert=require('assert');
const N=[['새벽기사','에메랄드2','탑'],['모닥불','플래티넘1','정글'],['유리검','다이아몬드4','미드'],['은방패','골드1','원딜'],['달빛수호','에메랄드4','서폿'],['붉은망토','다이아몬드3','탑'],['철갑토끼','에메랄드1','정글'],['바람개비','플래티넘2','미드'],['느린화살','에메랄드3','원딜'],['별사탕','골드2','서폿'],['깍두기','플래티넘3','탑|정글'],['솜사탕','골드3','서폿'],['아주아주긴이름을가진사람','다이아몬드2','전라인']];
module.exports=async({page,ctx,errs,out})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),now=Date.now(),F={'cfg/roles':{owner:['o@x.com'],editors:[]},'sgmeta/info':J({ev:'e'+(now-36e5).toString(36),title:'',open:true,at:now-36e5})};
 await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},F);
 const o=await ctx.newPage();o.on('pageerror',e=>errs.push('운영진 '+e.message));await o.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await o.goto(U);await o.waitForFunction(()=>window.__FS['pub/snap'],null,{timeout:20000});const SN=JSON.parse(await o.evaluate(()=>__FS['pub/snap'].j));await o.close();
 const A='any',H=['21',A,'21|22','20|21','20|21',A,'21','22|23','23','21|22','21','22','19|20'];
 const sl=N.map((x,i)=>({n:x[0],q:i===0?x[0]:'',l:x[2],t:x[1],h:H[i],m:'3',p:'y',f:i===2?1:0})).concat([{map:'aram',n:'칼바람왕',q:'',l:'',t:'',h:'22',m:A,p:A,f:0},{map:'aram',n:'눈사람',q:'',l:'',t:'',h:A,m:A,p:A,f:0}]);
 await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:JSON.stringify(Object.assign({},SN,{sl}))}}})}));
 await page.evaluate(()=>{__FS={};localStorage.clear();});
 for(const [w,th] of [[1200,'light'],[768,'light'],[390,'light'],[360,'dark']]){
  await page.setViewportSize({width:w,height:900});await page.evaluate(t=>{localStorage.clear();localStorage.setItem('kgs-theme',t);},th);await page.goto('about:blank');await page.goto(U);await page.waitForSelector('.hx-tb');
  const R=await page.evaluate(()=>[...document.querySelectorAll('.hx-tb')].map(b=>[...b.querySelectorAll('.hx-tc')].map(c=>({h:c.dataset.h,on:c.classList.contains('on'),n:c.querySelector('header span').textContent,fx:[...c.querySelectorAll('.hx-tcp li b')].map(x=>x.textContent),an:[...c.parentNode.previousElementSibling.matches('.hx-tany')?c.parentNode.previousElementSibling.querySelectorAll('.hx-pc b'):[]].map(x=>x.textContent),ny:(c.querySelector('.hx-tny')||{}).textContent||'',lo:[...c.querySelectorAll('.hx-tln .lo')].map(x=>x.textContent),ln:c.querySelector('.hx-tln')?c.querySelector('.hx-tln').textContent:'',al:(c.querySelector('.hx-tall2')||{}).textContent||''}))));
  assert.equal(R.length,2,'협곡·칼바람');const sr=R[0];
  /* 손 계산: 상관없음 2명(모닥불·붉은망토) */
  const cnt=h=>H.filter(x=>x===A||x.split('|').includes(h)).length,HS=['19','20','21','22','23'];
  /* 기타 시간(오후 7시)은 누군가 골랐을 때만 칸이 생김. 칸 이름에 오후 */assert.deepEqual(sr.map(c=>c.h),HS);assert.deepEqual(await page.evaluate(()=>[...document.querySelector('.hx-tb').querySelectorAll('header b')].map(x=>x.textContent)),['오후 7시','오후 8시','오후 9시','오후 10시','오후 11시']);assert.equal(R[1].length,4,'칼바람은 기본 네 칸');
  assert.deepEqual(sr.map(c=>c.n),HS.map(h=>cnt(h)+' / 10명'));
  assert.deepEqual(sr.map(c=>c.on),HS.map(h=>cnt(h)>=10));sr.shift();
  assert.deepEqual(sr[0].an,['모닥불','붉은망토']);assert(!sr.some(c=>c.fx.includes('모닥불')),'상관없음은 칸에 안 나옴');assert(sr.every(c=>c.ny==='+ 상관없음 2명'));
  assert.deepEqual(sr[1].fx,N.filter((x,i)=>H[i]!==A&&H[i].split('|').includes('21')).map(x=>x[0]));
  /* 전라인은 라인 숫자에 넣지 않고 따로(오후 7·8시에만 전라인 1명) */assert.deepEqual(sr.map(c=>c.al),['+ 전라인 1명','','','']);const m=/탑(\d+)정글(\d+)미드(\d+)원딜(\d+)서폿(\d+)/.exec(sr[1].ln);assert(m,sr[1].ln);
  assert.equal(R[1][2].n,'2 / 10명');assert.equal(R[1][0].ln,'');assert.deepEqual(R[1][0].an,['눈사람']);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+w);
  /* 칸 안에서 글자가 칸 밖으로 나가지 않음 */assert(await page.evaluate(()=>[...document.querySelectorAll('.hx-tc .hx-pc')].every(li=>{const a=li.getBoundingClientRect(),c=li.closest('.hx-tc').getBoundingClientRect();if(a.right>c.right+0.5||a.left<c.left-0.5)return false;const b=li.querySelector('b');if(b&&b.scrollWidth>b.clientWidth+1)return false;return a.right<=c.right+0.5&&a.left>=c.left-0.5;})),'칸 넘침 '+w);
  /* 라인 다섯 칸이 한 줄 */assert(await page.evaluate(()=>[...document.querySelectorAll('.hx-tln')].every(p=>new Set([...p.children].map(c=>Math.round(c.getBoundingClientRect().top))).size===1&&[...p.querySelectorAll('em')].every(e=>e.scrollWidth<=e.parentNode.clientWidth+1))),'라인 한 줄 '+w);
  /* 티어 배지·라인 색 */if(w===1200){assert.deepEqual(await page.evaluate(()=>[...document.querySelector('.hx-tb').querySelectorAll('.hx-pc'),...document.querySelector('.hx-tany').querySelectorAll('.hx-pc')].slice(0,40).map(li=>{const t=li.querySelector('.tr');return li.querySelector('b').textContent+'='+(t?t.className+':'+t.textContent:'')}).filter((x,i,a)=>a.indexOf(x)===i).sort()),N.map(x=>{const k={'에메랄드':'e:에','플래티넘':'p:플','다이아몬드':'d:다','골드':'g:골'}[x[1].replace(/\d/,'')];const [c,l]=k.split(':');return x[0]+'=tr t-'+c+':'+l+x[1].replace(/\D/g,'');}).sort());
   assert.equal(await page.evaluate(()=>[...document.querySelectorAll('.hx-tc .ln')].find(e=>e.textContent==='정글').className),'ln l-1');assert.deepEqual(await page.evaluate(()=>[...document.querySelector('.hx-tb').querySelectorAll('.hx-pc')].find(li=>li.querySelector('b').textContent==='깍두기').innerText.split('\n').map(x=>x.trim())),['플3','깍두기','탑','정글','3판 피어리스']);
   /* 라인별 인원: 2명 이상은 색 없음 */assert(await page.evaluate(()=>[...document.querySelectorAll('.hx-tln span')].every(s=>s.classList.contains('lo')===(+s.lastChild.textContent<2))));
   assert.equal(await page.evaluate(()=>getComputedStyle([...document.querySelectorAll('.hx-tc .ln')].find(e=>e.textContent==='미드')).backgroundColor),'rgb(220, 242, 227)');}
  /* 전체 목록은 접혀 있고 열면 신청 순서 */assert.equal(await page.locator('.hx-tall').first().getAttribute('open'),null);
  /* 안내 칸(팀짜기 보드)은 신청 칸 맨 밑 */assert(await page.evaluate(()=>{const g=document.querySelector('#hxsu .su-go'),l=[...document.querySelectorAll('#hxsu .hx-tb,#hxsu .hx-tall')].pop();return !!g&&!g.nextElementSibling&&(l.compareDocumentPosition(g)&Node.DOCUMENT_POSITION_FOLLOWING);}),'안내 칸 위치');
  if(th==='dark'){const c=await page.evaluate(()=>getComputedStyle(document.querySelector('.hx-tc')).backgroundColor);assert(/rgb\((\d+)/.exec(c)[1]<80,'어두운 칸 '+c);}
  await page.locator('.hx-tb').first().scrollIntoViewIfNeeded();await page.screenshot({path:out+'/sutb-'+w+'.png',fullPage:false});}
 /* 신청 칸: 기타 → 다른 시간 고르기, 상관없음 누르면 풀림 */
 await page.setViewportSize({width:1200,height:900});await page.click('#hxsu [data-suopen]');await page.waitForSelector('#hxsu [data-hxo]');assert(await page.locator('.hx-suhx').isHidden());
 await page.click('#hxsu [data-hxo]');assert(await page.locator('.hx-suhx').isVisible());await page.click('.hx-suhx [data-sv="19"]');await page.click('#hxsu [data-sk="h"] [data-sv="21"]');
 assert.equal(await page.evaluate(()=>document.querySelector('#hxsu .hx-sup')._F.h),'19|21');assert.equal(await page.evaluate(()=>hName('19|21|24')),'오후 7시·9시·밤 12시');assert.equal(await page.evaluate(()=>hClean('21|19|zz')),'19|21');
 await page.click('#hxsu [data-hxo]');assert(await page.locator('.hx-suhx').isHidden());assert.equal(await page.getAttribute('#hxsu [data-hxo]','class'),'on');
 await page.click('#hxsu [data-sk="h"] [data-sv="any"]');assert.equal(await page.evaluate(()=>document.querySelector('#hxsu .hx-sup')._F.h),'any');assert.equal(await page.locator('.hx-suhx button.on').count(),0);
 await page.click('#hxsu [data-hxo]');await page.locator('.hx-suw').filter({has:page.locator('[data-hxo]')}).screenshot({path:out+'/sutb-form.png'});
  /* 명단에 있는 사람(q) 카드만 단추 → 누르면 내 점수 */
 await page.keyboard.press('Escape');assert.equal(await page.locator('.hx-tb button.hx-pc').count(),await page.locator('.hx-tb .hx-pc:has(b:text-is("새벽기사"))').count());assert.equal(await page.locator('.hx-tb button.hx-pc:not([data-bxp="새벽기사"])').count(),0);
 await page.locator('.hx-tb button.hx-pc[data-bxp="새벽기사"]').first().click();await page.waitForFunction(()=>{const t=document.querySelector('.stabs [data-st="me"]'),q=document.getElementById('myq');return t&&t.getAttribute('aria-selected')==='true'&&q&&q.value==='새벽기사';},null,{timeout:5000});
 /* 뒤로 가기 → 신청 화면, 같은 위치 / 앞으로 → 다시 내 점수 */const y0=await page.evaluate(()=>history.state&&0);await page.evaluate(()=>history.back());await page.waitForFunction(()=>document.querySelector('.stabs [data-st="su"]').getAttribute('aria-selected')==='true'&&!!document.querySelector('.hx-tb').offsetParent,null,{timeout:5000});await page.waitForTimeout(100);assert(await page.evaluate(()=>{const b=document.querySelector('.hx-tb button.hx-pc').getBoundingClientRect();return b.top>-400&&b.top<innerHeight;}),'보던 위치');
 await page.evaluate(()=>history.forward());await page.waitForFunction(()=>document.querySelector('.stabs [data-st="me"]').getAttribute('aria-selected')==='true'&&document.getElementById('myq').value==='새벽기사',null,{timeout:5000});
 console.log('신청 시간 보드 OK');};
