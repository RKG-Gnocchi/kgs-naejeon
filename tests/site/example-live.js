/* 예시: 실제 공개 데이터로 '내 점수'에서 한 사람을 조회해 카드 글과 스크린샷을 남김.
   python3 tests/site/live.py && node tests/site/run.js tests/site/example-live.js --live */
module.exports=async({page,out})=>{const who=process.env.WHO||'현상유지';
 for(const w of [1100,390]){await page.setViewportSize({width:w,height:900});
  await page.goto('http://kgs.test/');await page.evaluate(n=>{localStorage.clear();localStorage.setItem('lol-stab','me');localStorage.setItem('lol-my',n);},who);
  await page.goto('http://kgs.test/');await page.waitForTimeout(4000);
  console.log(w,await page.evaluate(()=>{const c=document.querySelector('.my-card');return c?c.innerText.replace(/\s+/g,' ').slice(0,200):'카드 없음';}));
  const c=await page.$('.my-card');if(c)await c.screenshot({path:out+'/my-'+w+'.png'});}};
