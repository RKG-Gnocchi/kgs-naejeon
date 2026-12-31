/* 이번 내전 팀 화면에서 이름 → 내 점수, 뒤로 가기 → 팀 화면. python3 tests/site/live.py && node tests/site/run.js tests/site/roomme.js --live */
const assert=require('assert');
module.exports=async({page,tab,out})=>{
 for(const w of [1200,390]){await page.setViewportSize({width:w,height:900});await page.goto('http://kgs.test/');await tab('room');await page.waitForSelector('.hx-p .kme');
  const B=page.locator('.hx-p .kme:visible'),n=await B.count();assert(n>=10,'이름 단추 '+n);
  const nm=await B.nth(6).innerText();await B.nth(6).scrollIntoViewIfNeeded();if(w===390)await page.screenshot({path:out+'/roomme-390.png'});await B.nth(6).click();
  await page.waitForFunction(n=>document.querySelector('.stabs [data-st="me"]').getAttribute('aria-selected')==='true'&&document.getElementById('myq').value===n,nm,{timeout:5000});
  assert(!await page.locator('#myScore .my-msg').count(),'명단에서 찾음: '+nm);
  await page.evaluate(()=>history.back());await page.waitForFunction(()=>document.querySelector('.stabs [data-st="room"]').getAttribute('aria-selected')==='true'&&!!document.querySelector('.hx-board').offsetParent,null,{timeout:5000});}
 console.log('이번 내전 이름 → 내 점수 OK');};
