/* 운영진 화면 틀: 묶은 탭(7개)·안쪽 탭·옛 주소·마지막 화면 기억·도움말·규칙 접기·머리 한 줄. node tests/site/run.js tests/site/staff.js */
const assert=require('assert');
module.exports=async({page,errs,out})=>{const N=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오'],J=o=>({j:JSON.stringify(o),u:1}),t=Date.now(),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}},U='http://kgs.test/';
 N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'탑',c:'일반'});});fs['games/g1']=J({w:N.slice(0,5),l:N.slice(5),t:t-9e6,m:1});
 fs['rooms/r1']=J({n:'월요일 내전',t,mode:3,pickAt:t,pick:{L:[0,1,2,3,4].map(i=>[N[i],0,0,1,N[i+5],0,0,1]),s:[5,5],ch:[],nm:[]}});
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 await page.setViewportSize({width:1200,height:900});await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);
 const load=async h=>{await page.goto('about:blank');await page.goto(U+(h||''));await page.waitForSelector('[data-tabgrp="set"]:not([hidden])',{state:'attached'});await page.waitForTimeout(300);};
 const vis=q=>page.$$eval(q,L=>L.filter(x=>x.offsetWidth).map(x=>x.firstChild.textContent)),on=()=>page.evaluate(()=>[curTab(),document.querySelector('.tabs [aria-selected=true]').dataset.tabgrp,[...document.querySelectorAll('.gtabs [aria-selected=true]')].filter(b=>b.offsetWidth).map(b=>b.firstChild.textContent).join()]);
 await load();assert.deepEqual(await vis('.tabs button'),['오늘의 내전','기록','모의 밴픽','기사단원','대회','건의함','설정']);
 assert.deepEqual(await vis('.gtabs button'),['내전 신청','내전 방','이벤트 내전','내전 토토']);assert.deepEqual(await on(),['today','today','내전 방']);
 // 안쪽 탭
 await page.click('.gtabs [data-tabbtn="event"]');assert.deepEqual(await on(),['event','today','이벤트 내전']);assert(await page.isVisible('#evnew'));
 await page.click('[data-tvb="toto"]');assert.deepEqual(await on(),['today','today','내전 토토']);assert(await page.isVisible('#totoadm'));
 await page.click('[data-tvb="signup"]');assert.deepEqual(await on(),['today','today','내전 신청']);assert(await page.isVisible('#sgsec'));
 for(const [g,k,l] of [['rec','records','내전 기록'],['comp','league','리그전'],['set','rules','규칙']]){await page.click('[data-tabgrp="'+g+'"]');assert.deepEqual(await on(),[k,g,l]);}
 for(const g of ['vb','pool','sugg']){await page.click('[data-tabgrp="'+g+'"]');assert.deepEqual(await on(),[g,g,'']);assert(await page.isHidden('.gtabs'));}
 // 마지막에 본 안쪽 화면 기억 + 새로고침 + 옛 주소
 await page.click('[data-tabgrp="rec"]');await page.click('.gtabs [data-tabbtn="cal"]');await page.click('[data-tabgrp="pool"]');await page.click('[data-tabgrp="rec"]');assert.deepEqual(await on(),['cal','rec','달력']);
 await load();assert.deepEqual(await on(),['cal','rec','달력']);
 for(const [h,w] of [['dc',['dc','set','디스코드']],['bet',['bet','comp','솔랭 챌린지']],['event',['event','today','이벤트 내전']],['records',['records','rec','내전 기록']]]){await load('#'+h);assert.deepEqual(await on(),w);}
 // 이벤트 방 열기 → 내전 방으로
 await load('#event');await page.click('#evnew');await page.waitForTimeout(300);assert.deepEqual(await on(),['today','today','내전 방']);
 // 도움말·규칙 접기
 const hp=page.locator('#roomsec .hh');assert(await hp.locator('p').isHidden());await hp.locator('summary').click();assert(await hp.locator('p').isVisible());
 await load('#rules');const body=page.locator('.rules>.rbox').first().locator('table').first(),h3=page.locator('.rules>.rbox>h3').first();assert(await body.isHidden());await h3.click();assert(await body.isVisible());await h3.press('Enter');assert(await body.isHidden());
 await page.click('#rfold');assert(await body.isVisible());assert.equal(await page.textContent('#rfold'),'모두 접기');await page.click('#rfold');assert(await body.isHidden());
 // 너비별: 가로 넘침·머리 한 줄·방 이름·입력칸
 for(const w of [1200,760,390,360]){await page.setViewportSize({width:w,height:900});await load('#today');
  const r=await page.evaluate(()=>{const q=s=>document.querySelector(s).getBoundingClientRect(),h=q('header.top h1'),c=document.querySelector('header.top .nv-cur'),e=c.offsetWidth?c.getBoundingClientRect():h/* 폰: 제목 + 지금 탭 이름 */,b=q('header.top .pgrp');return {one:Math.abs((h.top+e.bottom)/2-(b.top+b.bottom)/2)<6&&e.right<=b.left,rt:q('.rm .rt').width,top:Math.round(q('.tp.on').top)};});
  assert(r.one,'머리가 한 줄이 아님 '+w);assert(r.rt>150,'방 이름 칸이 좁음 '+w+' '+r.rt);console.log(w,'내용 시작',r.top);
  for(const k of await page.evaluate(()=>TABS)){await page.evaluate(k=>{setTab(k,true);scrollTo(0,0);},k);await page.waitForTimeout(120);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+w+' '+k);if(w===1200||w===390)await page.screenshot({path:out+'/st-'+w+'-'+k+'.png'});
   if(k==='bet')assert(await page.evaluate(()=>{const t=document.querySelector('.betf textarea').getBoundingClientRect(),b=document.querySelector('.betbox').getBoundingClientRect();return t.right<=b.right-8;}),'내기 규칙 칸 넘침');}}
 console.log('운영진 화면 틀 OK',errs.length);};
