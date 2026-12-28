/* 안내실: 안쪽 탭 바꾸기, 새로고침 유지, 옛 주소(?tab=rule·guide·patch), 설명서의 '열기' 버튼, 가로 넘침.
   python3 tests/site/live.py && node tests/site/run.js tests/site/info.js --live */
const assert=require('assert');
module.exports=async({page,out})=>{const U='http://kgs.test/',ids={rule:'rulePub',guide:'guidePub',patch:'patchPub'};
 const on=async k=>{await page.waitForSelector('#infoRoom:not(.soff) #'+ids[k]+':not([hidden])');for(const x in ids)assert.equal(await page.isVisible('#'+ids[x]),x===k,k+' 에서 '+x);assert.equal(await page.getAttribute('.stabs [aria-selected=true]','data-st'),'info');assert.equal(await page.getAttribute('#infoRoom>.hx-rtabs [aria-selected=true]','data-inf'),k);};
 await page.goto(U);await page.evaluate(()=>localStorage.clear());await page.goto(U);await page.click('.stabs [data-st="info"]');await on('rule');
 assert.equal(await page.locator('.stabs :is([data-st=rule],[data-st=guide],[data-st=patch])').count(),0);
 for(const k in ids){await page.goto(U+'?tab='+k);await on(k);}
 await page.goto(U);await on('patch');
 await page.click('[data-inf="guide"]');await on('guide');await page.click('[data-gdgo="rule"]');await on('rule');
 await page.click('[data-rt="ev"]');assert(await page.isVisible('#rulePub .hx-evrules'));await page.click('[data-rt="base"]');
 await page.click('[data-inf="guide"]');await page.click('[data-gdgo="rel"]');assert.equal(await page.getAttribute('.stabs [aria-selected=true]','data-st'),'rel');await page.click('.stabs [data-st="info"]');
 for(const w of [1200,360])for(const k in ids){await page.setViewportSize({width:w,height:900});await page.click('[data-inf="'+k+'"]');await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(500);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+k+w);await page.screenshot({path:out+'/inf-'+k+'-'+w+'.png'});}
 // 제목은 오른쪽 버튼 두 줄(밝기 / 앱 설치·알림 설정)의 가운데 높이
 for(const w of [1200,360,327]){await page.setViewportSize({width:w,height:700});await page.goto(U);await page.waitForSelector('header.top .pgrp');const r=await page.evaluate(()=>['h1','.pgrp','.thbtn'].map(q=>{const b=document.querySelector('header.top>'+q).getBoundingClientRect();return {t:b.top,b:b.bottom,l:b.left,r:b.right,c:(b.top+b.bottom)/2};}));assert(Math.abs(r[0].c-(r[1].c+r[2].c)/2)<3&&r[1].t>=r[2].b&&r[0].r<=r[1].l,'제목 줄 '+w+JSON.stringify(r));}
 // 탭 이름과 같은 제목은 화면에 안 보임
 for(const [k,q] of [['me','#myScore h1'],['rel','#relBox h1'],['apple','#appleSec h1'],['sg','.sgphd h2']]){await page.goto(U+'?tab='+k);await page.waitForSelector(q,{state:'attached'});assert(await page.evaluate(q=>document.querySelector(q).offsetWidth<=1,q),'제목이 보임 '+k);}
 // 기록실: 설명·안내·기준 시각 없이 기간 고르기부터
 await page.goto(U+'?tab=rel');{const f=page.frameLocator('#relFrame');await f.locator('#mons button').first().waitFor();assert(!await f.locator('#warn').isVisible());assert(!await f.locator('main>header>.lead').isVisible());assert.equal(await page.locator('#relBox :is(.rel-lead,.hx-at)').count(),0);}
 // 어두운 화면: 고른 안쪽 탭 글자가 밝게 보임
 await page.evaluate(()=>localStorage.setItem('kgs-theme','dark'));await page.goto(U+'?tab=rule');await on('rule');await page.waitForTimeout(400);for(const q of ['[data-inf][aria-selected=true]','[data-rt][aria-selected=true]'])assert(await page.evaluate(q=>getComputedStyle(document.querySelector(q)).color.match(/\d+/g).slice(0,3).every(v=>+v>180),q),'어두운 화면 글자 '+q);
 console.log('안내실 OK');};
