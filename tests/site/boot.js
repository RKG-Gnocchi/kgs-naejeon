/* 새로고침할 때 운영진 화면이 잠깐 보이지 않는지: 로그인 확인(누구인지 정해짐) 전에는 '불러오는 중' 화면만 나와야 함.
   로그인 확인을 1.2초 늦추고, 그려지는 프레임마다 운영진 화면(머리글·탭·왼쪽 메뉴)이 보이는지 셈. node tests/site/run.js tests/site/boot.js */
const assert=require('assert'),path=require('path');
module.exports=async({ctx,page,out})=>{
 await page.addInitScript(()=>{window.__AUTHWAIT=+localStorage.getItem('t-wait')||1200;const u=localStorage.getItem('t-user');if(u)window.__FAKEUSER={uid:'u1',email:u,displayName:'O'};
  const vis=e=>!!e&&e.checkVisibility({visibilityProperty:true,opacityProperty:true}),F=window.__FR={n:0,staff:0,boot:0};
  const f=()=>{const b=document.body;if(b&&!window.__STOP){F.n++;if(!b.classList.contains('snap')&&['header.top h1','nav.tabs','.nv-pn','#sgsec'].some(q=>vis(document.querySelector(q))))F.staff++;if(vis(document.getElementById('boot')))F.boot++;}requestAnimationFrame(f);};requestAnimationFrame(f);});
 const FS=JSON.stringify({'cfg/roles':{owner:['o@x.com'],editors:['e@x.com']}});
 await ctx.route(/firestore\.googleapis\.com/,r=>r.fulfill({status:404,body:''}));
 const open=async(user,wait,theme)=>{await page.goto('http://kgs.test/tests/site/README.md');await page.evaluate(([fs,u,w,t])=>{localStorage.clear();localStorage.setItem('fakefs',fs);if(u)localStorage.setItem('t-user',u);localStorage.setItem('t-wait',w);if(t)localStorage.setItem('kgs-theme',t);},[FS,user,wait||1200,theme||'']);await page.goto('http://kgs.test/');};
 const top=()=>page.evaluate(()=>{const e=document.elementFromPoint(innerWidth/2,innerHeight/2);return !!(e&&e.closest('#boot'));});
 const bg=()=>page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
 for(const [w,h] of [[1280,800],[390,800]]){await page.setViewportSize({width:w,height:h});
  // 공개 화면: 운영진 화면이 한 프레임도 보이면 안 됨. 어두운 화면이면 처음부터 어두운 바탕
  for(const th of ['light','dark']){await open('',1200,th);const b0=await bg();await page.screenshot({path:path.join(out,'boot-'+w+'-'+th+'.png')});await page.waitForFunction(()=>document.body.classList.contains('snap'));await page.waitForTimeout(100);
   const r=await page.evaluate(()=>__FR);assert.equal(r.staff,0,w+' '+th+': 운영진 화면이 '+r.staff+'/'+r.n+' 프레임 보임');assert(r.boot>10,'불러오는 중 화면이 안 나옴');assert(!await top(),'공개 화면을 가림');assert.equal(b0,await bg(),'바탕색이 바뀜('+th+')');}
  // 주인·편집자: 확인되면 운영진 화면
  for(const u of ['o@x.com','e@x.com']){await open(u);await page.waitForTimeout(300);assert.equal(await page.evaluate(()=>__FR.staff),0,'확인 전에 운영진 화면이 보임');assert(await top());
   await page.waitForFunction(()=>__FR.staff>5);assert(!await top());assert.equal(await page.evaluate(()=>document.body.classList.contains('snap')),false);}
  // 로그인했지만 권한이 없는 사람은 공개 화면
  await open('x@x.com');await page.waitForFunction(()=>document.body.classList.contains('snap'));assert.equal(await page.evaluate(()=>__FR.staff),0);assert(!await top());}
 // 로그인 확인이 끝나지 않으면 새로고침 안내
 await open('',1e7);await page.waitForTimeout(600);const hint=()=>page.evaluate(()=>+getComputedStyle(document.querySelector('#boot small')).opacity);assert.equal(await hint(),0);await page.evaluate(()=>document.getAnimations().forEach(a=>a.finish()));assert.equal(await hint(),1);assert(await top());
 // Firebase 를 못 받아도 공개 화면은 나옴
 await ctx.route(/firebase-app-compat\.js/,r=>r.fulfill({contentType:'application/javascript',body:''}));await open('');await page.waitForFunction(()=>document.body.classList.contains('snap'));assert.equal(await page.evaluate(()=>__FR.staff),0);assert(!await top());
 console.log('불러오는 중 화면 OK');};
