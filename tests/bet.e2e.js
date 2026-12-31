/* node tests/bet.e2e.js — 솔랭 챌린지: 운영진 화면(대결 방식·참가자 모두 삭제)과 공개 bet.html(개인전이면 팀 숨김). 솔랭 서버(Apps Script)는 가짜 */
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const ROOT=path.resolve(__dirname,'..'),FAKE=fs.readFileSync(path.join(__dirname,'fake-firebase.js'),'utf8');
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':p.endsWith('.html')?'text/html; charset=utf-8':p.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});fs.createReadStream(f).pipe(r);});
const now=Date.now(),S=(lp,w,l)=>[[now-864e5,'GOLD','II',lp,w,l],[now-36e5,'GOLD','I',lp+30,w+3,l+1]];
function server(kind,newSrv){const st={rule:{title:'테스트 챌린지',from:now-2*864e5,to:now+5*864e5,min:0,stake:'피자',note:'',max:20,open:true,mode:'lp',ts:'sum'},
  players:[{n:'가람',g:'가람#KR1',t:'블루팀',s:S(10,10,10)},{n:'나래',g:'나래#KR1',t:'레드팀',s:S(40,5,5)},{n:'다온',g:'다온#KR1',t:'블루팀',s:S(70,2,2)}],posts:[]};
  if(newSrv)st.rule.kind=kind;return st;}
async function run(br,B,newSrv){const st=server('team',newSrv),errs=[];
  const ctx=await br.newContext({viewport:{width:1280,height:900}});
  await ctx.addInitScript(([s,u])=>{window.__SEED=s;window.__USER=u;},[{'cfg/roles':{owner:['owner@test.kr'],editors:[]}},{uid:'u1',email:'owner@test.kr',displayName:'주인'}]);
  await ctx.route('https://www.gstatic.com/**',rt=>rt.fulfill({contentType:'text/javascript',body:rt.request().url().includes('app-compat')?FAKE:''}));
  await ctx.route(/fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|firestore\.googleapis|communitydragon|ddragon/,rt=>rt.fulfill({contentType:'text/css',body:''}));
  await ctx.route(/script\.google\.com/,async rt=>{const q=rt.request();
    if(q.method()==='POST'){const b=JSON.parse(q.postData()||'{}');st.posts.push(b);let o={ok:true,msg:'ok'};
      if(b.op==='rule'){Object.assign(st.rule,b.rule);if(!newSrv)delete st.rule.kind;}
      else if(b.op==='delall'){if(newSrv){o.msg='참가자 '+st.players.length+'명과 그 기록을 모두 지웠어요.';st.players=[];}else o={ok:false,msg:'알 수 없는 관리 요청이에요.'};}
      else if(b.op==='del'){st.players=st.players.filter(p=>p.n!==b.n);}
      return rt.fulfill({contentType:'application/json',body:JSON.stringify(o)});}
    return rt.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,ver:'t',grace:6e5,rule:st.rule,status:{at:now,err:''},players:st.players,spons:[],now:Date.now()})});});
  const P=await ctx.newPage();P.on('console',m=>{if(m.type()==='error')errs.push(m.text());});P.on('pageerror',e=>errs.push(e.message));
  await P.goto(B+'/index.html#bet');await P.waitForSelector('#betsec:not([hidden])',{state:'attached',timeout:15000});await P.click('[data-tabbtn="bet"]');await P.waitForSelector('#betlist li[data-n]');
  assert.ok(await P.isVisible('.betauto'),'팀전: 팀 자동 짜기 보임');
  await P.selectOption('[name="kind"]','solo');assert.ok(!(await P.isVisible('.betauto')),'개인전 고르면 바로 숨김');assert.ok(!(await P.isVisible('#betlist [data-tm]')));
  await P.click('#betrule button.go');await P.waitForTimeout(500);assert.equal(st.posts.find(x=>x.op==='rule').rule.kind,'solo');
  if(newSrv)assert.equal(st.rule.kind,'solo');else assert.ok((await P.textContent('#betold')).includes('대결 방식'),'예전 서버 경고');
  P.once('dialog',d=>d.accept('아니'));await P.click('#betdelall');await P.waitForTimeout(300);assert.equal(st.players.length,3,'확인 문구 틀리면 안 지움');
  P.once('dialog',d=>d.accept('모두 삭제'));await P.click('#betdelall');await P.waitForFunction(()=>!document.querySelector('#betlist li[data-n]'),null,{timeout:8000});
  assert.equal(st.players.length,0);if(!newSrv)assert.equal(st.posts.filter(x=>x.op==='del').length,3,'예전 서버는 한 명씩');
  await P.screenshot({path:path.join(ROOT,'tests','shots','admin-bet-'+(newSrv?'new':'old')+'.png')});
  await ctx.close();return errs;}
async function pub(br,B,kind){const st=server(kind,true),errs=[];const ctx=await br.newContext({viewport:{width:1280,height:900}});
  await ctx.route(/fonts\.googleapis|fonts\.gstatic/,rt=>rt.fulfill({contentType:'text/css',body:''}));
  await ctx.route(/script\.google\.com/,rt=>rt.fulfill({contentType:'application/json',body:JSON.stringify({ok:true,ver:'t',grace:6e5,rule:st.rule,status:{at:now,err:''},players:st.players,spons:[],now:Date.now()})}));
  const P=await ctx.newPage();P.on('pageerror',e=>errs.push(e.message));P.on('console',m=>{if(m.type()==='error')errs.push(m.text());});await P.goto(B+'/bet.html');await P.waitForTimeout(1500);
  if(kind==='team'){await P.evaluate(()=>localStorage.setItem('kgs-theme','dark'));await P.reload();await P.waitForTimeout(1500);await P.screenshot({path:path.join(ROOT,'tests','shots','bet-dark.png'),fullPage:false});await P.evaluate(()=>localStorage.removeItem('kgs-theme'));await P.reload();await P.waitForTimeout(1200);}
  const teamVis=await P.isVisible('#teamcard'),tags=await P.$$eval('.tm',e=>e.length);await P.screenshot({path:path.join(ROOT,'tests','shots','bet-'+kind+'.png'),fullPage:true});await ctx.close();return {teamVis,tags,errs};}
(async()=>{await new Promise(r=>srv.listen(0,r));const B='http://localhost:'+srv.address().port,br=await chromium.launch();fs.mkdirSync(path.join(ROOT,'tests','shots'),{recursive:true});
  let e=await run(br,B,true);assert.deepEqual(e,[]);console.log('ok 운영진: 대결 방식 저장·개인전이면 팀 칸 숨김·참가자 모두 삭제(새 서버)');
  e=await run(br,B,false);assert.deepEqual(e,[]);console.log('ok 운영진: 예전 서버면 경고·한 명씩 삭제');
  let r=await pub(br,B,'team');assert.ok(r.teamVis&&r.tags>0);assert.deepEqual(r.errs,[]);console.log('ok bet.html 팀전: 팀 순위·팀 표시');
  r=await pub(br,B,'solo');assert.ok(!r.teamVis&&r.tags===0);assert.deepEqual(r.errs,[]);console.log('ok bet.html 개인전: 팀 순위·팀 표시 숨김');
  await br.close();srv.close();console.log('모두 통과');})().catch(e=>{console.error(e);process.exit(1);});
