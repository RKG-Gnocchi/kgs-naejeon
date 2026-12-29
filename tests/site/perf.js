/* 운영진 활약 점수 표의 "탱킹·CC 넣은 점수와 비교": 켜고 꺼도 팀 짜기 보정(pfMap)·공개 보정(hxSnap)이 그대로인지, 손으로 계산한 탱킹·CC 값과 같은지, 넘침.
   node tests/site/run.js tests/site/perf.js */
const assert=require('assert');
const N=['새벽기사','모닥불','유리검','은방패','달빛수호','붉은망토','철갑토끼','바람개비','느린화살','별사탕'],C=[['오른','잭스'],['자크','그레이브즈'],['아리','오리아나'],['진','애쉬'],['레오나','룰루']];
module.exports=async({page,out,tab})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),F={'cfg/roles':{owner:['o@x.com'],editors:[]}},t0=Date.now()-20*864e5;let sd=11;const rnd=(a,b)=>{sd=(sd*1103515245+12345)%2147483648;return a+Math.floor(sd/65536)%(b-a+1);};
 N.forEach((n,i)=>{F['pool/p'+i]=J({n,t:'골드1',r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반',a:''});});
 /* 새벽기사 쪽은 늘 탱커(많이 맞고 CC 많음, 딜 낮음), 상대는 비탱커. 마지막 경기는 받은 피해·CC 가 없는 예전 기록 */
 const GM=[];for(let i=0;i<8;i++){const A=N.slice(0,5),B=N.slice(5),aw=i%3!==2,s={},pc={};[A,B].forEach((T,q)=>T.forEach((n,L)=>{const tk=!q&&[0,1,4].includes(L);pc[n]=C[L][q];s[n]={CHAMPIONS_KILLED:rnd(1,8),NUM_DEATHS:rnd(1,7),ASSISTS:rnd(3,14),GOLD_EARNED:rnd(8e3,14e3),VISION_SCORE:rnd(15,60),TURRETS_KILLED:rnd(0,3),DRAGON_KILLS:rnd(0,2),TOTAL_DAMAGE_DEALT_TO_CHAMPIONS:tk?rnd(7e3,12e3):rnd(14e3,28e3),...(i===7?{}:{TOTAL_DAMAGE_TAKEN:tk?rnd(38e3,52e3):rnd(14e3,24e3),TIME_CCING_OTHERS:tk?rnd(30,60):rnd(3,15)})};}));
  const g={w:aw?A:B,l:aw?B:A,t:t0+i*864e5,k:.1,m:1,pc,ln:{w:aw?A:B,l:aw?B:A},st:s,meta:{gameLength:18e5}};GM.push(g);F['games/g'+i]=J(g);}
 await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},F);await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 await page.setViewportSize({width:1280,height:900});await page.goto('about:blank');await page.goto(U);await page.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&games.length===8&&pool.length===10,null,{timeout:15000});
 const team=()=>page.evaluate(()=>{PFC.k='';return JSON.stringify([pfMap(),hxSnap()]);}),t1=await team();
 await page.evaluate(()=>{setRV('perf');perfDraw();let p=document.getElementById('perftbl');while(p=p.parentElement){p.hidden=false;if(getComputedStyle(p).display==='none')p.style.display='block';}});
 const hd=()=>page.$$eval('#perftbl .pft th',a=>a.map(x=>x.textContent.replace(/[▼▲]/,'')));assert.deepEqual(await hd(),['이름','라인','판','KDA','딜%','골드/분','시야/분','포탑','오브젝트','킬관여','지수','보정']);assert.equal(await page.locator('.pfxb').count(),0);
 await page.click('[data-pfx]');assert.deepEqual(await hd(),['이름','라인','판','KDA','딜%','골드/분','시야/분','포탑','오브젝트','킬관여','탱킹','CC/분','지수','지금 보정','포함 보정','차이']);
 assert.equal(await team(),t1,'비교를 켜도 팀 짜기·공개 보정은 그대로');
 /* 손 계산: 새벽기사(탑) 탱킹·CC 평균 = 값이 있는 7판 평균 */
 const v=GM.slice(0,7).map(g=>{const T=N.slice(0,5),x=g.st[N[0]],S=k=>T.reduce((a,n)=>a+g.st[n][k],0);return [x.TOTAL_DAMAGE_TAKEN/S('TOTAL_DAMAGE_TAKEN')-(x.NUM_DEATHS+1)/(S('NUM_DEATHS')+5),x.TIME_CCING_OTHERS/30];}),av=i=>v.reduce((a,x)=>a+x[i],0)/7;
 const R=await page.evaluate(()=>perfCalc().map(x=>({...x}))),me=R.find(x=>x.n===N[0]);assert(Math.abs(me.tank-av(0))<1e-9&&Math.abs(me.cc-av(1))<1e-9);
 assert(R.every(x=>[2,3].includes(x.lane)?x.z2===x.z&&x.b2===x.b:true),'미드·원딜은 그대로');assert(me.z2>me.z,'탱커 쪽이 올라감');assert.deepEqual(await page.evaluate(()=>PFW2.map(w=>Math.round(Object.values(w).reduce((a,b)=>a+b,0)*100))),[100,100,100,100,100]);
 const row=await page.locator('#perftbl .pft tr',{hasText:N[0]}).locator('td').allTextContents();assert.equal(row[10],'+'+(av(0)*100).toFixed(1)+'%p');assert.equal(row[11],av(1).toFixed(2));
 assert.match(await page.textContent('.pfxb'),/탑 딜 35→20, 탱킹 0→10, CC 0→5.*정글 딜 20→10, 탱킹 0→5, CC 0→5.*서폿 딜 10→0, 탱킹 0→5, CC 0→5/);
 const sum=await page.$$eval('.pfxt tbody tr',a=>a.map(r=>[...r.children].map(c=>c.textContent)));assert.deepEqual(sum[0].slice(0,3),['탱커 챔피언','24','75%']);assert.deepEqual(sum[1].slice(0,3),['그 외','24','25%']);assert.deepEqual(sum.slice(2).map(r=>r[0]),['탑','정글','서폿']);
 for(const [w,d] of [[1280,0],[1280,1],[760,0],[360,0],[360,1]]){await page.setViewportSize({width:w,height:900});await page.evaluate(d=>document.documentElement.classList.toggle('pdark',!!d),d);await page.waitForTimeout(300);const o=await page.evaluate(()=>{const b=document.getElementById('perftbl').getBoundingClientRect();return [document.documentElement.scrollWidth-innerWidth,[...document.querySelectorAll('#perftbl .pfxb,#perftbl .pfxg>div,#perftbl .pfxo,#perftbl .pfxt td')].filter(e=>e.getBoundingClientRect().right>b.right+1).length+[...document.querySelectorAll('.pfxb .pfw')].filter(e=>e.scrollWidth>e.clientWidth+1).length];});assert(o[0]<=0&&!o[1],'넘침 '+w+' '+o);await page.locator('#perftbl').screenshot({path:out+'/pf-'+w+(d?'-d':'')+'.png'});}
 await page.setViewportSize({width:1280,height:900});await page.click('#perftbl [data-pfs="df"]');const df=await page.$$eval('#perftbl .pft tbody tr',a=>a.map(r=>r.lastElementChild.textContent).filter(x=>x!=='-').map(Number));assert.deepEqual(df,df.slice().sort((a,b)=>b-a),'차이로 정렬');
 await page.click('[data-pfx]');assert.equal((await hd()).length,12);assert.equal(await page.evaluate(()=>PFS),'b');console.log('활약 점수 비교 표 OK');};
