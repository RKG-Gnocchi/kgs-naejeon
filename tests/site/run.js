/* 사이트 테스트 실행기: node tests/site/run.js <테스트파일.js> [--live]
   - 가짜 Firebase(fakefb.js)로 index.html 을 http://kgs.test/ 에 띄움. 데이터는 localStorage 'fakefs' 에 넣음
   - --live : tests/site/out/index-live.html(실제 공개 저장본을 넣은 공개 화면, live.py 로 만듦)을 띄움
   - Data Dragon 은 기본으로 가짜(ddmock.js). 끝나면 콘솔 오류를 출력 */
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
const ROOT=path.resolve(__dirname,'../..'),FAKE=fs.readFileSync(__dirname+'/fakefb.js','utf8'),LIVE=process.argv.includes('--live');
(async()=>{const b=await chromium.launch(process.argv.includes('--bars')?{ignoreDefaultArgs:['--hide-scrollbars']}:{});const ctx=await b.newContext();
await ctx.route(/gstatic\.com\/firebasejs\/.*firebase-app-compat\.js/,r=>r.fulfill({contentType:'application/javascript',body:FAKE}));
await ctx.route(/gstatic\.com\/firebasejs\/.*(auth|firestore|app-check)-compat\.js/,r=>r.fulfill({contentType:'application/javascript',body:''}));
await ctx.route(/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net|script\.google\.com|communitydragon\.org/,r=>r.fulfill({body:''}));
if(LIVE)await ctx.route(/firestore\.googleapis\.com/,r=>r.fulfill({status:404,body:''}));
await ctx.route('http://kgs.test/**',r=>{const u=new URL(r.request().url());const f=u.pathname==='/'?(LIVE?path.join(__dirname,'out/index-live.html'):path.join(ROOT,'index.html')):path.join(ROOT,u.pathname);if(fs.existsSync(f))r.fulfill({path:f});else r.fulfill({status:404,body:''});});
const errs=[];const page=await ctx.newPage();page.on('pageerror',e=>errs.push('PAGEERR '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|404/.test(m.text()))errs.push(m.text());});
await require('./ddmock.js')({page});
const step=require(path.resolve(process.argv[2]));/* 탭 고르기: 왼쪽 메뉴로. 넓은 화면(≥1024px)은 펼쳐진 목록에서 바로, 좁으면 ☰ 를 눌러 열고 고름 */
const tab=async k=>{const x='[data-nv="'+k+'"]';await page.waitForSelector('[data-st="'+k+'"],[data-tabgrp="'+k+'"]',{state:'attached'});if(await page.evaluate(()=>document.documentElement.classList.contains('nv-pin')))return page.click(x);await page.click('.nv-btn');await page.click(x);await page.waitForFunction(()=>getComputedStyle(document.querySelector('.nv')).visibility==='hidden');};
await step({b,ctx,page,errs,tab,out:path.join(__dirname,'out')});
console.log('errors:',errs.length?errs.join('\n'):'none');await b.close();})().catch(e=>{console.error(e);process.exit(1);});
