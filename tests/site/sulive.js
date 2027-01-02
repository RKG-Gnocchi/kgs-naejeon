/* 방금 한 신청(pubsu, 운영진 화면이 처리하기 전이라 q 없음)도 명단에 있으면 카드가 눌려 내 점수로 가는지: 명단 이름·라이엇 이름(# 앞)이 똑같을 때만,
   같은 라이엇 이름이 둘이거나 일부만 같거나 명단에 없으면 안 눌림. node tests/site/run.js tests/site/sulive.js */
const assert=require('assert');
module.exports=async({page,ctx,errs,out})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),now=Date.now(),ev='e'+(now-36e5).toString(36),F={'cfg/roles':{owner:['o@x.com'],editors:[]},'sgmeta/info':J({ev,title:'',open:true,at:now-36e5})};
 [['기우아','기우아#No1'],['눅눅해진 김','눅김이형이야#KR1'],['쌍둥이형','쌍둥이#KR1'],['쌍둥이동생','쌍둥이#KR2']].forEach(([n,g],i)=>{F['pool/p'+i]=J({n,t:'플래티넘4',r:'탑',c:'일반',a:'',g});});
 await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},F);
 const o=await ctx.newPage();o.on('pageerror',e=>errs.push('운영진 '+e.message));await o.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await o.goto(U);await o.waitForFunction(()=>window.__FS['pub/snap'],null,{timeout:20000});const SN=JSON.parse(await o.evaluate(()=>__FS['pub/snap'].j));await o.close();
 await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:JSON.stringify(Object.assign({},SN,{sl:[]}))}}})}));
 const P={};['기우아','눅김이형이야','쌍둥이','기우','지나가던사람'].forEach((n,i)=>{P['pubsu/c-t'+i]={j:JSON.stringify({ev:SN.su.ev,n,l:'탑|정글|미드',t:'플래티넘4',h:'23',m:'3',p:'any',f:1,at:now+i})};});
 for(const w of [1200,390]){await page.setViewportSize({width:w,height:900});await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},P);await page.goto('about:blank');await page.goto(U+'?tab=su');await page.waitForSelector('.hx-pc:has(b:text-is("지나가던사람"))');
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.hx-tb .hx-pc')].map(x=>x.querySelector('b').textContent+'>'+(x.dataset.bxp||''))),['기우아>기우아','눅김이형이야>눅눅해진 김','쌍둥이>','기우>','지나가던사람>']);
  for(const n of ['기우아','눅눅해진 김']){await page.locator('.hx-tb button.hx-pc[data-bxp="'+n+'"]').click();await page.waitForFunction(n=>document.querySelector('.stabs [data-st="me"]').getAttribute('aria-selected')==='true'&&document.getElementById('myq').value===n,n,{timeout:5000});await page.evaluate(()=>history.back());await page.waitForFunction(()=>document.querySelector('.stabs [data-st="su"]').getAttribute('aria-selected')==='true',null,{timeout:5000});}}
 console.log('방금 한 신청 카드 누르기 OK');};
