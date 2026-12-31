/* 왼쪽 메뉴: 공개·운영진 탭 목록. 넓은 화면(≥1024px)은 늘 펼침·접기·기억, 좁으면 ☰ 로 열기·닫기(✕·바깥·밀기·Esc). 머리글(지금 탭 이름·위에 붙음), 빨간 점, 가로 넘침.
   python3 tests/site/live.py && node tests/site/run.js tests/site/nav.js --live (공개) · node tests/site/run.js tests/site/nav.js (운영진) */
const assert=require('assert');
module.exports=async({b,ctx,page,errs,out})=>{const LIVE=process.argv.includes('--live'),U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),t=Date.now(),N=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오'];
 const names=q=>page.$$eval(q,L=>L.filter(x=>!x.hidden).map(x=>x.firstChild.textContent.trim())),op=()=>page.evaluate(()=>document.querySelector('.nv').classList.contains('op')),cur=()=>page.textContent('.nv-cur'),W=ms=>page.waitForTimeout(ms);
 const BAR=LIVE?'.stabs [data-st]':'nav.tabs [data-tabgrp]';
 if(!LIVE){const fs={'cfg/roles':{owner:['o@x.com'],editors:[]},'sgmeta/info':J({ev:'e1',title:'',open:true,at:t}),'signup/c-1':J({ev:'e1',map:'',n:N[0],g:'a#1',t:'',r1:'탑',r2:'',memo:'',h:'any',m:'any',p:'any',f:0,at:t,up:t,src:'admin'})};
  N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'탑',c:'일반'});});fs['games/g1']=J({w:N.slice(0,5),l:N.slice(5),t:t-9e6,m:1});
  await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);}
 else{await page.goto(U);await page.evaluate(()=>localStorage.clear());}
 const load=async()=>{await page.goto('about:blank');await page.goto(U);await page.waitForSelector(LIVE?'.stabs [data-st="sg"]':'[data-tabgrp="set"]:not([hidden])',{state:'attached'});await W(700);};
 // PC: 메뉴가 왼쪽에 늘 펼쳐짐. 탭 줄·☰ 는 안 보임, 머리글 밑줄은 메뉴와 같은 높이, 모든 탭에서 가로 넘침 없음
 const pin=()=>page.evaluate(()=>document.documentElement.classList.contains('nv-pin')),shut=()=>page.evaluate(()=>getComputedStyle(document.querySelector('.nv')).visibility==='hidden');
 for(const w of [1440,1024]){await page.setViewportSize({width:w,height:800});await load();assert(await pin()&&!await op());assert(!await page.isVisible(BAR));assert(!await page.isVisible('.nv-btn'));assert.equal(await page.getAttribute('.nv-pn','role'),'navigation');assert.equal(await page.getAttribute('.nv-pn','aria-modal'),null);
  const T=await names(BAR),K=await page.$$eval('[data-nv]',L=>L.map(x=>x.dataset.nv));assert.deepEqual(await page.$$eval('[data-nv] b',L=>L.map(x=>x.textContent)),T);
  for(let i=0;i<K.length;i++){await page.click('[data-nv="'+K[i]+'"]');await W(280);assert.equal(await cur(),T[i]);assert.equal(await page.textContent('[data-nv][aria-current] b'),T[i]);
   const r=await page.evaluate(()=>{const R=q=>document.querySelector(q).getBoundingClientRect(),h=R('header.top'),m=R('.nv-pn'),d=R('.nv-hd'),p=R('header.top .pgrp');return {y:scrollY,ov:document.documentElement.scrollWidth-innerWidth,mw:m.right,hx:h.left,hb:h.bottom,db:d.bottom,top:h.top,pr:p.right,vw:innerWidth};});
   assert(r.y===0&&r.ov<=0&&r.top===0&&r.mw===248&&r.hx>=248&&Math.abs(r.hb-r.db)<1&&r.pr<=r.vw,w+' '+K[i]+' '+JSON.stringify(r));}
  await page.click('[data-nv="'+K[0]+'"]');await W(200);await page.screenshot({path:out+'/nav-pc-'+(LIVE?'pub':'staff')+'-'+w+'.png'});}
 // 내려도 메뉴·머리글은 제자리, 명단 표 머리줄은 머리글 바로 아래. 초점은 메뉴 밖으로 나갈 수 있음
 if(!LIVE){await page.click('[data-nv="pool"]');await page.evaluate(()=>{const d=document.createElement('div');d.id='tall';d.style.height='2000px';document.querySelector('main').append(d);const g=document.querySelector('.pgrid'),y=g.getBoundingClientRect().top+scrollY;scrollTo({top:y,behavior:'instant'});});await W(150);
  assert.deepEqual(await page.evaluate(()=>['.prh','header.top','.nv-pn'].map(q=>Math.round(document.querySelector(q).getBoundingClientRect().top))),[61,0,0]);}
 assert.deepEqual(await page.$$eval('.nv-ls a.nv-lk',L=>L.map(x=>x.getAttribute('href'))),['bet.html','league/'],'솔랭·리그전 바로 가기');await page.locator('.nv-ls a.nv-lk').last().focus();await page.keyboard.press('Tab');assert(await page.evaluate(()=>!document.activeElement.closest('.nv')),'펼친 메뉴에 초점이 갇힘');
 // 접기 → 새로고침해도 접힘, 넓은 화면의 ☰ 는 다시 펼치기
 await page.click('.nv-x');await W(260);assert(!await pin()&&await shut()&&await page.isVisible('.nv-btn'));assert(await page.evaluate(()=>document.activeElement.classList.contains('nv-btn')));assert.equal(await page.evaluate(()=>getComputedStyle(document.body).paddingLeft),'0px');
 await load();assert(!await pin()&&await shut());await page.screenshot({path:out+'/nav-pc-'+(LIVE?'pub':'staff')+'-fold.png'});await page.click('.nv-btn');assert(await pin()&&!await op());assert(await page.evaluate(()=>document.activeElement.classList.contains('nv-x')));await load();assert(await pin());
 // 1024px 보다 좁으면 접히고 ☰ 로 위에 열림
 await page.setViewportSize({width:1023,height:800});await W(300);assert(!await pin()&&await shut());await page.click('.nv-btn');await W(300);assert(await op());assert.equal(await page.getAttribute('.nv-pn','role'),'dialog');await page.keyboard.press('Escape');assert(!await op());
 for(const w of [390,LIVE?320:360]){await page.setViewportSize({width:w,height:780});await load();
  assert(!await page.isVisible(BAR),'폰에서 탭 줄이 보임');assert(await page.isVisible('.nv-btn'));
  const T=await names(BAR);assert(T.length>=7);await page.click('.nv-btn');await W(300);assert(await op());
  assert.deepEqual(await page.$$eval('[data-nv] b',L=>L.map(x=>x.textContent)),T,'메뉴 = 탭 줄');assert.equal(await page.textContent('[data-nv][aria-current] b'),await cur());
  // 안쪽 탭이 있는 탭은 이름 아래 작은 설명
  for(const k of LIVE?['room','rel','plan','info']:['today','rec','pool','comp','set'])assert(await page.locator('[data-nv="'+k+'"] small').count()===1,'설명 없음 '+k);
  if(w===390)await page.screenshot({path:out+'/nav-'+(LIVE?'pub':'staff')+'.png'});
  // 모든 탭: 이름·맨 위·머리글 위치·가로 넘침
  const K=await page.$$eval('[data-nv]',L=>L.map(x=>x.dataset.nv));
  for(let i=0;i<K.length;i++){if(!await op())await page.click('.nv-btn');await page.click('[data-nv="'+K[i]+'"]');await W(280);assert(!await op());assert.equal(await cur(),T[i]);assert.equal(await page.evaluate(q=>{const e=document.querySelector(q);return e.dataset.st||e.dataset.tabgrp;},BAR.split(' ')[0]+(LIVE?'':'.tabs')+' [aria-selected=true]'),K[i]);
   const r=await page.evaluate(()=>{const h=document.querySelector('header.top'),b=h.getBoundingClientRect(),B=h.querySelector('.nv-btn').getBoundingClientRect(),p=h.querySelector('.pgrp').getBoundingClientRect(),c=h.querySelector('.nv-cur');return {y:scrollY,ov:document.documentElement.scrollWidth-innerWidth,top:b.top,x:b.left,w:b.width,h:b.height,mid:Math.abs((B.top+B.bottom)/2-(p.top+p.bottom)/2),cut:c.scrollWidth-c.clientWidth,vw:innerWidth,pr:p.right};});
   assert(r.y===0&&r.ov<=0&&r.top===0&&r.x===0&&Math.abs(r.w-r.vw)<=1&&r.h<=66&&r.mid<4&&r.cut<=0&&r.pr<=r.vw,w+' '+K[i]+' '+JSON.stringify(r));}
  // 내려도 머리글은 위에, 메뉴를 열어도 그대로 → 고르면 맨 위로
  const go=async k=>{await page.click('.nv-btn');await page.click('[data-nv="'+k+'"]');await W(300);};
  await go(LIVE?'me':'set');await page.evaluate(()=>{const d=document.createElement('div');d.id='tall';d.style.height='2000px';document.querySelector('main').append(d);scrollTo({top:700,behavior:'instant'});});await W(100);const hy=()=>page.evaluate(()=>[Math.round(scrollY),Math.round(document.querySelector('header.top').getBoundingClientRect().top)]);
  assert.deepEqual(await hy(),[700,0]);await page.click('.nv-btn');await W(300);assert.deepEqual(await hy(),[700,0]);
  // 닫기: Esc(초점 돌아옴)·✕·바깥
  await page.keyboard.press('Escape');assert(!await op());assert(await page.evaluate(()=>document.activeElement.classList.contains('nv-btn')&&!document.documentElement.classList.contains('nv-lock')));assert.deepEqual(await hy(),[700,0]);
  await page.click('.nv-btn');await page.click('.nv-x');assert(!await op());await W(260);await page.click('.nv-btn');await W(260);await page.mouse.click(w-8,600);assert(!await op());
  // 초점이 메뉴 밖으로 안 나감
  await W(260);await page.click('.nv-btn');for(let i=0;i<T.length+3;i++){await page.keyboard.press('Tab');assert(await page.evaluate(()=>!!document.activeElement.closest('.nv')));}await page.keyboard.press('Escape');await W(260);
  // 밀어 닫기, 넓어지면 닫힘
  const sw=async d=>page.evaluate(d=>{const p=document.querySelector('.nv-pn'),f=(t,x)=>{const T=new Touch({identifier:1,target:p,clientX:x,clientY:400});p.dispatchEvent(new TouchEvent(t,{touches:t==='touchend'?[]:[T],changedTouches:[T],bubbles:true}));};f('touchstart',220);f('touchmove',220-d/2);f('touchmove',220-d);f('touchend',220-d);},d);
  await page.click('.nv-btn');await sw(30);assert(await op(),'조금 밀면 그대로');await sw(120);assert(!await op());await W(260);await page.click('.nv-btn');await page.setViewportSize({width:1100,height:780});await W(200);assert(!await op()&&await pin()&&await page.evaluate(()=>!document.documentElement.classList.contains('nv-lock')));await page.setViewportSize({width:w,height:780});await W(100);
  if(LIVE){// 안쪽 탭·설명서 버튼도 폰에서 맨 위로, 어둡게
   await go('info');await page.click('[data-inf="guide"]');await page.evaluate(()=>scrollTo({top:600,behavior:'instant'}));await page.locator('[data-gdgo="rel"]').first().click();await W(900);assert.equal(await cur(),'기록실');assert.equal(await page.evaluate(()=>scrollY),0);
   await page.click('.thtog');await W(400);await page.click('.nv-btn');await W(300);assert(await page.evaluate(()=>{const c=getComputedStyle(document.querySelector('.nv-pn')).backgroundColor.match(/\d+/g).map(Number);return c[0]<60&&Math.max(...c.slice(0,3))-Math.min(...c.slice(0,3))<14;}),'어둡게 메뉴 바탕');await page.screenshot({path:out+'/nav-dark-'+w+'.png'});await page.evaluate(()=>localStorage.clear());}
  else{// 빨간 점: 다른 탭에 숫자가 있을 때만
   await go('pool');assert(await page.isVisible('.nv-dot'));await page.click('.nv-btn');assert.equal(await page.textContent('[data-nv="today"] i'),'1');await page.click('[data-nv="today"]');await W(200);assert(!await page.isVisible('.nv-dot'));}}
 assert.equal(errs.length,0,errs.join());console.log((LIVE?'공개':'운영진')+' 왼쪽 메뉴 OK');};
