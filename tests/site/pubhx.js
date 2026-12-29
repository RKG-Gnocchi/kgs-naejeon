/* 숨김 보정(활약·최근 폼, 저장본 hx)만 바뀌어도 공개 화면이 자동 갱신되는지. 안 바뀌면(새로고침 포함) 다시 저장하지 않는지.
   node tests/site/run.js tests/site/pubhx.js */
const assert=require('assert');
module.exports=async({page})=>{const J=o=>({j:JSON.stringify(o),u:1}),W=['가람','나래','다온','라온','마루'],L=['바다','사랑','아라','자람','손님'],fs={'cfg/roles':{owner:['o@x.com'],editors:[]}},t0=Date.now()-9*864e5;
 /* '손님'은 명단에 없음: 명단이 경기보다 늦게 와도 보정값이 같아야 함 */
 W.concat(L.slice(0,4)).forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'미드',c:'일반',a:''});});
 for(let i=0;i<4;i++){const s={};W.concat(L).forEach((n,j)=>{s[n]={TOTAL_DAMAGE_DEALT_TO_CHAMPIONS:9000+j*900,GOLD_EARNED:9000+j*300,VISION_SCORE:j===4?80:25,CHAMPIONS_KILLED:j===4?1:4,NUM_DEATHS:4,ASSISTS:j===4?3:j+6};});
  fs['games/g'+i]=J({w:i%2?W:L,l:i%2?L:W,t:t0+i*36e5,k:.1,m:1,ln:i%2?{w:W,l:L}:{w:L,l:W},st:s,meta:{gameLength:18e5}});}
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 const ready=()=>page.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&PUBREADY&&SGLREADY&&games.length===4&&pool.length===9,null,{timeout:15000});
 const st=()=>page.evaluate(()=>{const s=__FS['pub/snap'],p=__FS['sgmeta/pub'];return {at:s&&s.at,hx:s&&JSON.parse(s.j).hx,key:p&&JSON.parse(p.j).key,now:hxSnap(),btn:document.getElementById('pubnow').textContent};});
 await page.goto('http://kgs.test/');await ready();await page.waitForFunction(()=>window.__FS['pub/snap']&&window.__FS['sgmeta/pub'],null,{timeout:20000});await page.waitForTimeout(7500);
 const a=await st();assert.deepEqual(a.hx,a.now);assert.ok(a.hx['마루'][4],'서폿 보정이 있음');assert.ok(!a.btn.includes('반영 안 된'));
 /* 새로고침해도 바뀐 게 없으면 다시 저장하지 않음 */
 await page.reload();await ready();await page.waitForTimeout(8500);const b=await st();assert.equal(b.at,a.at,'바뀐 게 없는데 다시 저장함');assert.equal(b.key,a.key);
 /* 명단이 늦게 와도 같은 값 */
 assert.ok(await page.evaluate(()=>{const p=pool,x=JSON.stringify(hxSnap());pool=[];hxSnap();pool=p;return JSON.stringify(hxSnap())===x;}),'명단이 늦게 오면 값이 달라짐');
 /* 비중만 바뀜 → 버튼에 표시, 5초 뒤 저절로 저장 */
 await page.evaluate(()=>{PFW[4]={kda:.7,dmg:.1,gold:.1,vis:.1};PFC.k='';autoPublish();});const c=await st();assert.ok(c.btn.includes('반영 안 된'),'보정만 바뀐 걸 알아채지 못함');assert.notDeepEqual(c.now,a.hx);
 await page.waitForFunction(x=>window.__FS['pub/snap'].at!==x,a.at,{timeout:12000});await page.waitForTimeout(300);const d=await st();assert.deepEqual(d.hx,d.now);console.log('보정만 바뀌어도 자동 갱신 OK',JSON.stringify([a.hx['마루'],d.hx['마루']]));};
