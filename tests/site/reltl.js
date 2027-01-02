/* 기록실 전적: 해가 둘 이상이면 날짜가 “27/01/02”(구분 기호 / 하나로), 끝나지 않은 3판 2선승은 “1 : 1 · 세트 미완료”, 끝난 세트 뒤 같은 방에서 더 한 판만 “추가로 한 판”,
   세트 중간에 사람이 바뀌어도 앞 판이 목록에서 사라지지 않음. node tests/site/run.js tests/site/reltl.js
   실제 데이터: python3 tests/site/live.py && node tests/site/run.js tests/site/reltl.js --live (1/2 3판 2선승이 “추가로 한 판”이 아닌지, 날짜 모양) */
const assert=require('assert'),fs=require('fs');
const src=fs.readFileSync(__dirname+'/build.js','utf8'),{W,L,game}=new Function(src.slice(src.indexOf('const X='),src.indexOf('module.exports'))+';return {W,L,game};')();
const rowsOf=f=>f.locator('.tlc').evaluateAll(a=>a.map(c=>[c.querySelector('h3').textContent,...[...c.querySelectorAll('.tlm')].map(m=>[m.querySelector('.num').textContent,...[...m.querySelectorAll('.tls .pill')].map(x=>x.textContent)].join('|'))]));
module.exports=async({page,ctx,errs,out})=>{
 if(process.argv.includes('--live')){await page.goto('http://kgs.test/?tab=rel');const f=page.frameLocator('#relFrame');await f.locator('[data-tab="tl"]').click();await f.locator('.tlc').first().waitFor();
  const rows=await rowsOf(f),d=rows.find(r=>r[0]==='27/01/02');assert(d,'27/01/02 카드 '+rows.slice(0,3).map(r=>r[0]));assert(!d.slice(1).some(x=>/추가로 한 판/.test(x)),'1/2 는 추가로 한 판 아님 '+d);
  assert(rows.every(r=>/^\d\d\/\d\d\/\d\d$/.test(r[0])),'날짜 모양 '+rows.map(r=>r[0]).join());
  await f.locator('.tlc').first().scrollIntoViewIfNeeded();await page.screenshot({path:out+'/reltl-live.png'});console.log('실제 데이터 OK',rows.slice(0,2));return;}
 const T26=Date.UTC(2026,11,28,12)-9*36e5,T27=Date.UTC(2027,0,2,12)-9*36e5,H=36e5,J=o=>({j:JSON.stringify(o),u:1}),F0={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 W.concat(L).forEach((n,i)=>{F0['pool/p'+i]=J({n,t:'에메랄드2',r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반',a:'',g:n+'#KR1'});});
 const GS={/* 12/28 방 r1: 2 : 0 으로 끝난 뒤 같은 방에서 한 판 더 */a1:game(T26,false,'none',{m:3,room:'r1'}),a2:game(T26+H,false,'none',{m:3,room:'r1'}),a3:game(T26+2*H,true,'none',{m:3,room:'r1'}),
  /* 1/2 방 r2: 1 : 1 에서 멈춤 */b1:game(T27,false,'none',{m:3,room:'r2'}),b2:game(T27+H,true,'none',{m:3,room:'r2'}),
  /* 1/2 방 r3: 한 판 뒤 한 명이 바뀜(명단에 없는 대타) */c1:game(T27+2*H,false,'none',{m:3,room:'r3'}),c2:game(T27+3*H,false,'none',{m:3,room:'r3',w:['대타'].concat(W.slice(1))})};
 Object.entries(GS).forEach(([k,g])=>{F0['games/'+k]=J(g);});
 const own=await ctx.newPage();own.on('pageerror',e=>errs.push('운영진 '+e.message));await own.addInitScript(f=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};localStorage.setItem('fakefs',f);},JSON.stringify(F0));
 await own.goto('http://kgs.test/');await own.waitForFunction(()=>typeof relPack==='function'&&!SNAPMODE&&games.length===7&&pool.length===10,null,{timeout:15000});
 const R=await own.evaluate(async()=>({rel:await relPack(),bp:bpSnap()}));await own.close();
 await page.goto('http://kgs.test/');const S0=await page.evaluate(()=>SNAP),snap=Object.assign({},S0,{rel:R.rel,bp:R.bp});delete snap.mp;
 await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:JSON.stringify(snap)}}})}));
 await page.evaluate(()=>localStorage.removeItem('rel-mon'));await page.goto('http://kgs.test/?tab=rel');const f=page.frameLocator('#relFrame');await f.locator('[data-tab="tl"]').click();await f.locator('.tlc').first().waitFor();
 assert.deepEqual(await rowsOf(f),[['27/01/02','1 : 1|세트 미완료','1 : 0|세트 미완료','1 : 0|세트 미완료'],['26/12/28','2 : 0|완승','추가|추가로 한 판']]);
 // 세트 미완료·추가로 한 판은 승·패 글자를 붙이지 않음
 assert.deepEqual(await f.locator('.tlc').first().locator('.tlm').first().evaluate(m=>[m.querySelector('.tlt .w').textContent.startsWith('승 '),m.querySelector('.pill').title]),[false,'3판 2선승이 끝나지 않았어요(기록된 판만 보여요)']);
 // 한 달만 고르면 연도 없이 01/02
 await page.evaluate(()=>localStorage.setItem('rel-mon','2027-1'));await page.goto('http://kgs.test/?tab=rel');
 await f.locator('[data-tab="tl"]').click();await f.locator('.tlc').first().waitFor();assert.deepEqual((await rowsOf(f)).map(r=>r[0]),['01/02']);await page.evaluate(()=>localStorage.removeItem('rel-mon'));
 console.log('기록실 전적 날짜·세트 미완료·추가로 한 판 OK');};
