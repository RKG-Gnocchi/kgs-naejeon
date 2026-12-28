/* 기록실: 안쪽 틀(iframe)에 스크롤바가 생기거나 아래가 잘리지 않는지 (--live --bars) */
const assert=require('assert');
module.exports=async({page,out})=>{let n=0;
 for(const w of [1200,1040,760,360,327]){await page.setViewportSize({width:w,height:700});await page.goto('http://kgs.test/?tab=rel');const f=page.frameLocator('#relFrame'),T=f.locator('.tabs button');await T.first().waitFor();
  for(let i=0,c=await T.count();i<c;i++){await T.nth(i).click();const name=w+' '+await T.nth(i).innerText();let r;
   for(let k=0;k<12;k++){await page.waitForTimeout(150);r=await f.locator('body').evaluate(()=>{const d=document.documentElement;return {iw:innerWidth,ih:innerHeight,cw:d.clientWidth,ch:d.clientHeight,sw:d.scrollWidth,mb:document.querySelector('main').getBoundingClientRect().bottom};});if(r.mb<=r.ch&&r.ch-r.mb<20)break;}
   assert(r.cw===r.iw&&r.ch===r.ih,'안쪽 스크롤바 '+name+JSON.stringify(r));assert(r.sw<=r.cw,'가로 넘침 '+name+JSON.stringify(r));assert(r.mb<=r.ch,'아래 잘림 '+name+JSON.stringify(r));n++;
   if(/칭호/.test(name)&&(w===1040||w===360)){await page.evaluate(()=>localStorage.setItem('kgs-theme','dark'));await page.evaluate(()=>scrollTo(0,1e6));await page.waitForTimeout(200);await page.screenshot({path:out+'/tb-'+w+'.png'});await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(150);await page.screenshot({path:out+'/tt-'+w+'.png'});}}}
 console.log('기록실 스크롤바 OK '+n);};
