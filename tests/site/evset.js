/* 기록실 전적의 이벤트 세트: 3판 2선승 이벤트 내전은 "2 : 1" 한 줄로 묶이는지(운영진 화면이 m·room 을 실어 보냄), 단판·진행 중 세트는 그대로인지,
   긴 이벤트 이름표가 팀 이름과 겹치지 않는지(넓은 화면·태블릿·폰). node tests/site/run.js tests/site/evset.js */
const assert=require('assert'),fs=require('fs');
const src=fs.readFileSync(__dirname+'/build.js','utf8'),{W,L,game}=new Function(src.slice(src.indexOf('const X='),src.indexOf('module.exports'))+';return {W,L,game};')();
module.exports=async({page,ctx,errs,out})=>{const T=Date.UTC(2026,11,27,12),D=864e5,J=o=>({j:JSON.stringify(o),u:1}),F0={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 W.concat(L).forEach((n,i)=>{F0['pool/p'+i]=J({n,t:'에메랄드2',r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반',a:'',g:n+'#KR1'});});
 const riv={L:1,a:'모닥불',b:'철갑토끼'},ev=x=>Object.assign({map:'evt',ev:'riv',riv},x),GS={
  /* 12/27: 협곡 3판 2선승(2 : 0) + 라이벌 대전 3판 2선승(블루 승-패-승, 가운데 판은 리플 없음) + 같은 방이 아닌 이벤트 단판 */
  a1:game(T,false,'',{m:3,room:'r1'}),a2:game(T+36e5/2,false,'',{m:3,room:'r1'}),
  s1:game(T+36e5,false,'',ev({m:3,room:'e1'})),s2:game(T+36e5+5e3,true,'none',ev({m:3,room:'e1'})),s3:game(T+36e5+7e3,false,'',ev({m:3,room:'e1'})),
  o1:game(T+2*36e5,true,'',{map:'evt',ev:'rnd',room:'e2'}),
  /* 12/26: 단판을 같은 방에서 두 번(3대5처럼) → 묶지 않음 · 12/25: 5판 3선승 0 : 2 → 3 : 2 */
  p1:game(T-D,false,'',ev({m:1,room:'e3'})),p2:game(T-D+36e5,true,'',ev({m:1,room:'e3'})),
  ...Object.fromEntries([0,0,1,1,1].map((w,i)=>['q'+i,game(T-2*D+i*6e5,!w,'',ev({m:5,room:'e4'}))]))};
 delete GS.s2.pc;delete GS.s2.kda;
 Object.entries(GS).forEach(([k,g])=>{F0['games/'+k]=J(g);});
 const own=await ctx.newPage();own.on('pageerror',e=>errs.push('운영진 '+e.message));await own.addInitScript(f=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};localStorage.setItem('fakefs',f);},JSON.stringify(F0));
 await own.goto('http://kgs.test/');await own.waitForFunction(()=>typeof relPack==='function'&&!SNAPMODE&&games.length===2&&EVG.length===11&&pool.length===10,null,{timeout:15000});
 const R=await own.evaluate(async()=>({rel:await relPack(),bp:bpSnap(),ev:relData().ev.filter(g=>g.room==='e1').map(g=>[g.m,g.room])}));assert.deepEqual(R.ev,[[3,'e1'],[3,'e1'],[3,'e1']]);await own.close();
 await page.goto('http://kgs.test/');const S0=await page.evaluate(()=>SNAP),snap=Object.assign({},S0,{rel:R.rel,bp:R.bp});delete snap.mp;
 await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:JSON.stringify(snap)}}})}));
 for(const [w,th] of [[1200,'light'],[800,'light'],[390,'dark']]){await page.setViewportSize({width:w,height:900});await page.evaluate(t=>{localStorage.setItem('kgs-theme',t);localStorage.removeItem('rel-mon');},th);
  await page.goto('http://kgs.test/?tab=rel');const f=page.frameLocator('#relFrame');await f.locator('[data-tab="tl"]').click();await f.locator('.tle').first().waitFor();
  const rows=await f.locator('.tlc').evaluateAll(a=>a.map(c=>[c.querySelector('h3').textContent,c.querySelector('.tlh span').textContent.split(' · 10명')[0],...[...c.querySelectorAll('.tlm')].map(m=>[m.classList.contains('tle')?'E':'M',m.querySelector('.num').textContent,...[...m.querySelectorAll('.tls .pill')].map(x=>x.textContent),m.querySelector('.tlt .w').textContent.slice(0,6)].join('|'))]));
  assert.deepEqual(rows,[['12/27','협곡 2판 · 이벤트 4판','M|2 : 0|완승|승 새벽기사','E|2 : 1|승 새벽기사','E|단판|승 붉은망토'],['12/26','협곡 0판 · 이벤트 2판','E|단판|승 새벽기사','E|단판|승 붉은망토'],['12/25','협곡 0판 · 이벤트 5판','E|3 : 2|역스윕|승 새벽기사']]);
  const s=f.locator('.tlc').first().locator('.tle').first();assert.match(await s.innerText(),/MVP\s+\S+ · - · \S+/,'세트마다 MVP, 리플 없는 판은 -');assert.match(await s.locator('.pill.ev').innerText(),/이벤트 · 라이벌 대전 \(정글: 모닥불 vs 철갑토끼\)/);
  /* 겹침: 한 줄 안의 글 상자(점수·이름표·팀·버튼)끼리 겹치거나 줄 밖으로 나가지 않음. 화면의 가장 긴 이름으로도 */
  const hit=await f.locator('.tlc').evaluateAll(a=>{a.forEach(c=>c.querySelectorAll('.pill.ev').forEach((p,i)=>{if(!(i%2))p.textContent='이벤트 · 라이벌 대전 (정글: 우주용사 쫘안맨 vs 눅눅해진 김)';}));const bad=[];
   document.querySelectorAll('.tlm').forEach(m=>{const B=[...m.querySelectorAll('.num,.pill,.tlmv,.tlt .w,.tlt .l,.tlgo,.tlno')].map(x=>{const r=document.createRange();r.selectNodeContents(x);const q=/pill|tlgo/.test(x.className)?x.getBoundingClientRect():r.getBoundingClientRect();return [x.className+':'+x.textContent.slice(0,14),q];}),M=m.getBoundingClientRect();
    B.forEach(([n,p],i)=>{if(p.left<M.left-1||p.right>M.right+1)bad.push('밖 '+n);B.slice(i+1).forEach(([k,q])=>{if(Math.min(p.right,q.right)-Math.max(p.left,q.left)>1&&Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top)>3)bad.push(n+' × '+k);});});});return bad;});
  assert.deepEqual(hit,[],'겹침 '+w);assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'가로 넘침');
  await f.locator('.tlc').first().scrollIntoViewIfNeeded();await page.screenshot({path:out+'/evset-'+w+'.png'});
  /* 빌드·룬: 세트 단추 3개, 2세트는 기록 없음 */
  await s.locator('.tlgo').click();const b=f.locator('.bx-w');await b.locator('.bx-r').first().waitFor();assert.equal(await b.locator('[data-bxi]').count(),3);await b.locator('[data-bxi="1"]').click();assert.match(await b.innerText(),/이 판은 리플 기록이 없어요/);await b.locator('[data-bxi="2"]').click();assert.equal(await b.locator('.bx-r').count(),10);}
 console.log('이벤트 세트 묶기·겹침 OK');};
