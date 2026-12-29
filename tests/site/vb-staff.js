/* 운영진 화면 모의 밴픽 탭: 방 팀·모스트 불러오기, 밴픽, 공유 링크. node tests/site/run.js tests/site/vb-staff.js */
const assert=require('assert');
module.exports=async({page,errs,out})=>{const N=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오'],J=o=>({j:JSON.stringify(o),u:1}),t=Date.now(),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 page.on('dialog',d=>d.accept());N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'탑',c:'일반',m:i?'':'Ahri 12판 58%, 자유 글, LeeSin 3판'});});fs['games/g1']=J({w:N.slice(0,5),l:N.slice(5),t:t-9e6,m:1,ln:{w:N.slice(0,5),l:N.slice(5)},pc:{'가람':'아리','바다':'제드'},kda:{'바다':'3/2/5'}});
 fs['rooms/r1']=J({n:'시험 방',t,mode:1,pickAt:t,pick:{L:[0,1,2,3,4].map(i=>[N[i],0,0,1,N[i+5],0,0,1]),s:[5,5],ch:[],nm:[]}});
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);await page.goto('http://kgs.test/');
 await page.waitForSelector('#vbgrid button',{state:'attached'});assert.equal(await page.evaluate(()=>SNAPMODE),false);
 await page.click('[data-tabbtn="vb"]');await page.waitForFunction(()=>VB.rs.startsWith('r1|'));assert.match(await page.textContent('#vbstat'),/아리12판 58%.*리 신3판/);assert.match(await page.textContent('#vbstat'),/제드1판 0승 0%KDA 4.0/);assert.deepEqual(await page.evaluate(()=>bpSnap().find(p=>p[0]==='가람')[14]),[['아리',12,58],['리 신',3,null]]);assert.equal(await page.locator('.vb-nm em').count(),10);
 await page.click('#vbtr .vb-most [data-vm="제드"]');await page.fill('#vbq','ㅇㄹ');await page.press('#vbq','Enter');assert.equal(await page.evaluate(()=>VB.seq.length),2);
 for(let i=0;i<7;i++)await page.click('#vbgrid button:not([disabled])');
 for(const th of ['light','dark'])for(const w of [1200,390]){await page.setViewportSize({width:w,height:900});await page.evaluate(x=>{document.documentElement.dataset.theme=x;scrollTo(0,0);},th);await page.waitForTimeout(300);await page.screenshot({path:out+'/vbs-'+th+'-'+w+'.png',fullPage:true});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+w);}
 await page.reload();await page.waitForSelector('.tp.on[data-tab="vb"] .vb-nm em');assert.equal(await page.evaluate(()=>VB.seq.length),9);
 const code=await page.evaluate(()=>b64e(VB));await page.evaluate(()=>{localStorage.removeItem('lol-vb');localStorage.setItem('lol-tab','today');});
 await page.goto('http://kgs.test/?tab=vb&vb='+code);await page.waitForSelector('.tp.on[data-tab="vb"] #vbgrid button');assert.equal(await page.evaluate(()=>VB.seq.length),9);
 console.log('운영진 모의 밴픽 OK',errs.length);};
