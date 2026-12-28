/* 운영진 기기 저장(새로고침 때 읽기 줄이기): 낡은 값을 넘기거나 저장하지 않는지. node tests/site/run.js tests/site/cache.js
   (navigator.locks 는 https 에서만 있어서 https 주소로 띄움) */
const assert=require('assert'),fs=require('fs'),path=require('path');
module.exports=async({b})=>{const H='https://rkg-gnocchi.github.io/kgs-naejeon/',ROOT=path.resolve(__dirname,'../..'),FAKE=fs.readFileSync(__dirname+'/fakefb.js','utf8');
 const J=o=>({j:JSON.stringify(o),u:1}),P=n=>J({n,t:'골드1',r:'탑',c:'일반'}),bet=n=>({n,room:'r',s:'b',p:5,t:1,x:'z'});
 const OLD={'cfg/roles':{owner:['o@x.com'],editors:[]},'pool/p0':P('옛이름'),'meta/toto':J({b:{b1:bet('가')}}),'meta/rep':J({m:{v:'옛'},at:{}}),'sgmeta/gf':J({n:0,at:1})};
 const NEW=Object.assign({},OLD,{'pool/p0':P('새이름'),'meta/toto':J({b:{b1:bet('가'),b2:bet('나')}}),'meta/rep':J({m:{v:'새'},at:{}})});
 const start=async({ls={},init='',user=true})=>{const c=await b.newContext();
  await c.route('**/*',r=>{const u=r.request().url();if(/firebase-app-compat/.test(u))return r.fulfill({contentType:'application/javascript',body:FAKE});if(!u.startsWith(H))return r.fulfill({contentType:'application/javascript',body:''});
   if(/seed$/.test(u))return r.fulfill({contentType:'text/html',body:'<p>'});const f=path.join(ROOT,new URL(u).pathname.replace('/kgs-naejeon/','')||'index.html'),g=f===ROOT||f.endsWith(path.sep)?path.join(ROOT,'index.html'):f;return fs.existsSync(g)?r.fulfill({path:g}):r.fulfill({status:404,body:''});});
  const p=await c.newPage();await p.goto(H+'seed');await p.evaluate(o=>Object.keys(o).forEach(k=>localStorage.setItem(k,o[k])),Object.assign({fakefs:JSON.stringify(NEW),fakecache:JSON.stringify(OLD)},ls));
  await p.addInitScript(`${user?"window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};":''}${init}`);await p.goto(H);return {c,p};};
 const ready=p=>p.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&TOTOREADY&&GFREADY&&pool.length>0,null,{timeout:25000}),calls=p=>p.evaluate(()=>__FSC.join()),marks=p=>p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('kgs-fsw-')).length),S={'kgs-staff':'o@x.com','kgs-fsc':'1'};
 const T={
  // 서버가 답하기 전: 저장해 둔 낡은 값을 넘기지도, 그걸로 저장하지도 않음 → 답하면 새 값
  stale:async()=>{const {c,p}=await start({ls:S,init:'window.__HOLD=true;'});await p.waitForFunction(()=>typeof DB!=='undefined'&&DB&&OWNER,null,{timeout:15000});await p.waitForTimeout(13000);assert.equal(await calls(p),'on');
   const s=await p.evaluate(()=>({t:TOTOREADY,g:GFREADY,r:ROOMSREADY,s:SGLREADY,p:poolBase.length,toast:(document.getElementById('fb-toast')||{}).textContent||'',w:Object.keys(__FS).filter(k=>!k.startsWith('users/')).map(k=>k+JSON.stringify(__FS[k])).sort()}));
   assert.deepEqual([s.t,s.g,s.r,s.s,s.p],[false,false,false,false,0],'낡은 값을 넘김');assert(/기다리는/.test(s.toast),'안내 없음');assert.deepEqual(s.w,Object.keys(NEW).map(k=>k+JSON.stringify(NEW[k])).sort(),'답을 받기 전에 저장함');
   await p.evaluate(()=>__FSgo());await ready(p);assert.deepEqual(await p.evaluate(()=>[Object.keys(TOTOB).sort().join(),REP.v,poolBase.some(x=>x.n==='새이름'),poolBase.some(x=>x.n==='옛이름')]),['b1,b2','새',true,false]);await c.close();},
  // 못 보낸 저장 표시: 1분 넘었으면 비움, 방금 것이면 이어서 보냄
  marks:async()=>{let {c,p}=await start({ls:Object.assign({'kgs-fsw-a':String(Date.now()-9e4)},S)});await ready(p);assert.equal(await calls(p),'clear,on');assert.equal(await marks(p),0);await c.close();
   ({c,p}=await start({ls:Object.assign({'kgs-fsw-a':String(Date.now()-2000)},S)}));await ready(p);await p.waitForFunction(()=>!localStorage.getItem('kgs-fsw-a'));assert.equal(await calls(p),'on,wait');await c.close();},
  // 저장하지 않는 사람: 방문자, 처음 로그인한 기기. 로그인이 풀린 기기는 비움
  who:async()=>{let {c,p}=await start({user:false});await p.waitForTimeout(2500);assert.equal(await calls(p),'');await c.close();({c,p}=await start({}));await ready(p);assert.equal(await calls(p),'');await c.close();
   ({c,p}=await start({user:false,ls:S}));await p.waitForTimeout(2500);assert.equal(await calls(p),'clear');assert.equal(await p.evaluate(()=>localStorage.getItem('kgs-fsc')),null);await c.close();},
  // 대회 페이지를 먼저 켜 둬도(저장 안 함) 운영진 화면은 저장을 씀. 켜다가 실패하면 잠금을 놓음
  league:async()=>{const {c,p}=await start({ls:S});await ready(p);const q=await c.newPage();await p.goto('about:blank');await q.addInitScript("window.__FAKEUSER={uid:'u1',email:'o@x.com'};");await q.goto(H+'league/index.html');await q.waitForTimeout(2000);assert.equal(await calls(q),'');
   await p.goto(H);await ready(p);assert.equal(await calls(p),'on');await p.goto('about:blank');await q.addInitScript("window.__FAIL=1;");await q.goto(H);await ready(q);assert.equal((await q.evaluate(()=>navigator.locks.query())).held.filter(l=>l.name==='kgs-fs').length,0,'실패했는데 잠금을 쥠');await c.close();},
  // 저장소가 열리지 않으면 15초 뒤 저장 없이 다시 엶(되풀이하지 않음)
  hang:async()=>{const {c,p}=await start({ls:S,init:'window.__HANG=true;'});await p.waitForTimeout(3000);assert.equal(await calls(p),'on');await ready(p);assert.equal(await calls(p),'');assert(await p.evaluate(()=>+localStorage.getItem('kgs-nofc')>0));await c.close();}};
 await Promise.all(Object.keys(T).map(k=>T[k]().catch(e=>{e.message=k+': '+e.message;throw e;})));console.log('운영진 기기 저장 OK');};
