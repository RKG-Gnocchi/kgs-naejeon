/* 기본 확인: 공개 화면(로그인 안 함)과 주인 로그인 화면을 열어 콘솔 오류가 없는지. node tests/site/run.js tests/site/check.js */
module.exports=async({page,errs})=>{
for(const who of ['public','owner']){
 await page.goto('http://kgs.test/');await page.evaluate(()=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify({'cfg/roles':{owner:['o@x.com'],editors:[]}}));});
 if(who==='owner')await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 await page.goto('http://kgs.test/');await page.waitForTimeout(5000);
 console.log(who,'| 공개 모드:',await page.evaluate(()=>typeof SNAPMODE!=='undefined'&&SNAPMODE),'| 오류:',errs.length?errs.join(' / '):'없음');}};
