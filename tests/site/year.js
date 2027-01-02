/* 기록실 기간: 해가 둘 이상일 때 연도 구분 (가짜 데이터, --live 필요) */
const assert=require('assert');
module.exports=async({page,out})=>{
 const U='http://kgs.test/';
 for(const [d,w,th] of [['p',1200,'light'],['m',360,'light'],['d',360,'dark'],['e',1200,'dark']])for(const old of [0,1]){
  if(old&&d!=='p')continue;
  await page.setViewportSize({width:w,height:620});await page.goto(U);await page.evaluate(x=>{localStorage.clear();localStorage.setItem('kgs-theme',x);},th);
  await page.goto(U+'?tab=rel');const f=page.frameLocator('#relFrame'),mon=k=>f.locator('#mons [data-mon="'+k+'"]:visible'),txt=async()=>(await f.locator('#mons').innerText()).replace(/\s+/g,' ');
  await f.locator('#mons [data-mon=""]').waitFor({state:'attached'});/* 폰에서 실제 기록이 두 해면 ‘전체’ 단추 대신 고르기 상자 */
  // 한 해뿐이면 지금 모양 그대로(실제 기록이 이미 두 해에 걸치면 건너뜀)
  if(await page.evaluate(async()=>new Set((await relUnpack(SNAP.rel)).games.map(g=>g.y||2026)).size===1)){assert.equal(await f.locator('#ysel').count(),0);assert(await f.locator('#mons [data-mon^="2026-"]').count()>=3);}
  // 가짜 2027년: 2026년 경기를 1·2·12월로 복사. old=연도(y)가 없는 예전 저장본
  const N=await page.evaluate(async old=>{const D=await relUnpack(SNAP.rel),G=D.games.filter(g=>!g.y||+g.y===2026).map(g=>({...g,y:2026}))/* 실제 2027년 경기는 빼고 2026년 것만으로 */,c=(L,f)=>L.map(g=>({...g,y:2027,d:f(g)}));
   const L=G.slice(-20),e=G[G.length-1],dd=(e.room&&G.find(g=>g.room===e.room)||e).d/* 세트가 자정을 넘기면 첫 판 날짜로 묶여 보임 */;D.games=G.concat(c(L.slice(0,8),()=>'01/05'),c(L.slice(8,14),()=>'02/09'),c(L.slice(14),()=>dd));if(old)D.games.forEach(g=>delete g.y);
   SNAP.rel=D;document.getElementById('relFrame').srcdoc=relDoc(D);return {a:G.length,dd};},old);
  await f.locator('#ysel').waitFor({state:'attached'});await page.waitForTimeout(500);
  const shot=async n=>{await page.waitForTimeout(500);await page.screenshot({path:out+'/yy-'+d+n+'.png'});};
  const days=()=>f.locator('#tlbox').evaluate(e=>e.textContent);
  assert((await days()).includes('26/'+N.dd)&&(await days()).includes('27/'+N.dd),'같은 월·일이 연도로 안 나뉨(27/01/02 모양)');assert(!/\d\d\.\d\d\//.test(await days()),'27.01/02 같은 섞인 모양 없음');await shot(1);
  if(w>640){assert(!await f.locator('#ysel').isVisible());assert.equal(await mon('2027-1').count(),0);await mon('2027').click();}
  else{assert(!await f.locator('.yb').first().isVisible());assert.match(await f.locator('#ysel option').first().innerText(),new RegExp('전체 기간 · '+(N.a+20)+'판'));await f.locator('#ysel').selectOption('2027');}
  const total=f.locator('#mons button[aria-pressed="true"]');assert.equal(await total.count(),1);assert.match(await total.innerText(),/2027년 전체 20판/);
  assert(!/(^|\D)27\/\d\d\/\d\d/.test(await days()),'한 해만 볼 땐 연도 없이');await shot(2);
  await mon('2027-1').click();assert.match(await total.innerText(),/1월 8판/);assert(await mon('2027-12').count()||!N.dd.startsWith('12'));await shot(3);
  // 기간을 바꿔도 지도 확대 버튼이 남아 있음
  assert.equal(await f.locator('.mzoom').count(),1);await f.locator('.mzoom [data-z="+"]').click();assert(!await f.locator('.mzoom [data-z="-"]').isDisabled());
  // 고른 기간 기억 + 가로 넘침 없음
  assert.equal(await f.locator('body').evaluate(()=>localStorage.getItem('rel-mon')),'2027-1');
  assert(await f.locator('body').evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침');
  if(w>640){await mon('2026').click();assert.match(await total.innerText(),new RegExp('2026년 전체 '+N.a+'판'));await mon('').click();}
  else await f.locator('#ysel').selectOption('');
  assert.equal(await f.locator('body').evaluate(()=>localStorage.getItem('rel-mon')),'');
 }
 console.log('기록실 연도 OK');};
