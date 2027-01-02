/* 내 점수: '전체'(모든 챔피언을 시간순으로, 이벤트·챔피언 기록 없는 판 포함, 10판까지 먼저) · 이벤트 전적 접기(기억) · 카드 승패 색.
   node tests/site/run.js tests/site/mxall.js */
const assert=require('assert'),fs=require('fs');
const src=fs.readFileSync(__dirname+'/build.js','utf8'),{W,L,game}=new Function(src.slice(src.indexOf('const X='),src.indexOf('module.exports'))+';return {W,L,game};')();
module.exports=async({page,ctx,errs,out})=>{const T=Date.UTC(2026,11,20,12),D=864e5,J=o=>({j:JSON.stringify(o),u:1}),F0={'cfg/roles':{owner:['o@x.com'],editors:[]}},me='새벽기사';
 W.concat(L).forEach((n,i)=>{F0['pool/p'+i]=J({n,t:'에메랄드2',r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반',a:'',g:n+'#KR1'});});
 /* 협곡 11판(12/10 ~ 12/20, 챔피언 7종, 홀수 번째는 패), 해를 넘긴 1/2 이벤트 세트(몇 초 차이로 기록) 2판, 챔피언 없이 적은 11/30 한 판 */
 const CH=['잭스','다리우스','트위스티드 페이트','가렌','나르','말파이트','오른'],N=T+13*D,pc=(g,c)=>(g.pc[me]=c,g);
 const GS=Object.fromEntries(Array.from({length:11},(_,i)=>['g'+i,pc(game(T-i*D,i%2===1,i===4?'none':''),CH[i%7])]));GS.old=game(T-20*D,false,'none');delete GS.old.pc;delete GS.old.kda;
 const ev={map:'evt',ev:'riv',riv:{L:0,a:me,b:'붉은망토'},m:3,room:'e1'};GS.v1=pc(game(N,false,'',ev),'티모');GS.v2=pc(game(N+5e3,true,'',ev),'잭스');
 Object.entries(GS).forEach(([k,g])=>{F0['games/'+k]=J(g);});
 const own=await ctx.newPage();own.on('pageerror',e=>errs.push('운영진 '+e.message));await own.addInitScript(f=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};localStorage.setItem('fakefs',f);},JSON.stringify(F0));
 await own.goto('http://kgs.test/');await own.waitForFunction(()=>typeof relPack==='function'&&!SNAPMODE&&games.length===12&&EVG.length===2&&pool.length===10,null,{timeout:15000});
 const R=await own.evaluate(async()=>({rel:await relPack(),bp:bpSnap()}));await own.close();
 await page.goto('http://kgs.test/');const S0=await page.evaluate(()=>SNAP),snap=Object.assign({},S0,{rel:R.rel,bp:R.bp});delete snap.mp;
 await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:JSON.stringify(snap)}}})}));
 for(const [w,th] of [[1200,'light'],[800,'light'],[390,'dark'],[340,'light']]){await page.setViewportSize({width:w,height:900});await page.evaluate(([t,n])=>{localStorage.setItem('kgs-theme',t);localStorage.setItem('lol-my',n);localStorage.removeItem('kgs-evfold');},[th,me]);
  await page.goto('http://kgs.test/?tab=me');const m=page.locator('[data-mxn]'),z=m.locator('[data-mxz]'),card=m.locator('.bx-gl .bx-g');await m.locator('.mx-ch').waitFor();await card.first().waitFor();
  /* 처음은 지금처럼 가장 많이 한 챔피언, '전체'는 안 눌림. 챔피언 칸은 전체 + 5개 */
  assert.equal(await z.getAttribute('aria-pressed'),'false');assert.match(await z.innerText(),/전체\s*14판\s*시간순 전적/);assert.equal(await m.locator('.mx-ch [data-mxc]:not(.ev)').count(),5);assert.equal(await m.locator('.bx-cn').count(),0,'챔피언별 목록에는 이름을 반복하지 않음');assert.equal(await m.locator('.bx-two').count(),1);
  await z.click();assert.equal(await z.getAttribute('aria-pressed'),'true');assert.equal(await m.locator('[data-mxc][aria-pressed="true"]').count(),0);assert.equal(await m.locator('.bx-two').count(),0);
  assert.match(await m.locator('.mx-pn h3').innerText(),/전체 챔피언\s*세트마다 12판 7승 5패[\s\S]*이벤트 2판은 목록에만/);
  const rows=()=>card.evaluateAll(a=>a.map(x=>[x.querySelector('.bx-cn').textContent,x.querySelector('.bx-dt b').textContent,(x.querySelector('.bx-dt').textContent.match(/\d\d\/\d\d/)||[''])[0]].join(' ')));
  const all=['잭스 패 01/02','티모 승 01/02',...Array.from({length:11},(_,i)=>CH[i%7]+' '+(i%2?'패':'승')+' 12/'+(20-i)),'챔피언 기록 없음 승 11/30'];
  assert.deepEqual(await rows(),all.slice(0,10),'최근 것부터 10판');const more=m.locator('[data-mxr]');assert.equal(await more.innerText(),'전적 모두 보기 (14판)');await more.click();assert.deepEqual(await rows(),all);
  /* 승패 색이 서로 다름, 글자가 카드 밖으로 안 나가고 서로 안 겹침 */
  const col=await m.evaluate(s=>['w','l'].map(k=>getComputedStyle(s.querySelector('.bx-dt b.'+k)).color).concat(getComputedStyle(s.querySelector('.bx-dt')).color));assert.equal(new Set(col).size,3,'승패 색 '+col);
  const bad=await card.evaluateAll(a=>a.flatMap(c=>{const M=c.getBoundingClientRect(),B=[...c.querySelectorAll('.bx-cn,.bx-dt b,.bx-dt .bx-mv,.bx-dt u,.bx-rt span,.bx-kd b,.bx-no,.bx-evt')].map(x=>[x.textContent.slice(0,12),x.getBoundingClientRect(),x]);return B.flatMap(([n,p,x],i)=>[...(p.left<M.left||p.right>M.right+.5?['밖 '+n]:[]),...(x.className==='bx-cn'&&(x.scrollWidth>x.clientWidth+1||x.getClientRects().length>1)?['잘림 '+n]:[]),...B.slice(i+1).filter(([,q])=>Math.min(p.right,q.right)-Math.max(p.left,q.left)>1&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>3).map(([k])=>n+' × '+k)]);}));assert.equal(bad.join(' | '),'','겹침 '+w+': '+[...new Set(bad)].join(' | '));
  await m.scrollIntoViewIfNeeded();await page.screenshot({path:out+'/mxall-'+w+'.png'});
  /* 카드를 누르면 그 판의 10명 → 다시 접기. 줄이면 단추가 화면 안에 */
  await card.nth(1).click();await m.locator('.bx-w .bx-r').first().waitFor();assert.equal(await m.locator('.bx-w .bx-r').count(),10);await card.nth(1).click();assert.equal(await m.locator('.bx-w').count(),0);
  assert.equal(await more.innerText(),'최근 10판만 보기');await more.click();assert.equal(await card.count(),10);assert.equal(await more.evaluate(x=>{const r=x.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;}),true,'줄인 뒤 단추가 보임');
  /* 챔피언을 누르면 그 챔피언만 */
  await m.locator('.mx-ch [data-mxc="잭스"]').click();assert.equal(await z.getAttribute('aria-pressed'),'false');assert.equal(await card.count(),3);assert.equal(await m.locator('.bx-two').count(),1);assert.equal(await m.locator('.bx-cn').count(),0);
  /* 이벤트 전적 접기: 새로고침해도 접힌 채, 다시 펼치면 펼친 채 */
  const e=page.locator('details.mx-ev'),t=e.locator('table');assert.equal(await t.isVisible(),true);await e.locator('summary').click();assert.equal(await t.isVisible(),false);assert.match(await e.locator('h3').innerText(),/이벤트 전적\s*2판 1승 1패/);
  await e.scrollIntoViewIfNeeded();await page.screenshot({path:out+'/mxall-ev-'+w+'.png'});await page.reload();await e.waitFor();assert.equal(await t.isVisible(),false,'접은 상태 기억');await e.locator('summary').click();assert.equal(await t.isVisible(),true);await page.reload();await e.waitFor();assert.equal(await t.isVisible(),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'가로 넘침');}
 console.log('내 점수 전체 전적·이벤트 접기 OK');};
