/* 이벤트 내전은 전적에만: 기록실 전적(날짜별 목록·빌드·룬 표)·내 점수(사용 챔피언 판별 빌드·이벤트 전적 칸)에 보이고,
   점수·승률·그날의 MVP·어워드 숫자에는 안 들어가는지. node tests/site/run.js tests/site/evrec.js */
const assert=require('assert'),fs=require('fs');
const src=fs.readFileSync(__dirname+'/build.js','utf8'),{W,L,game}=new Function(src.slice(src.indexOf('const X='),src.indexOf('module.exports'))+';return {W,L,game};')();
module.exports=async({page,ctx,errs,out})=>{const T=Date.UTC(2026,11,27,12),D=864e5,J=o=>({j:JSON.stringify(o),u:1}),F0={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 W.concat(L).forEach((n,i)=>{F0['pool/p'+i]=J({n,t:'에메랄드2',r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반',a:'',g:n+'#KR1'});});
 const GS={a0:game(T-39*D,false,'none'),a1:game(T-36*D,true,'old'),b1:game(T,false,'',{m:3,room:'r1'}),b2:game(T+36e5,false,'alt',{m:3,room:'r1'})};
 /* 이벤트 두 판: 같은 날(12/27) 랜덤 챔프(새벽기사 = 다리우스, 진 팀) · 라이벌 대전(새벽기사 = 잭스) */
 const e1=game(T+1.5*36e5,true,'',{map:'evt',ev:'rnd'});e1.pc['새벽기사']='다리우스';const e2=game(T+2.5*36e5,false,'',{map:'evt',ev:'riv',riv:{L:0,a:'새벽기사',b:'붉은망토'}});
 Object.entries(Object.assign({},GS,{e1,e2})).forEach(([k,g])=>{F0['games/'+k]=J(g);});
 const own=await ctx.newPage();own.on('pageerror',e=>errs.push('운영진 '+e.message));await own.addInitScript(f=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};localStorage.setItem('fakefs',f);},JSON.stringify(F0));
 await own.goto('http://kgs.test/');await own.waitForFunction(()=>typeof relPack==='function'&&!SNAPMODE&&games.length===4&&EVG.length===2&&pool.length===10,null,{timeout:15000});
 const R=await own.evaluate(async()=>{const D=relData();return {rel:await relPack(),bp:bpSnap(),n:D.games.length,ev:D.ev.map(g=>[g.d,g.ev,g.w.length,!!g.b,g.riv&&g.riv.a]),rs:JSON.stringify(roster['새벽기사']||{})};});
 assert.equal(R.n,4,'점수·통계용 경기는 협곡만');assert.deepEqual(R.ev,[['12/27','rnd',5,true,undefined],['12/27','riv',5,true,'새벽기사']]);await own.close();
 let S0=null;await page.goto('http://kgs.test/');S0=await page.evaluate(()=>SNAP);const snap=Object.assign({},S0,{rel:R.rel,bp:R.bp});delete snap.mp;
 await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:JSON.stringify(snap)}}})}));
 for(const [w,th] of [[1200,'light'],[390,'dark']]){await page.setViewportSize({width:w,height:900});await page.evaluate(t=>{localStorage.setItem('kgs-theme',t);localStorage.setItem('lol-my','새벽기사');localStorage.removeItem('rel-mon');},th);
  /* 기록실 전적 */
  await page.goto('http://kgs.test/?tab=rel');const f=page.frameLocator('#relFrame');await f.locator('[data-tab="tl"]').click();await f.locator('.tle').first().waitFor();
  const c=f.locator('.tlc').first();assert.match(await c.locator('.tlh').innerText(),/12\/27\s*협곡 2판 · 이벤트 2판 · 10명 · 그날의 MVP/);
  const lines=await c.locator('.tlm').evaluateAll(a=>a.map(x=>x.classList.contains('tle')?'E:'+x.querySelector('.pill.ev').textContent:'M'));assert.deepEqual(lines,['M','E:이벤트 · 랜덤 챔프','E:이벤트 · 라이벌 대전 (탑: 새벽기사 vs 붉은망토)']);
  assert.match(await c.locator('.tle').first().innerText(),/MVP[\s\S]*이벤트 · 랜덤 챔프/);
  /* 11월만 보면 12/27 이벤트는 안 나옴 */await f.locator('#mons [data-mon$="-11"]').first().click();await f.locator('[data-tab="tl"]').click();await f.locator('.tlc').first().waitFor();assert.equal(await f.locator('.tle').count(),0);await f.locator('#mons [data-mon$="-12"]').first().click();await f.locator('[data-tab="tl"]').click();await f.locator('.tle').first().waitFor();assert.equal(await f.locator('.tle').count(),2);await f.locator('#mons [data-mon=""]').first().click();await f.locator('[data-tab="tl"]').click();await f.locator('.tle').first().waitFor();
  await c.locator('.tle .tlgo').first().click();await f.locator('.bx-w .bx-r').first().waitFor();assert.match(await f.locator('.bx-w .bx-mvl').innerText(),/이벤트 판이라 인분 없이[\s\S]*점수·어워드에는 안 들어가요/);
  assert.equal(await f.locator('.bx-w .bx-r').count(),10);await page.screenshot({path:out+'/evrec-tl-'+w+'.png',fullPage:false});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'가로 넘침');
  /* 내 점수 */
  await page.goto('http://kgs.test/?tab=me');const m=page.locator('[data-mxn]');await m.locator('.mx-ch').waitFor();
  assert.match(await m.locator('.mx-ch [data-mxc]').first().innerText(),/잭스[\s\S]*4판 · 75%/,'판수·승률은 협곡만');
  const ev=m.locator('.mx-ch button.ev');assert.equal(await ev.count(),1);assert.match(await ev.innerText(),/다리우스[\s\S]*이벤트 1판[\s\S]*이벤트에서만/);
  assert.match(await m.locator('.mx-pn h3').innerText(),/4판 3승 1패[\s\S]*이벤트 1판은 목록에만/);assert.equal(await m.locator('.bx-gl .bx-g').count(),5);assert.equal(await m.locator('.bx-gl .bx-evt').count(),1);assert.match(await m.locator('.bx-gl .bx-evt').innerText(),/이벤트 · 라이벌 대전/);
  /* 이름표가 짧아서 골드·CS·시야 칸이 찌그러지지 않음(다른 카드와 같은 높이) */{const h=await m.locator('.bx-gl .bx-g').evaluateAll(a=>a.map(x=>[!!x.querySelector('.bx-evt'),Math.round((x.querySelector('.bx-rt')||{getBoundingClientRect:()=>({height:0})}).getBoundingClientRect().height)]).filter(x=>x[1]));const ev=h.find(x=>x[0]),no=h.find(x=>!x[0]);assert.ok(ev&&no&&ev[1]<=no[1]+2,'이벤트 카드 칸 높이 '+JSON.stringify(h));assert.equal(await m.locator('.bx-gl .bx-evt').innerText(),'이벤트 · 라이벌 대전');await m.locator('.bx-gl .bx-evt').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/evrec-card-'+w+'.png'});}
  assert.match(await m.locator('.bx-two').innerText(),/많이 든 룬\s*3판 중/,'룬·아이템 통계는 협곡만');
  await ev.click();await m.locator('.mx-pn h3:has-text("이벤트에서만 1판")').waitFor();assert.equal(await m.locator('.bx-two').count(),0);assert.equal(await m.locator('.bx-gl .bx-g').count(),1);
  const t=page.locator('.mx-ev');assert.match(await t.locator('h3').innerText(),/이벤트 전적\s*2판 1승 1패 · 내전 점수·승률·칭호에는 안 들어가요/);
  assert.deepEqual(await t.locator('tbody tr').evaluateAll(a=>a.map(r=>[...r.children].map(c=>c.innerText.replace(/\s+/g,' ').trim()).join('|'))),['12/27|라이벌 대전 vs 붉은망토|잭스|승|8/4/6','12/27|랜덤 챔프|다리우스|패|4/6/3']);
  await t.scrollIntoViewIfNeeded();await page.screenshot({path:out+'/evrec-me-'+w+'.png'});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'가로 넘침 내 점수');}
 console.log('이벤트 내전 전적 OK');};
