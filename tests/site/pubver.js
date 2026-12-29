/* 옛 버전 주인 화면은 공개 저장본(pub/snap)을 덮어쓰지 않음. 버전 = index.html 안의 const BUILD(kgs.py 가 저장할 때 올림).
   서버가 주는 Last-Modified 는 같은 배포라도 주소마다 몇 초 달라서 쓰면 안 됨. node tests/site/run.js tests/site/pubver.js */
const assert=require('assert'),fs=require('fs'),path=require('path');
module.exports=async({ctx,page})=>{const H='https://rkg-gnocchi.github.io/kgs-naejeon/',ROOT=path.resolve(__dirname,'../..'),T0=Date.UTC(2026,11,28,3,0,0);let bd=T0+36e5;
 const html=()=>fs.readFileSync(path.join(ROOT,'index.html'),'utf8').replace(/const BUILD=\d+;/,'const BUILD='+bd+';');
 // 같은 배포인데 '/' 는 '/index.html' 보다 수정 시각이 2초 늦음(실제 GitHub Pages 에서 본 값)
 await ctx.route(H+'**',r=>{const p=new URL(r.request().url()).pathname.replace('/kgs-naejeon/','');if(p===''||p==='index.html')return r.fulfill({contentType:'text/html; charset=utf-8',body:html(),headers:{'last-modified':new Date(T0+(p?0:2000)).toUTCString()}});
  const g=path.join(ROOT,p);return fs.existsSync(g)?r.fulfill({path:g}):r.fulfill({status:404,body:''});});
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 const go=async u=>{await page.goto('about:blank');await page.goto(u);await page.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&PUBREADY&&SGLREADY,null,{timeout:15000});};
 const open=async pub=>{const f={'cfg/roles':{owner:['o@x.com'],editors:[]},'pool/p0':{j:JSON.stringify({n:'가람',t:'골드1',r:'탑',c:'일반'}),u:1}};if(pub)f['sgmeta/pub']={j:JSON.stringify(pub),u:1};
  await page.goto(H);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},f);await go(H);};
 const st=()=>page.evaluate(()=>({v:PUBV,snap:!!__FS['pub/snap'],pub:__FS['sgmeta/pub']&&JSON.parse(__FS['sgmeta/pub'].j),bar:!!document.querySelector('#pubold:not([hidden])')}));
 const saved=()=>page.waitForFunction(()=>window.__FS&&__FS['pub/snap'],null,{timeout:20000});let s;
 // 같은 배포를 다른 주소로 열어도 옛 버전이 아님
 await open(null);await saved();await page.waitForTimeout(300);await go(H+'index.html');await page.waitForTimeout(500);s=await st();assert(!s.bar,'같은 버전인데 옛 버전 안내가 뜸');
 // 전에 Last-Modified 로 적힌 v 만 있으면(b 없음) 값이 아무리 커도 막지 않음. 저장하면 b 가 적히고, 12/28 판 화면(v 로 비교)도 멈추게 v 도 적음
 await open({key:'x',v:bd+9e9});await saved();await page.waitForTimeout(300);s=await st();assert(!s.bar);assert.equal(s.pub.b,bd);assert(s.pub.v>T0+2000);
 // 더 새 버전이 저장한 적이 있음 → 저장 안 함(버튼을 눌러도), 안내가 뜸
 await open({key:'x',slk:'y',b:bd+6e4});await page.waitForSelector('#pubold button');await page.waitForTimeout(8000);await page.evaluate(()=>autoPublish(true));s=await st();assert.equal(s.v,bd);assert.equal(s.snap,false,'옛 버전이 저장함');assert.equal(s.pub.key,'x');assert(s.bar);
 for(const w of [1200,360]){await page.setViewportSize({width:w,height:800});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+w);}
 // 새 버전을 받으면(새로고침) 안내가 사라지고 저장됨
 bd+=12e4;await Promise.all([page.waitForNavigation(),page.click('#pubold button')]);await saved();await page.waitForTimeout(300);s=await st();assert.equal(s.pub.b,bd);assert(!s.bar);
 // 열려 있는 동안 더 새 버전이 저장하면 바로 멈춤
 await page.evaluate(b=>{firebase.firestore().doc('sgmeta/pub').set({j:JSON.stringify({key:'z',b}),u:1});},bd+1000);await page.waitForSelector('#pubold:not([hidden])');await page.waitForTimeout(8000);s=await st();assert.equal(s.pub.key,'z','옛 버전이 다시 덮어씀');
 console.log('옛 버전 저장 막기 OK');};
