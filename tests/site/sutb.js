/* 신청 목록 시간 보드: 시간마다 칸, 인원(상관없음 포함)·한 판 가능·라인별 인원·점선(상관없음), 칼바람 칸, 너비별 넘침·어두운 화면. node tests/site/run.js tests/site/sutb.js */
const assert=require('assert');
const N=[['새벽기사','에메랄드2','탑'],['모닥불','플래티넘1','정글'],['유리검','다이아몬드4','미드'],['은방패','골드1','원딜'],['달빛수호','에메랄드4','서폿'],['붉은망토','다이아몬드3','탑'],['철갑토끼','에메랄드1','정글'],['바람개비','플래티넘2','미드'],['느린화살','에메랄드3','원딜'],['별사탕','골드2','서폿'],['깍두기','플래티넘3','탑|정글'],['솜사탕','골드3','서폿'],['아주아주긴이름을가진사람','다이아몬드2','전라인']];
module.exports=async({page,ctx,errs,out})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),now=Date.now(),F={'cfg/roles':{owner:['o@x.com'],editors:[]},'sgmeta/info':J({ev:'e'+(now-36e5).toString(36),title:'',open:true,at:now-36e5})};
 await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},F);
 const o=await ctx.newPage();o.on('pageerror',e=>errs.push('운영진 '+e.message));await o.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await o.goto(U);await o.waitForFunction(()=>window.__FS['pub/snap'],null,{timeout:20000});const SN=JSON.parse(await o.evaluate(()=>__FS['pub/snap'].j));await o.close();
 const A='any',H=['21',A,'21|22','20|21','20|21',A,'21','22|23','23','21|22','21','22','20'];
 const sl=N.map((x,i)=>({n:x[0],q:'',l:x[2],t:x[1],h:H[i],m:'3',p:'y',f:i===2?1:0})).concat([{map:'aram',n:'칼바람왕',q:'',l:'',t:'',h:'22',m:A,p:A,f:0},{map:'aram',n:'눈사람',q:'',l:'',t:'',h:A,m:A,p:A,f:0}]);
 await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:JSON.stringify(Object.assign({},SN,{sl}))}}})}));
 await page.evaluate(()=>{__FS={};localStorage.clear();});
 for(const [w,th] of [[1200,'light'],[768,'light'],[390,'light'],[360,'dark']]){
  await page.setViewportSize({width:w,height:900});await page.evaluate(t=>{localStorage.clear();localStorage.setItem('kgs-theme',t);},th);await page.goto('about:blank');await page.goto(U);await page.waitForSelector('.hx-tb');
  const R=await page.evaluate(()=>[...document.querySelectorAll('.hx-tb')].map(b=>[...b.querySelectorAll('.hx-tc')].map(c=>({h:c.dataset.h,on:c.classList.contains('on'),n:c.querySelector('header span').textContent,fx:[...c.querySelectorAll('li:not(.a) b')].map(x=>x.textContent),an:[...c.querySelectorAll('li.a b')].map(x=>x.textContent),lo:[...c.querySelectorAll('.hx-tln .lo')].map(x=>x.textContent),ln:c.querySelector('.hx-tln')?c.querySelector('.hx-tln').textContent:''}))));
  assert.equal(R.length,2,'협곡·칼바람');const sr=R[0];
  /* 손 계산: 상관없음 2명(모닥불·붉은망토) */
  const cnt=h=>H.filter(x=>x===A||x.split('|').includes(h)).length;
  assert.deepEqual(sr.map(c=>c.n),['20','21','22','23'].map(h=>cnt(h)+' / 10명'));
  assert.deepEqual(sr.map(c=>c.on),['20','21','22','23'].map(h=>cnt(h)>=10));
  assert.deepEqual(sr[0].an,['모닥불','붉은망토']);assert(!sr[0].fx.includes('모닥불'));
  assert.deepEqual(sr[1].fx,N.filter((x,i)=>H[i]!==A&&H[i].split('|').includes('21')).map(x=>x[0]));
  /* 9시 라인: 전라인은 모든 라인에 셈 */const m=/탑 (\d+)정글 (\d+)미드 (\d+)원딜 (\d+)서폿 (\d+)/.exec(sr[1].ln);assert(m,sr[1].ln);
  assert.equal(R[1][2].n,'2 / 10명');assert.equal(R[1][0].ln,'');assert.deepEqual(R[1][0].an,['눈사람']);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+w);
  /* 칸 안에서 글자가 칸 밖으로 나가지 않음 */assert(await page.evaluate(()=>[...document.querySelectorAll('.hx-tc li')].every(li=>{const a=li.getBoundingClientRect(),c=li.closest('.hx-tc').getBoundingClientRect();return a.right<=c.right+0.5&&a.left>=c.left-0.5;})),'칸 넘침 '+w);
  /* 전체 목록은 접혀 있고 열면 신청 순서 */assert.equal(await page.locator('.hx-tall').first().getAttribute('open'),null);
  if(th==='dark'){const c=await page.evaluate(()=>getComputedStyle(document.querySelector('.hx-tc')).backgroundColor);assert(/rgb\((\d+)/.exec(c)[1]<80,'어두운 칸 '+c);}
  await page.locator('.hx-tb').first().scrollIntoViewIfNeeded();await page.screenshot({path:out+'/sutb-'+w+'.png',fullPage:false});}
 console.log('신청 시간 보드 OK');};
