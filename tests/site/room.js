/* 이번 내전: 팀·라인 / 내전 토토 안쪽 탭. 내전 없음 → 토토 먼저, 있음 → 팀 먼저, 거는 중 표시·버튼·마감, 옛 주소 ?tab=toto.
   python3 tests/site/live.py && node tests/site/run.js tests/site/room.js --live */
const assert=require('assert'),fs=require('fs'),path=require('path');
module.exports=async({page,ctx,out})=>{const U='http://kgs.test/',H=fs.readFileSync(path.join(__dirname,'out/index-live.html'),'utf8');let mode=0;
 const D=JSON.parse(fs.readFileSync(path.join(__dirname,'out/live.json'),'utf8')),N=D.bp.map(p=>p[0]);
 const html=()=>{if(!mode)return H.replace(/"rooms":\[.*?\],"icons"/,'"rooms":[],"icons"');const now=Date.now(),mk=(id,k)=>({id,n:'시험 '+id,t:now-6e5,mode:1,pick:{L:[0,1,2,3,4].map(i=>[N[k+i],0,0,20,N[k+5+i],0,0,20]),s:[100,100],ch:[],nm:[]}}),o=JSON.parse(JSON.stringify(D));
  o.rooms=mode===3?[mk('q1',0),mk('q2',10)]:[mk('q1',0)];o.to=o.to||{g:1000,r:{},lb:[]};o.to.r={q1:{dl:now+(mode===2?9000:36e5),b:500,nb:1},...(mode===3?{q2:{dl:now-1e3}}:{})};
  const k='const SNAP=(()=>{const F=',i=H.indexOf(k)+k.length,e=H.indexOf(JSON.stringify(D).slice(-60).replace(/</g,'\\u003c'),i);assert(e>i,'저장본 끝을 못 찾음');return H.slice(0,i)+JSON.stringify(o).replace(/</g,'\\u003c')+H.slice(e+JSON.stringify(D).slice(-60).replace(/</g,'\\u003c').length);};
 await ctx.route(u=>u.origin==='http://kgs.test'&&u.pathname==='/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:html()}));
 const open=async(m,q)=>{mode=m;await page.goto(U);await page.evaluate(()=>localStorage.clear());await page.goto(U+(q||''));await page.waitForSelector('.stabs [data-st="room"]');};
 const on=async k=>{await page.waitForSelector('#roomTabs [data-ri="'+k+'"][aria-selected=true]');assert.equal(await page.getAttribute('.stabs [aria-selected=true]','data-st'),'room');assert.equal(await page.isVisible('#totoSec'),k==='toto');assert.equal(await page.locator('.hx-room:not(.hx-draft)').first().isVisible(),k==='room');};
 // 내전 없음: 토토 먼저, 표시 없음
 await open(0);assert.equal(await page.locator('.stabs [data-st=toto]').count(),0);await page.click('.stabs [data-st="room"]');await on('toto');assert(!await page.isVisible('.ri-on'));await page.screenshot({path:out+'/rm-none.png'});await page.click('[data-ri="room"]');await on('room');
 // 팀뽑기가 열리면(직접 고르기 전) 팀 화면으로
 await open(0,'?tab=room');await on('toto');await page.evaluate(()=>{const e=document.getElementById('drPub');e.style.display='';document.dispatchEvent(new Event('kgs-room'));});assert.equal(await page.getAttribute('#roomTabs [aria-selected=true]','data-ri'),'room');
 // 내전 있음: 팀 먼저, 표시·버튼 → 그 방 토토로
 await open(1);await on('room');assert(await page.isVisible('.ri-on'));
 for(const [w,k] of [[1200,'room'],[360,'room'],[360,'toto']]){await page.setViewportSize({width:w,height:900});await page.click('[data-ri="'+k+'"]');await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(400);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침');await page.screenshot({path:out+'/rm-'+k+'-'+w+'.png'});}
 await page.click('[data-ri="room"]');assert(await page.evaluate(()=>{const b=document.querySelector('[data-togo]');return b.offsetHeight<=46&&!!b.closest('.hx-top');}));await page.evaluate(()=>document.documentElement.classList.add('pdark'));await page.click('.stabs [data-st="su"]');await page.evaluate(()=>{localStorage.setItem('kgs-theme','dark');});await page.goto(U+'?tab=room');await on('room');await page.waitForTimeout(500);await page.screenshot({path:out+'/rm-dark.png'});await page.click('[data-togo="q1"]');await on('toto');assert(await page.evaluate(()=>{const t=document.querySelector('#totoSec .to-f').closest('.to-box').getBoundingClientRect().top;return t>=0&&t<200;}));
 // 옛 주소, 새로고침하면 다시 팀 먼저
 await open(1,'?tab=toto');await on('toto');await page.goto(U);await on('room');
 // 방 두 개: 마감된 방에는 버튼 없음, 탭 숫자 2
 await open(3);await on('room');assert.equal(await page.locator('[data-togo]').count(),1);assert.match(await page.textContent('.stabs [data-st="room"]'),/2$/);
 // 설명서 버튼
 await page.click('.stabs [data-st="info"]');await page.click('[data-inf="guide"]');await page.click('[data-gdgo="toto"]');await on('toto');await page.click('.stabs [data-st="info"]');await page.click('[data-gdgo="room"] >> nth=0');await on('room');
 // 보고 있는 동안 마감되면 표시·버튼이 사라짐
 await open(2);await on('room');assert(await page.isVisible('[data-togo]'));await page.waitForSelector('[data-togo]',{state:'hidden',timeout:35000});assert(!await page.isVisible('.ri-on'));
 console.log('이번 내전 OK');};
