/* node tests/draft.e2e.js — 공개 화면 팀짜기 보드의 팀장 뽑기(1-2-2-2-1). 가짜 Firebase, 로그인 안 함 */
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const ROOT=path.resolve(__dirname,'..'),FAKE=fs.readFileSync(path.join(__dirname,'fake-firebase.js'),'utf8');
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':p.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8'});fs.createReadStream(f).pipe(r);});
(async()=>{await new Promise(r=>srv.listen(0,r));const B='http://localhost:'+srv.address().port,br=await chromium.launch(),errs=[];
  const ctx=await br.newContext({viewport:{width:1280,height:900}});
  await ctx.addInitScript(()=>{window.__SEED={};window.__USER=null;});
  await ctx.route('https://www.gstatic.com/**',rt=>rt.fulfill({contentType:'text/javascript',body:rt.request().url().includes('app-compat')?FAKE:''}));
  await ctx.route(/fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|firestore\.googleapis/,rt=>rt.fulfill({contentType:'text/css',body:''}));
  const P=await ctx.newPage();P.on('console',m=>{if(m.type()==='error')errs.push(m.text());});P.on('pageerror',e=>errs.push(e.message));
  await P.goto(B+'/index.html');await P.waitForSelector('#bdBoard',{state:'attached',timeout:15000});
  await P.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='팀짜기 보드');if(b)b.click();});
  const names=await P.evaluate(()=>bdP().slice(0,10).map(p=>p.n));assert.equal(names.length,10);
  await P.evaluate(N=>{N.forEach(n=>bdAdd({n}));bdDraw();},names);assert.equal(await P.evaluate(()=>BD.ppl.length),10);
  await P.selectOption('#bdca',names[0]);await P.selectOption('#bdcb',names[1]);await P.selectOption('#bdcf','a');await P.click('[data-act="drgo"]');
  const team=()=>P.evaluate(()=>({a:BD.a.filter(Boolean).length,b:BD.b.filter(Boolean).length,t:bdDrTurn()}));
  assert.deepEqual(await team(),{a:1,b:1,t:'a'});
  // 차례가 아닌 팀 칸에 끌어 놓기는 막힘
  await P.evaluate(n=>bdPut(n,'b',BD.b.indexOf('')),names[2]);assert.deepEqual(await team(),{a:1,b:1,t:'a'});
  const want=['a','b','b','a','a','b','b','a'],got=[];
  for(let j=0;j<8;j++){const t=(await team()).t;got.push(t);await P.click('.bd-chips .bd-chip >> nth=0');}
  assert.deepEqual(got,want,'1-2-2-2-1 순서');const f=await team();assert.deepEqual(f,{a:5,b:5,t:''});
  // 다른 팀으로 옮기기 막힘, 같은 팀 안 바꾸기는 됨
  const before=await P.evaluate(()=>JSON.stringify([BD.a,BD.b]));await P.evaluate(()=>bdPut(BD.a[0],'b',0));assert.equal(await P.evaluate(()=>JSON.stringify([BD.a,BD.b])),before);
  await P.evaluate(()=>bdPut(BD.a[0],'a',1));const a2=await P.evaluate(()=>BD.a.slice());assert.notEqual(JSON.stringify(a2),JSON.parse(before)[0]&&JSON.stringify(JSON.parse(before)[0]));
  // 되돌리기, 저장 후 새로고침해도 유지
  await P.click('[data-act="drundo"]');assert.deepEqual(await team(),{a:4,b:5,t:'a'});
  await P.reload();await P.waitForSelector('#bdBoard',{state:'attached'});assert.deepEqual(await team(),{a:4,b:5,t:'a'});
  assert.ok((await P.evaluate(()=>bdText())).includes('팀장 '+names[0]));
  await P.evaluate(()=>{const b=[...document.querySelectorAll('button')].find(x=>x.textContent.trim()==='팀짜기 보드');if(b)b.click();});
  fs.mkdirSync(path.join(ROOT,'tests','shots'),{recursive:true});await P.locator('#bdBoard').screenshot({path:path.join(ROOT,'tests','shots','draft.png')});
  await P.click('[data-act="droff"]');await P.click('[data-act="droff"]');assert.equal(await P.evaluate(()=>BD.dr),null);
  assert.deepEqual(errs,[]);await br.close();srv.close();console.log('ok 팀장 뽑기: 1-2-2-2-1·팀 고정·되돌리기·저장·해제, 콘솔 오류 없음');})().catch(e=>{console.error(e);process.exit(1);});
