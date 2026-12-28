/* 옛 버전 주인 화면은 공개 저장본(pub/snap)을 덮어쓰지 않음. 버전 = index.html 의 Last-Modified. node tests/site/run.js tests/site/pubver.js */
const assert=require('assert'),fs=require('fs'),path=require('path');
module.exports=async({ctx,page})=>{const H='https://rkg-gnocchi.github.io/kgs-naejeon/',ROOT=path.resolve(__dirname,'../..');let lm=Date.UTC(2026,11,28,3,0,0);
 await ctx.route(H+'**',r=>{const f=path.join(ROOT,new URL(r.request().url()).pathname.replace('/kgs-naejeon/','')||'index.html'),g=f.endsWith(path.sep)||f===ROOT?path.join(ROOT,'index.html'):f;return fs.existsSync(g)?r.fulfill({path:g,headers:{'last-modified':new Date(lm).toUTCString()}}):r.fulfill({status:404,body:''});});
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 const open=async pub=>{const f={'cfg/roles':{owner:['o@x.com'],editors:[]},'pool/p0':{j:JSON.stringify({n:'가람',t:'골드1',r:'탑',c:'일반'}),u:1}};if(pub)f['sgmeta/pub']={j:JSON.stringify(pub),u:1};
  await page.goto(H);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},f);await page.goto('about:blank');await page.goto(H);await page.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&PUBREADY&&SGLREADY,null,{timeout:15000});};
 const st=()=>page.evaluate(()=>({v:PUBV,snap:!!__FS['pub/snap'],pub:__FS['sgmeta/pub']&&JSON.parse(__FS['sgmeta/pub'].j),bar:!!document.querySelector('#pubold:not([hidden])')}));
 // 더 새 버전이 저장한 적이 있음 → 저장 안 함(버튼을 눌러도), 안내가 뜸
 await open({key:'x',slk:'y',v:lm+6e4});await page.waitForSelector('#pubold button');await page.waitForTimeout(8000);await page.evaluate(()=>autoPublish(true));let s=await st();assert.equal(s.v,lm);assert.equal(s.snap,false,'옛 버전이 저장함');assert.equal(s.pub.key,'x');assert(s.bar);
 for(const w of [1200,360]){await page.setViewportSize({width:w,height:800});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+w);}
 // 새 버전을 받으면(새로고침) 안내가 사라지고 저장됨
 lm+=12e4;await Promise.all([page.waitForNavigation(),page.click('#pubold button')]);await page.waitForFunction(()=>window.__FS&&__FS['pub/snap'],null,{timeout:20000});await page.waitForTimeout(300);s=await st();assert.equal(s.pub.v,lm);assert(!s.bar);
 // 열려 있는 동안 더 새 버전이 저장하면 바로 멈춤
 await page.evaluate(v=>{firebase.firestore().doc('sgmeta/pub').set({j:JSON.stringify({key:'z',v}),u:1});},lm+1000);await page.waitForSelector('#pubold:not([hidden])');await page.waitForTimeout(8000);s=await st();assert.equal(s.pub.key,'z','옛 버전이 다시 덮어씀');
 // 버전 표시가 없는 옛 기록 위에는 저장됨
 await open({key:'x'});await page.waitForFunction(()=>window.__FS&&__FS['pub/snap'],null,{timeout:20000});assert(!(await st()).bar);
 console.log('옛 버전 저장 막기 OK');};
