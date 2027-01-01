/* App Check(shim.js acToken): 확인표를 못 받아도 사이트가 멈추지 않는지. 진짜 reCAPTCHA·확인 서버는 쓰지 않고 가짜로 답함
   정상 → 진짜 표 / 차단(광고 차단 등) → 바로 포기 / 무응답 → 3초 뒤 포기, 늦게 오면 다음 요청에 씀 / 거절 → 포기하고 쉬기 */
const assert=require('assert');
module.exports=async({ctx,errs})=>{
 const fs=require('fs'),SH=fs.readFileSync(__dirname+'/../../shim.js','utf8'),a=SH.indexOf("const RECAPTCHA_KEY="),b=SH.indexOf("const auth=firebase.auth()");assert(a>0&&b>a);
 const go=async mode=>{const p=await ctx.newPage(),R=[];
  await p.route('http://ac.test/**',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html><head><script>window.CFG={projectId:"p",appId:"a",apiKey:"k"};window.firebase={appCheck:()=>({activate:(v,auto)=>{window.PV=v;window.AUTO=auto;}})};'+SH.slice(a,b)+';window.T0=Date.now();window.F=PV.getToken().then(v=>["표",v.token,Date.now()-T0],e=>["없음",e.message,Date.now()-T0]);</script></head><body></body></html>'}));
  await p.route(/recaptcha\/api\.js/,r=>{const js={contentType:'application/javascript',body:"window.grecaptcha={ready:f=>setTimeout(f,10),render:(el,o)=>{window.RD=(window.RD||0)+1;window.SK=o.sitekey;return 0},execute:async()=>'rc'}"};
   if(mode==='block')return r.abort();if(mode==='slow')return setTimeout(()=>r.fulfill(js).catch(()=>{}),4200);r.fulfill(js);});
  await p.route(/firebaseappcheck\.googleapis\.com/,r=>{const h={'access-control-allow-origin':'*','access-control-allow-headers':'*'};if(r.request().method()==='OPTIONS')return r.fulfill({status:204,headers:h});R.push([r.request().url(),r.request().postData()]);
   r.fulfill(mode==='bad'?{status:403,headers:h,body:'{"error":{"message":"App attestation failed."}}'}:{status:200,headers:h,body:'{"token":"tok","ttl":"3600s"}'});});
  await p.goto('http://ac.test/');const f=await p.evaluate(()=>F);return {p,R,f};};
 const [ok,bl,bad,sl]=await Promise.all(['ok','block','bad','slow'].map(go));
 /* 정상: <head> 에서 켜도 화면이 생긴 뒤 표를 받음, 자동 새로 받기 켬 */
 assert.equal(ok.f[0],'표');assert.equal(ok.f[1],'tok');assert.equal(await ok.p.evaluate(()=>AUTO),true);assert.match(ok.R[0][0],/content-firebaseappcheck\.googleapis\.com\/v1\/projects\/p\/apps\/a:exchangeRecaptchaV3Token\?key=k$/);assert.deepEqual(JSON.parse(ok.R[0][1]),{recaptcha_v3_token:'rc'});
 assert.equal((await ok.p.evaluate(()=>PV.getToken())).token,'tok');assert.equal(await ok.p.evaluate(()=>RD),1);assert.equal(await ok.p.evaluate(()=>getComputedStyle(document.getElementById('kgs-ac')).display),'none');
 /* 차단·거절: 기다리지 않고 포기, 바로 다시 불러도 즉시 포기(요청을 되풀이하지 않음) */
 for(const x of [bl,bad]){assert.equal(x.f[0],'없음');assert(x.f[2]<1500,'바로 포기 '+x.f[2]);assert.match(await x.p.evaluate(()=>{const t=Date.now();return PV.getToken().then(()=>'표',e=>e.message+(Date.now()-t<200?'':' 늦음'));}),/^잠시 쉬는 중$/);}
 assert.equal(bad.R.length,1);
 /* 무응답: 3초만 기다리고, 늦게 받은 표는 다음 요청에 씀 */
 assert.equal(sl.f[0],'없음');assert(sl.f[2]>=2900&&sl.f[2]<3900,'3초 '+sl.f[2]);await sl.p.waitForTimeout(2000);assert.equal((await sl.p.evaluate(()=>PV.getToken())).token,'tok');assert.equal(sl.R.length,1);
 for(const x of [ok,bl,bad,sl])await x.p.close();console.log('App Check OK');};
