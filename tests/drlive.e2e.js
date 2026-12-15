/* node tests/drlive.e2e.js — 실시간 팀장 뽑기: 운영진 화면(시작·PIN·inbox 처리·직접 팀 짜기 반영) + 팀장 두 명의 공개 화면(PIN·차례·뽑기)
 * 가짜 Firebase 는 페이지마다 따로라서, 테스트가 pub/drlive(운영진→공개)와 inbox(공개→운영진)를 중계한다 */
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const ROOT=path.resolve(__dirname,'..'),FAKE=fs.readFileSync(path.join(__dirname,'fake-firebase.js'),'utf8');
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}r.writeHead(200,{'content-type':p.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8'});fs.createReadStream(f).pipe(r);});
const errs=[];
async function page(br,B,user,tag){const ctx=await br.newContext({viewport:{width:430,height:900}});
  await ctx.addInitScript(([s,u])=>{window.__SEED=s;window.__USER=u;},[{'cfg/roles':{owner:['owner@test.kr'],editors:[]}},user]);
  await ctx.route('https://www.gstatic.com/**',rt=>rt.fulfill({contentType:'text/javascript',body:rt.request().url().includes('app-compat')?FAKE:''}));
  await ctx.route(/fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr|firestore\.googleapis|script\.google\.com/,rt=>rt.fulfill({contentType:'text/css',body:''}));
  const P=await ctx.newPage();P.on('console',m=>{if(m.type()==='error')errs.push(tag+': '+m.text());});P.on('pageerror',e=>errs.push(tag+': '+e.message));
  await P.goto(B+'/index.html');return P;}
(async()=>{await new Promise(r=>srv.listen(0,r));const B='http://localhost:'+srv.address().port,br=await chromium.launch();
  const O=await page(br,B,{uid:'u1',email:'owner@test.kr',displayName:'주인'},'운영진');await O.waitForSelector('#drlb',{state:'attached',timeout:15000});
  await O.click('#rnew');await O.waitForSelector('#roomView:not([hidden])',{timeout:8000});await O.waitForTimeout(500);
  const names=await O.evaluate(()=>{const N=SNAP.bp.slice(0,10);N.forEach((x,i)=>{rows[i]={n:x[0],t:x[1],r:x[2],c:x[3],a:''};});return N.map(x=>x[0]);});
  await O.click('#drlb');
  await O.selectOption('#drlca',names[0]);await O.selectOption('#drlcb',names[1]);await O.selectOption('#drlcf','a');await O.click('[data-drla="start"]');
  await O.waitForFunction(()=>window.__STORE.has('pub/drlive'));
  const st=await O.evaluate(()=>JSON.parse(window.__STORE.get('meta/drl').j)),pub0=await O.evaluate(()=>window.__STORE.get('pub/drlive').j);
  assert.ok(!pub0.includes(st.pin.a)||!pub0.includes('pin'),'공개판에 PIN 없음');assert.ok(!JSON.parse(pub0).pin);
  const QA=await page(br,B,null,'A팀장'),QB=await page(br,B,null,'B팀장');
  /* 중계: 운영진 pub/drlive → 팀장 화면, 팀장 inbox → 운영진 */
  let relay=true,sent=new Set();
  (async()=>{while(relay){try{const j=await O.evaluate(()=>{const d=window.__STORE.get('pub/drlive');return d&&d.j;});
      for(const Q of [QA,QB]){await Q.evaluate(j=>{const d=window.__STORE.get('pub/drlive');if(j&&(!d||d.j!==j))firebase.firestore().doc('pub/drlive').set({j,u:Date.now()});},j);
        const ib=await Q.evaluate(()=>[...window.__STORE.entries()].filter(([k])=>k.startsWith('inbox/')).map(([k,v])=>[k,v.c]));
        for(const [k,c] of ib){if(sent.has(k))continue;sent.add(k);await O.evaluate(([k,c])=>firebase.firestore().doc(k).set({c,t:firebase.firestore.FieldValue.serverTimestamp()}),[k,c]);}}}catch(_){}
    await new Promise(r=>setTimeout(r,150));}})();
  for(const Q of [QA,QB])await Q.waitForSelector('#drLive .drl-hd',{timeout:15000});
  assert.equal(await QA.evaluate(()=>document.querySelector('.stabs [aria-selected="true"]').textContent),'팀장 뽑기','처음 보면 팀장 뽑기 탭으로');
  const login=async(Q,t,pin)=>{await Q.selectOption('#drlt',t);await Q.fill('#drlpin',pin);await Q.click('[data-drlin]');};
  await login(QA,'a',st.pin.a);await login(QB,'b',st.pin.b==='1111'?'2222':'1111'); /* B는 일부러 틀린 PIN */
  assert.equal(await QB.locator('[data-drlsel]:not([disabled])').count(),0,'상대 차례에는 못 고름');
  const pubP=()=>O.evaluate(()=>JSON.parse(window.__STORE.get('pub/drlive').j));
  const pick=async Q=>{const k=(await pubP()).p.length;if(!(await Q.locator('[data-drlsel].sel').count()))await Q.click('[data-drlsel]:not([disabled]) >> nth=0');await Q.click('[data-drlgo]');
    await O.waitForFunction(k=>JSON.parse(window.__STORE.get('pub/drlive').j).p.length>k,k,{timeout:8000});for(const X of [QA,QB])await X.waitForFunction(k=>document.querySelectorAll('#drLive .bd-drq li.done').length>k,k,{timeout:8000});};
  await pick(QA);
  /* B: 틀린 PIN → 거절 안내 → 다시 들어가서 뽑기 */
  await QB.waitForSelector('[data-drlsel]:not([disabled])');await QB.click('[data-drlsel]:not([disabled]) >> nth=0');await QB.click('[data-drlgo]');
  await QB.waitForSelector('.drl-msg.bad:has-text("PIN이 틀렸어요")',{timeout:8000});assert.equal((await pubP()).p.length,1);
  await QB.click('[data-drlout]');await login(QB,'b',st.pin.b);
  const order=[];for(let j=1;j<8;j++){const t=['a','b','b','a','a','b','b','a'][j];order.push(t);await (t==='a'?QA:QB).waitForSelector('[data-drlsel]:not([disabled])',{timeout:8000});await pick(t==='a'?QA:QB);}
  const fin=await pubP();assert.equal(fin.p.length,8);assert.ok(await QA.isVisible('text=뽑기 끝'));
  const S=await O.evaluate(()=>window.__drl.state());const tm=t=>[t==='a'?S.ca:S.cb].concat(S.p.filter((n,i)=>['a','b','b','a','a','b','b','a'][i]===t));
  /* 운영진: 직접 팀 짜기에 넣기 */
  await O.waitForSelector('[data-drla="man"]');await O.click('[data-drla="man"]');const man=await O.evaluate(()=>man);
  assert.deepEqual(man.b.slice().sort(),tm('a').slice().sort());assert.deepEqual(man.r.slice().sort(),tm('b').slice().sort());
  fs.mkdirSync(path.join(ROOT,'tests','shots'),{recursive:true});await QA.locator('#drLive').screenshot({path:path.join(ROOT,'tests','shots','drlive-cap.png')});await O.locator('#drl').screenshot({path:path.join(ROOT,'tests','shots','drlive-admin.png')});
  await O.click('[data-drla="end"]');await O.waitForFunction(()=>JSON.parse(window.__STORE.get('pub/drlive').j).on===0);
  relay=false;await new Promise(r=>setTimeout(r,300));
  const bad=errs.filter(e=>!/ERR_TUNNEL|Failed to load resource/.test(e));assert.deepEqual(bad,[]);
  await br.close();srv.close();console.log('ok 실시간 팀장 뽑기: PIN 숨김·차례 잠금·틀린 PIN 거절·1-2-2-2-1·직접 팀 짜기 반영·콘솔 오류 없음');})().catch(e=>{console.error(e);console.error(errs);process.exit(1);});
