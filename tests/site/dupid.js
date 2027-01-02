/* 겹치는 id 찾기: 탭을 모두 열어 본 뒤 문서(기록실 iframe 안 포함)에 같은 id 가 두 번 이상 있는지.
   운영진: node tests/site/run.js tests/site/dupid.js   공개(실제 데이터): python3 tests/site/live.py && node tests/site/run.js tests/site/dupid.js --live */
const assert=require('assert');
module.exports=async({page,errs})=>{const live=process.argv.includes('--live');
 if(!live){await page.goto('http://kgs.test/');await page.evaluate(()=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify({'cfg/roles':{owner:['o@x.com'],editors:[]}}));});
  await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});}
 await page.goto('http://kgs.test/');await page.waitForSelector('[data-nv]',{state:'attached'});await page.waitForTimeout(3000);
 const dup=()=>page.evaluate(()=>{const f=d=>{const c={};d.querySelectorAll('[id]').forEach(e=>{c[e.id]=(c[e.id]||0)+1;});return Object.entries(c).filter(([,n])=>n>1);};
   const o={page:f(document)};document.querySelectorAll('iframe').forEach((x,i)=>{try{if(x.contentDocument)o['iframe'+i]=f(x.contentDocument);}catch(_){}});return o;});
 const keys=await page.$$eval('[data-nv]',L=>[...new Set(L.map(x=>x.dataset.nv))]);const seen={};
 for(const k of keys){await page.evaluate(k=>{const b=document.querySelector('[data-nv="'+k+'"]');if(b)b.click();},k);await page.waitForTimeout(600);
  // 안쪽 탭도 한 번씩
  const inner=await page.$$eval('.tp.on [role=tab],.tp.on [data-tabbtn],section:not([hidden]) > .hx-rtabs [role=tab]',L=>L.map((x,i)=>i));
  for(const i of inner){await page.evaluate(i=>{const L=document.querySelectorAll('.tp.on [role=tab],.tp.on [data-tabbtn],section:not([hidden]) > .hx-rtabs [role=tab]');if(L[i])L[i].click();},i);await page.waitForTimeout(250);}
  const d=await dup();Object.entries(d).forEach(([w,L])=>L.forEach(([id,n])=>{const key=w+'#'+id;if(!seen[key])seen[key]={n,tab:k};}));}
 console.log(live?'공개':'운영진','탭',keys.length,'개 · 겹치는 id:',Object.keys(seen).length?Object.entries(seen).map(([k,v])=>k+'×'+v.n+'('+v.tab+')').join(', '):'없음');
 assert.deepEqual(Object.keys(seen),[]);};
