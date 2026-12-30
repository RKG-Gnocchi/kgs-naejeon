/* 활약 점수 · 세부 기록(st)이 빠진 팀원이 있는 판: 고치기 전(perfCalc(false))·후(perfCalc(true)) 값이 손 계산과 같은지, 팀 짜기·공개 저장본은 PFFULL 값만 쓰는지, 운영진 미리 보기 표·빠진 경기 목록·넘침.
   node tests/site/run.js tests/site/pffix.js */
const assert=require('assert');
const N=['새벽기사','모닥불','유리검','은방패','달빛수호','붉은망토','철갑토끼','바람개비','느린화살','별<b>사탕'],X='손님<i>한명',C=[['오른','잭스'],['자크','그레이브즈'],['아리','오리아나'],['진','애쉬'],['레오나','룰루']];
module.exports=async({page,out})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),F={'cfg/roles':{owner:['o@x.com'],editors:[]}},t0=Date.UTC(2026,11,1,3);let sd=11;const rnd=(a,b)=>{sd=(sd*1103515245+12345)%2147483648;return a+Math.floor(sd/65536)%(b-a+1);},near=(a,b,m)=>assert(Math.abs(a-b)<1e-9,m+' '+a+' ≠ '+b);
 N.forEach((n,i)=>{F['pool/p'+i]=J({n,t:'골드1',r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반',a:''});});
 /* 9판. 셋째·넷째 판은 새벽기사 팀 미드가 명단에 없는 손님(st 없음, 전적 kda 만 있음), 다섯째 판은 상대 원딜의 st 와 kda 가 모두 없음 */
 const GM=[];for(let i=0;i<9;i++){const A=N.slice(0,5),B=N.slice(5);if(i===2||i===3)A[2]=X;const st={},pc={},kda={};[A,B].forEach((T,q)=>T.forEach((n,L)=>{const k=rnd(1,9),d=rnd(1,7),a=rnd(3,14);pc[n]=C[L][q];kda[n]=k+'/'+d+'/'+a;st[n]={CHAMPIONS_KILLED:k,NUM_DEATHS:d,ASSISTS:a,GOLD_EARNED:rnd(8e3,14e3),VISION_SCORE:rnd(15,60),TURRETS_KILLED:rnd(0,3),DRAGON_KILLS:rnd(0,2),TOTAL_DAMAGE_DEALT_TO_CHAMPIONS:rnd(7e3,28e3),TOTAL_DAMAGE_TAKEN:rnd(14e3,40e3),TIME_CCING_OTHERS:rnd(3,60)};}));
  delete st[X];if(i===4){delete st[B[3]];delete kda[B[3]];}const aw=i%3!==2,g={w:aw?A:B,l:aw?B:A,t:t0+i*864e5,k:.1,m:1,pc,kda,ln:{w:aw?A:B,l:aw?B:A},st,meta:{gameLength:18e5}};GM.push(g);F['games/g'+i]=J(g);}
 const open=async f=>{await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},f);await page.goto('about:blank');await page.goto(U);await page.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&games.length===9&&pool.length===10,null,{timeout:15000});};
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await page.setViewportSize({width:1280,height:900});await open(F);
 const S=await page.evaluate(()=>[false,true].map(f=>perfCalc(f).S.map(({n,L,t,kda,dmg,gold,vis,tur,obj,kp,tank,cc,z,z0,ty,full})=>({n,L,t,kda,dmg,gold,vis,tur,obj,kp,tank,cc,z,z0,ty,full})))),at=(q,n,i)=>S[q].find(s=>s.n===n&&s.t===GM[i].t),sum=a=>a.reduce((x,y)=>x+y,0);
 assert.equal(S[0].length,87);const tm=(g,n)=>g.ln.w.includes(n)?g.ln.w:g.ln.l;
 /* 고치기 전: 빠진 사람을 뺀 합계(지금 팀 짜기에 쓰는 값) · 후: 킬은 전적으로, 딜 비중·탱킹은 모름 */
 for(const i of [2,3])for(const n of [N[0],N[1],N[3],N[4]]){const g=GM[i],T=tm(g,n),h=T.filter(m=>g.st[m]),x=g.st[n],ka=x.CHAMPIONS_KILLED+x.ASSISTS,a=at(0,n,i),b=at(1,n,i);assert.equal(h.length,4);
  near(a.kp,Math.min(1,ka/sum(h.map(m=>g.st[m].CHAMPIONS_KILLED))),'전 킬 관여');near(b.kp,Math.min(1,ka/sum(T.map(m=>+g.kda[m].split('/')[0]))),'후 킬 관여');assert(b.kp<=a.kp);near(a.dmg,x.TOTAL_DAMAGE_DEALT_TO_CHAMPIONS/sum(h.map(m=>g.st[m].TOTAL_DAMAGE_DEALT_TO_CHAMPIONS)),'전 딜');assert.equal(b.dmg,null);assert(a.tank!=null);assert.equal(b.tank,null);['kda','gold','vis','tur','obj','cc'].forEach(k=>assert.equal(a[k],b[k],k));}
 /* 전적에도 킬이 없으면 킬 관여도 모름. 같은 판의 상대 팀, 다른 판은 그대로 */
 assert.equal(at(1,N[5],4).kp,null);S[0].forEach((a,j)=>{if(a.full)['kda','dmg','gold','vis','tur','obj','kp','tank','cc'].forEach(k=>assert.equal(a[k],S[1][j][k]));});assert.equal(S[0].filter(s=>!s.full).length,12);
 /* 점수: 모르는 값은 0(평균)으로, 비교 평균에도 넣지 않음 */
 {const W0={kda:.3,dmg:.35,gold:.25,tur:.1},s=at(1,N[0],2),z0=sum(Object.keys(W0).map(k=>{if(s[k]==null)return 0;const v=S[1].filter(x=>x.L===0&&x[k]!=null).map(x=>x[k]),m=sum(v)/v.length;return W0[k]*(s[k]-m)/Math.sqrt(sum(v.map(x=>(x-m)**2))/v.length);}));near(s.z0,z0,'라인 점수');assert.equal(S[1].filter(x=>x.L===0&&x.dmg!=null).length,15);}
 /* 팀 짜기·공개 저장본·운영진 표는 PFFULL 값. 인분·지표는 고치기와 상관없음 */
 const R=await page.evaluate(()=>[false,true].map(f=>perfCalc(f).map(x=>({n:x.n,L:x.lane,b:x.b,cnt:x.cnt})))),on=await page.evaluate(()=>PFFULL);assert.equal(on,false,'적용하면 이 검사와 미리 보기 글을 같이 고칠 것');
 const pf=await page.evaluate(()=>{PFC.k='';return pfMap();});R[+on].forEach(x=>assert.equal((pf[x.n]||[])[x.L]||0,x.b||0,x.n));
 /* 미리 보기 표 = 두 계산이 다른 줄 전부, 차이가 큰 순서 */
 await page.evaluate(()=>{setRV('perf');perfDraw();let p=document.getElementById('perftbl');while(p=p.parentElement){p.hidden=false;if(getComputedStyle(p).display==='none')p.style.display='block';}});
 const K=['탑','정글','미드','원딜','서폿'],ex=R[0].map(a=>[a,R[1].find(b=>b.n===a.n&&b.L===a.L)]).filter(([a,b])=>a.b!==b.b).map(([a,b])=>[a.n,K[a.L]+' '+a.cnt+'판',a.b,b.b,Math.round((b.b-a.b)*100)/100]),tb=await page.$$eval('.pffxt tbody tr',a=>a.map(r=>[...r.children].map((c,i)=>i<2?c.textContent:+c.textContent)));
 assert(ex.length>=3,'바뀌는 사람 '+ex.length);const so=a=>a.slice().sort((x,y)=>(x[0]+x[1]).localeCompare(y[0]+y[1]));assert.deepEqual(so(tb),so(ex));const d=tb.map(r=>Math.abs(r[4]));assert.deepEqual(d,d.slice().sort((a,b)=>b-a));
 const tx=await page.locator('.pffx').innerText();assert.match(tx,/빠진 판이 3판/);assert.match(tx,/아직 팀 짜기에는 적용하지 않았어요/);assert(tx.includes('빠진 경기: 12/5 느린화살 · 12/4 '+X+' · 12/3 '+X),tx);assert.equal(await page.locator('.pffx i').count(),0,'이름은 글자 그대로');
 for(const [w,dk] of [[1280,0],[1280,1],[360,0],[360,1]]){await page.setViewportSize({width:w,height:900});await page.evaluate(k=>{localStorage.setItem('kgs-theme',k?'dark':'light');document.documentElement.classList.toggle('pdark',false);document.documentElement.dataset.theme=k?'dark':'light';},dk);await page.waitForTimeout(200);const o=await page.evaluate(()=>{const b=document.querySelector('.pffx'),r=b.getBoundingClientRect();return [document.documentElement.scrollWidth-innerWidth,b.scrollWidth-b.clientWidth,[...b.querySelectorAll('td,p')].filter(e=>e.getBoundingClientRect().right>r.right+1).length];});assert(o.every(x=>x<=0),w+' 넘침 '+o);await page.locator('.pffx').screenshot({path:out+'/pffix-'+w+(dk?'-d':'')+'.png',style:'header,.top,.prh{visibility:hidden!important}'});}
 /* 빠진 판이 없으면 칸 자체가 없음 */
 const F2={...F};GM.forEach((g,i)=>{if([2,3,4].includes(i))F2['games/g'+i]=J({...GM[0],t:g.t});});await open(F2);await page.evaluate(()=>{setRV('perf');perfDraw();});assert.equal(await page.locator('.pft').count(),1);assert.equal(await page.locator('.pffx').count(),0);
 console.log('빠진 세부 기록 미리 보기 OK');};
