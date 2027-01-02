/* 코드 정리 뒤 확인: 운영진 내전 방 참가자 표(#tb) 이름 고르기·포지션·오프 체크·“풀에서 앞 10명 채우기”·“선택 비우기”, 공개 건의하기 안내 칸(#sgpmsg).
   운영진: node tests/site/run.js tests/site/tbsg.js   공개: python3 tests/site/live.py && node tests/site/run.js tests/site/tbsg.js --live */
const assert=require('assert');
module.exports=async({page,errs,tab})=>{
 if(process.argv.includes('--live')){await page.goto('http://kgs.test/');await page.waitForSelector('[data-nv]',{state:'attached'});await page.waitForTimeout(2000);await tab('sg');
  await page.waitForSelector('#sggo');assert.equal(await page.locator('#sgmsg').count(),1,'운영진 신청 칸 하나만');assert.equal(await page.locator('#sgpmsg').count(),1);
  await page.evaluate(()=>{['sgti','sgbd'].forEach(i=>{const e=document.getElementById(i);if(e)e.value='';});});await page.click('#sggo',{force:true});
  const m=await page.evaluate(()=>{const e=document.getElementById('sgpmsg');return [e.className,e.textContent,!!e.offsetParent,document.getElementById('sgmsg').textContent];});
  assert.equal(m[0],'sgpmsg bad');assert(m[1].length>3,m[1]);assert(m[2],'안내가 보여야 함');assert.equal(m[3],'');
  // 고쳐 쓰면 안내가 지워짐
  await page.fill('#sgti','시험 제목');assert.equal(await page.evaluate(()=>document.getElementById('sgpmsg').textContent),'');
  console.log('공개 건의하기 안내 OK:',m[1]);return;}
 const N=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오','카이'],T=['골드1','실버2','다이아4','플래티넘3','에메랄드2','골드4','실버1','브론즈2','골드2','마스터','아이언1'],J=o=>({j:JSON.stringify(o),u:1}),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:T[i],r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반'});});
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);await page.goto('http://kgs.test/');
 await page.waitForFunction(()=>typeof pool!=='undefined'&&pool.length===11);
 const R=()=>page.evaluate(()=>rows.map(r=>({n:r.n,l:r.l||'',f:!!r.f})));
 await page.evaluate(()=>document.getElementById('demo').click());assert.deepEqual((await R()).map(r=>r.n),N.slice(0,10));
 // 이름 바꾸기(브라우저처럼 input → change): 값 저장, 다시 그린 티어 칸이 그 사람 티어
 const pick=(i,k,v)=>page.evaluate(([i,k,v])=>{const e=document.querySelector('#tb [data-i="'+i+'"][data-k="'+k+'"]');if(e.type==='checkbox')e.checked=v;else e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));},[i,k,v]);
 await pick(0,'n','카이');let r=await R();assert.equal(r[0].n,'카이');assert.equal(await page.evaluate(()=>document.querySelector('#tb tbody tr td.sc').textContent),'아이언1');
 await pick(0,'l','미드');r=await R();assert.equal(r[0].l,'미드');
 await pick(0,'f',true);r=await R();assert.equal(r[0].f,true);assert(await page.evaluate(()=>document.querySelector('#tb [data-i="0"][data-k="f"]').checked));
 // 새로고침해도 남음
 await page.reload();await page.waitForFunction(()=>typeof pool!=='undefined'&&pool.length===11);r=await R();assert.deepEqual(r[0],{n:'카이',l:'미드',f:true});
 // 이름을 다시 바꾸면 포지션·오프는 비움
 await pick(0,'n','가람');r=await R();assert.deepEqual(r[0],{n:'가람',l:'',f:false});
 await page.evaluate(()=>document.getElementById('clr').click());assert.deepEqual((await R()).map(r=>r.n),Array(10).fill(''));
 assert.equal(await page.locator('#sgpmsg').count(),0,'운영진 화면엔 공개 건의 칸 없음');
 console.log('운영진 참가자 표 OK');};
