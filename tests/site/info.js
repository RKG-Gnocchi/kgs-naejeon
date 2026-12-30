/* 안내실: 안쪽 탭 바꾸기, 새로고침 유지, 옛 주소(?tab=rule·guide·patch), 설명서의 '열기' 버튼, 가로 넘침.
   python3 tests/site/live.py && node tests/site/run.js tests/site/info.js --live */
const assert=require('assert');
module.exports=async({page,out,tab})=>{const U='http://kgs.test/',ids={rule:'rulePub',guide:'guidePub',patch:'patchPub'};
 const on=async k=>{await page.waitForSelector('#infoRoom:not(.soff) #'+ids[k]+':not([hidden])');for(const x in ids)assert.equal(await page.isVisible('#'+ids[x]),x===k,k+' 에서 '+x);assert.equal(await page.getAttribute('.stabs [aria-selected=true]','data-st'),'info');assert.equal(await page.getAttribute('#infoRoom>.hx-rtabs [aria-selected=true]','data-inf'),k);};
 await page.goto(U);await page.evaluate(()=>localStorage.clear());await page.goto(U);await tab('info');await on('rule');
 assert.equal(await page.locator('.stabs :is([data-st=rule],[data-st=guide],[data-st=patch])').count(),0);
 for(const k in ids){await page.goto(U+'?tab='+k);await on(k);}
 await page.goto(U);await on('patch');
 await page.click('[data-inf="guide"]');await on('guide');await page.click('[data-gdgo="rule"]');await on('rule');
 /* 챔피언 유형 분류: 계산에 쓰는 PSCL 그대로, 이름은 모두 있는 챔피언 */
 {const c=await page.evaluate(()=>({a:[...document.querySelectorAll('#rulePub .ctl details')].map(d=>[d.querySelector('summary b').textContent,[...d.querySelectorAll('dl>div')].map(x=>[x.querySelector('dt').firstChild.textContent.trim(),[...x.querySelectorAll('span')].map(e=>e.textContent)])]),b:Object.entries(PSCL),bad:Object.values(PSCL).flatMap(A=>A.flatMap(x=>x[1])).filter(n=>!CHAMPS.includes(n)),over:document.documentElement.scrollWidth-innerWidth}));assert.equal(c.a.length,5);assert.deepEqual(c.a,c.b);assert.deepEqual(c.bad,[]);assert(c.over<=0);assert(await page.isVisible('#rulePub .ctl details[open] dd'));}
 await page.click('[data-rt="ev"]');assert(await page.isVisible('#rulePub .hx-evrules'));await page.click('[data-rt="base"]');
 await page.click('[data-inf="guide"]');await page.click('[data-gdgo="rel"]');assert.equal(await page.getAttribute('.stabs [aria-selected=true]','data-st'),'rel');await tab('info');
 for(const w of [1200,360])for(const k in ids){await page.setViewportSize({width:w,height:900});await page.click('[data-inf="'+k+'"]');await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(500);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+k+w);await page.screenshot({path:out+'/inf-'+k+'-'+w+'.png'});}
 // 머리글은 한 줄: (메뉴가 접혀 있으면 ☰ + 제목 아래) 지금 탭 이름 + 버튼 묶음(.pgrp: 내 정보·앱 설치·알림·밝기). 가운데 높이가 같고, 겹치거나 화면·머리글 밖으로 나가지 않음 (제목 x 는 칸이 아니라 글자 폭)
 for(const w of [1200,360,327]){await page.setViewportSize({width:w,height:700});await page.goto(U);await page.waitForSelector('body.snap header.top>.pgrp>.thtog');
  const r=await page.evaluate(()=>{const h=document.querySelector('header.top'),h1=h.querySelector(':scope>h1'),g=h.querySelector(':scope>.pgrp'),bx=e=>{const b=e.getBoundingClientRect();return {l:b.left,r:b.right,c:(b.top+b.bottom)/2};},tx=document.createRange();tx.selectNodeContents(h1);let t=bx(tx);const cu=h.querySelector(':scope>.nv-cur'),pin=h1.offsetWidth<=1/* 메뉴가 펼쳐져 있으면 사이트 이름은 메뉴에 */,mb=h.querySelector(':scope>.nv-btn'),a=(pin?cu:h1).getBoundingClientRect(),z=cu.getBoundingClientRect();{tx.selectNodeContents(cu);const c=bx(tx);t=pin?c:{...t,r:Math.max(t.r,c.r)};}
   return {h:bx(h),t:{l:t.l,r:t.r,c:(a.top+z.bottom)/2},m:mb.offsetWidth?bx(mb):null,cu:cu.offsetWidth?cu.textContent:'',g:bx(g),b:[...g.children].filter(e=>e.offsetWidth).map(e=>({k:e.className,...bx(e)})),no:['.mebtn','.pbtn-app','.pbtn:not(.pbtn-app)','.thtog'].filter(q=>{const e=g.querySelector(':scope>'+q);return !e||!e.offsetWidth;}),out:h.querySelectorAll(':scope>.thbtn').length,sw:document.documentElement.scrollWidth,iw:innerWidth};});
  const say=m=>'머리글 '+w+' '+m+' '+JSON.stringify(r),E=.5;
  assert.deepEqual(r.no,[],say('버튼 없음'));assert.equal(!!r.m,w<1024,say('☰'));assert.equal(r.cu,'안내실',say('지금 탭 이름'));if(r.m)assert(Math.abs(r.m.c-r.g.c)<3&&r.m.l>=r.h.l-E&&r.m.r<=r.t.l+E,say('☰ 위치'));assert.equal(r.out,0,say('묶음 밖 버튼'));
  assert(Math.abs(r.t.c-r.g.c)<3,say('제목·버튼 묶음 가운데 높이'));for(const b of r.b)assert(Math.abs(b.c-r.t.c)<3,say('버튼 가운데 높이 '+b.k));
  assert(r.t.r<=r.g.l+E,say('제목과 버튼 겹침'));r.b.forEach((b,i)=>assert(b.l>=(i?r.b[i-1].r:r.g.l)-E&&b.r<=r.g.r+E,say('버튼 겹침·묶음 밖 '+b.k)));
  assert(r.t.l>=r.h.l-E&&r.g.r<=r.h.r+E&&r.h.r<=r.iw&&r.sw<=r.iw,say('가로 넘침'));}
 // 탭 이름과 같은 제목은 화면에 안 보임
 for(const [k,q] of [['me','#myScore h1'],['rel','#relBox h1'],['apple','#appleSec h1'],['sg','.sgphd h2']]){await page.goto(U+'?tab='+k);await page.waitForSelector(q,{state:'attached'});assert(await page.evaluate(q=>document.querySelector(q).offsetWidth<=1,q),'제목이 보임 '+k);}
 // 기록실: 설명·안내·기준 시각 없이 기간 고르기부터
 await page.goto(U+'?tab=rel');{const f=page.frameLocator('#relFrame');await f.locator('#mons button').first().waitFor();assert(!await f.locator('#warn').isVisible());assert(!await f.locator('main>header>.lead').isVisible());assert.equal(await page.locator('#relBox :is(.rel-lead,.hx-at)').count(),0);}
 // 어두운 화면: 고른 안쪽 탭 글자가 밝게 보임
 await page.evaluate(()=>localStorage.setItem('kgs-theme','dark'));await page.goto(U+'?tab=rule');await on('rule');await page.waitForTimeout(400);for(const q of ['[data-inf][aria-selected=true]','[data-rt][aria-selected=true]'])assert(await page.evaluate(q=>getComputedStyle(document.querySelector(q)).color.match(/\d+/g).slice(0,3).every(v=>+v>180),q),'어두운 화면 글자 '+q);
 console.log('안내실 OK');};
