/* 모의 밴픽: 대회·랭크 순서, 되돌리기, 라인 바꾸기, 피어리스 잠금, 새로고침 유지, 공유 링크, 방 팀 불러오기.
   python3 tests/site/live.py && node tests/site/run.js tests/site/vb.js --live */
const assert=require('assert');
module.exports=async({page,ctx,errs,out,tab})=>{
 page.on('dialog',d=>d.accept());await ctx.grantPermissions(['clipboard-read','clipboard-write']).catch(()=>{});
 const U='http://kgs.test/';await page.goto(U);await page.evaluate(()=>{localStorage.clear();});await page.goto(U+'?tab=vb');await page.waitForSelector('#stRoom:not(.soff) #vbPub:not([hidden]) #vbgrid button');
 const seq=()=>page.evaluate(()=>VB.seq.map(x=>x.c)),free=()=>page.click('#vbgrid button:not([disabled])'),turn=()=>page.textContent('#vbturn b'),act=a=>page.click('#vbPub [data-va="'+a+'"]');
 const run=async()=>{const o=[];while((await turn())!=='밴픽 끝!'){o.push(await turn());await free();}return o.map(x=>(x[0]==='블'?'b':'r')+(x.endsWith('밴')?'B':'P')).join(' ');};
 // 확정된 방 팀 + 피어리스 기록 불러오기
 await page.evaluate(()=>{const N=bdP().filter(p=>p.w>3).slice(0,10).map(p=>p.n);SNAP.rooms=[{id:'x1',n:'시험 내전',t:Date.now(),mode:3,pick:{L:[0,1,2,3,4].map(i=>[N[i],0,0,1,N[i+5],0,0,1])}}];SNAP.bp.find(p=>p[0]===N[0])[14]=[['아리',12,58]];BDP=null;vbAuto();vbDraw();});
 await page.waitForSelector('.vb-most button');assert.match(await page.textContent('#vbroom'),/시험 내전 팀으로 하는 중/);assert.match(await page.textContent('#vbstat .vb-mc'),/아리12판 58%/);await page.screenshot({path:out+'/vb-stat.png',fullPage:true});
 assert.equal(await page.locator('.vb-nm em').count(),10);
 // 많이 한 챔피언·내전 픽은 지금 맡은 라인으로 뛴 내전만: 서폿 하던 사람을 미드로 옮기면 서폿 챔피언은 안 나옴(라인 기록 없는 경기도 빠짐)
 {const keep=await page.evaluate(()=>{const o=[JSON.stringify(VB),MYREL.games],n=VB.P.b[4],T=['x1','x2','x3'],g=(L,c,w)=>{const a=T.concat('x4');a.splice(L,0,n);return {w:w?a:[],l:w?[]:a,pc:{[n]:c},ln:w?{w:a,l:[]}:{w:[],l:a},kda:{[n]:'4/2/4'}};};
   MYREL.games=[g(4,'쓰레쉬',1),g(4,'쓰레쉬',0),g(4,'레오나',1),g(2,'아리',1),{w:[n],l:[],pc:{[n]:'가렌'}}];VBMOST=null;vbDraw();return o;});
  const at=i=>page.evaluate(i=>{const r=document.querySelectorAll('#vbtb .vb-row')[4],c=document.querySelectorAll('#vbstat .vb-ln')[i].querySelector('.vb-p.b');return [[...r.querySelectorAll('.vb-most button')].map(b=>b.title),[...c.querySelectorAll(':scope>.vb-cr')].map(b=>b.dataset.vm),[...c.querySelectorAll('h4')].pop().textContent];},i);
  assert.deepEqual(await at(4),[['쓰레쉬 서폿 2판 1승','레오나 서폿 1판 1승'],['쓰레쉬','레오나'],'서폿 내전 픽']);
  await page.selectOption('[data-vl="b4"]','2');assert.deepEqual(await at(2),[['아리 미드 1판 1승'],['아리'],'미드 내전 픽']);
  await page.selectOption('[data-vl="b2"]','0');assert.deepEqual(await at(0),[[],[],'탑 내전 픽']);assert.match(await page.textContent('#vbstat .vb-ln .vb-p.b .vb-no'),/탑 라인으로 뛴 내전이 없어요/);
  assert.equal(await page.evaluate(()=>vbQuick(VB.P.b[0])[0][0]),'쓰레쉬','팀짜기 보드는 라인 상관없이');
  await page.evaluate(o=>{VB=vbNorm(JSON.parse(o[0]));MYREL.games=o[1];VBMOST=null;vbSave();vbDraw();},keep);}
 // 줄 맞춤: 한 명만 그 라인 내전이 없어도 두 팀의 같은 줄·가운데 목록이 나란하고, 이름이 길어도 칸 밖으로 안 나감. 빈 팀도 같음
 {const keep=await page.evaluate(()=>{const o=JSON.stringify(VB),P={b:[],r:[]},u=new Set();[0,1,2,3,4].forEach(L=>{const N=bdP().map(p=>p.n).filter(n=>!u.has(n)&&vbLaneTop(n,L).length>2).sort((a,b)=>b.length-a.length);['b','r'].forEach((t,i)=>{P[t][L]=N[i];u.add(N[i]);});});
   P.r[1]=bdP().map(p=>p.n).find(n=>!u.has(n)&&!vbLaneTop(n,1).length);VB=vbNew();VB.P=P;vbDraw();return o;}),size=page.viewportSize();
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#vbtr .vb-row')].map(r=>!!r.querySelector('.vb-most'))),[true,false,true,true,true]);
  for(const k of ['팀','빈 팀']){if(k==='빈 팀')await page.evaluate(()=>{VB=vbNew();vbDraw();});for(const w of [1200,1000,861,800,390,360]){await page.setViewportSize({width:w,height:900});await page.waitForTimeout(150);
   const m=await page.evaluate(()=>{const R=e=>e.getBoundingClientRect(),q=s=>[...document.querySelectorAll(s)],y=(e,k)=>Math.round(R(e)[k]),T=['b','r'].map(t=>document.getElementById('vbt'+t)),pool=document.querySelector('.vb-pool');
    return {rows:T.map(t=>[...t.querySelectorAll('.vb-row')].map(r=>y(r,'top')+'~'+y(r,'bottom')).join()),box:T.concat(innerWidth>860?pool:[]).map(e=>y(e,'top')+'~'+y(e,'bottom')),grid:Math.round(R(pool).bottom-R(document.getElementById('vbgrid')).bottom),h:R(document.getElementById('vbgrid')).height,
     out:T.flatMap(t=>[...t.querySelectorAll('*')].filter(e=>e.offsetWidth&&!e.closest('em')&&(R(e).right>R(t).right+.5||R(e).bottom>R(t).bottom+.5)).map(e=>e.className||e.tagName)),wide:document.documentElement.scrollWidth-innerWidth};});
   assert.equal(m.rows[0],m.rows[1],'두 팀 줄 '+k+w);assert.equal(new Set(m.box).size,1,'칸 위아래 '+k+w+' '+m.box);assert.equal(m.grid,0);assert(m.h>200,'목록 높이 '+m.h);assert.deepEqual(m.out,[],'칸 밖 '+k+w);assert(m.wide<=0);}}
  await page.setViewportSize(size);await page.evaluate(o=>{VB=vbNorm(JSON.parse(o));vbSave();vbDraw();},keep);}
 // 대회 순서
 await act('skip');assert.deepEqual(await seq(),['']);await act('undo');assert.equal((await seq()).length,0);
 await page.fill('#vbq','ㅌㅇㅅㅌㄷ');await page.press('#vbq','Enter');assert.deepEqual(await seq(),['트위스티드 페이트']);
 const m=page.locator('#vbtr .vb-most button:not([disabled])').first(),mc=await m.getAttribute('data-vm');await m.click();assert.equal((await seq())[1],mc);
 await free();await free();await free();await free();
 await page.click('[data-vs="b2"]');await free();assert.equal(await page.evaluate(()=>VB.seq[6].L),2);
 await page.click('[data-vs="b2"]');await page.click('[data-vs="b0"]');assert.equal(await page.evaluate(()=>VB.seq[6].L),0);

 // 라인 바꾸기: 사람 + 고른 챔피언이 같이 이동, 상대 팀·순서는 그대로, 새로고침해도 유지
 const st=()=>page.evaluate(()=>({b:VB.P.b.slice(),r:VB.P.r.slice(),v:vbView(),n:VB.seq.length})),A=await st();
 await page.selectOption('[data-vl="b0"]','3');const B=await st();
 assert.deepEqual([B.b[3],B.b[0],B.v.b.P[3],B.v.b.P[0]],[A.b[0],A.b[3],A.v.b.P[0],A.v.b.P[3]]);assert(B.v.b.P[3]);assert.deepEqual([B.r,B.v.r,B.v.b.B,B.n],[A.r,A.v.r,A.v.b.B,A.n]);
 assert.equal(await page.evaluate(()=>document.activeElement.dataset.vl),'b3');
 // 칸은 제자리: 첫째 칸이 원딜, 넷째 칸이 탑. 다음 빈 칸은 위에서부터
 const rows=()=>page.$$eval('#vbtb .vb-row',L=>L.map(x=>[x.querySelector('small').textContent.split(' ')[0],x.querySelector('em').firstChild.textContent]));
 assert.deepEqual(await rows(),['원딜','정글','미드','탑','서폿'].map((l,i)=>[l,A.b[i]]));assert.equal(await page.evaluate(()=>vbNext('b',['','','','',''])),3);
 assert.deepEqual(await page.evaluate(()=>[vbNorm(JSON.parse(localStorage.getItem('lol-vb'))).od.b,vbNorm({od:{b:[0,0,1,2,3]}}).od.b]),[[3,1,2,0,4],[0,1,2,3,4]]);assert.match(await page.textContent('#vbroom'),/팀으로 하는 중/);
 await page.evaluate(()=>{vbAuto();vbDraw();});assert.deepEqual((await st()).b,B.b);assert.deepEqual(await page.evaluate(()=>vbNorm(JSON.parse(localStorage.getItem('lol-vb'))).P.b),B.b);
 await page.selectOption('[data-vl="b3"]','0');assert.deepEqual(await st(),A);
 for(const w of [1200,390]){await page.setViewportSize({width:w,height:900});await page.waitForTimeout(300);await page.screenshot({path:out+'/vb-mid-'+w+'.png'});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+w);}
 await page.reload();await page.waitForSelector('#vbgrid button');assert.equal((await seq()).length,7);
 assert.equal(await run(),'rP rP bP bP rP rB bB rB bB rP bP bP rP');
 const s1=await seq();assert.equal(new Set(s1).size,20);
 // 공유 링크
 await act('link');await page.waitForFunction(()=>document.getElementById('vbmsg').textContent);console.log(await page.textContent('#vbmsg'));
 const code=await page.evaluate(()=>b64e(VB));await page.evaluate(()=>localStorage.clear());await page.goto(U+'?tab=vb&vb='+code);await page.waitForSelector('#vbgrid button');assert.deepEqual(await seq(),s1);assert(!page.url().includes('vb='));
 console.log(await page.evaluate(()=>vbText()));
 // 피어리스 다음 판: 지난 픽 10개만 잠김
 await page.check('#vbfl');await act('next');assert.equal(await page.locator('#vbgrid [data-st="lock"]').count(),10);
 // 랭크 방식
 await page.click('[data-vo="r"]');assert.equal(await run(),'bB rB bB rB bB rB bB rB bB rB bP rP rP bP bP rP rP bP bP rP');
 for(const w of [1200,390]){await page.setViewportSize({width:w,height:900});await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(300);await page.screenshot({path:out+'/vb-end-'+w+'.png',fullPage:w===1200});}
 // 진행 중인 3판 방의 피어리스 기록
 await page.evaluate(()=>{SNAP.rooms=[{id:'x2',n:'시험 2',t:Date.now(),mode:3,s:{b:1,r:0,h:[1],c:[{b:['아리','리신','','',''],r:['제드','','','','']}]},pick:{L:[0,1,2,3,4].map(i=>['가'+i,0,0,1,'나'+i,0,0,1])}}];VB.seq=[{c:'가렌'}];vbAuto();vbDraw();});
 assert.equal(await page.evaluate(()=>VB.seq.length),1);assert.match(await page.textContent('#vbroom'),/짜여 있어요/);
 await page.click('#vbroom [data-vr="x2"]');assert.deepEqual(await page.evaluate(()=>[VB.fl,VB.seq.length,[...vbLock(VB)]]),[1,0,['아리','리 신','제드']]);
 // 밴픽 전이면 새 판 기록·새 방이 자동으로 들어옴
 assert.deepEqual(await page.evaluate(()=>{SNAP.rooms[0].s.c.push({b:['가렌'],r:['럭스']});vbAuto();const a=VB.hist.length;SNAP.rooms=[Object.assign({},SNAP.rooms[0],{id:'x3',s:null})];vbAuto();return [a,VB.hist.length,VB.rs.slice(0,2)];}),[2,0,'x3']);
 // 전략실: 안쪽 탭, 보드 팀 넘기기, 새로고침 유지, 설명서 버튼
 await page.evaluate(()=>{SNAP.rooms=[];});await page.click('[data-sttab="bd"]');assert(await page.isHidden('#vbPub'));
 await page.evaluate(()=>{const N=bdP().slice(0,10).map(p=>p.n);BD.ppl=N.map(n=>({n}));BD.a=N.slice(0,5);BD.b=N.slice(5);bdSave();bdDraw();});await page.waitForTimeout(200);
 for(const w of [1200,390]){await page.setViewportSize({width:w,height:900});await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(300);await page.screenshot({path:out+'/st-bd-'+w+'.png'});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'보드 가로 넘침 '+w);}
 await page.click('#bdBoard [data-act="vb"]');assert(await page.isVisible('#vbPub'));assert(await page.isHidden('#bdBoard'));assert.deepEqual(await page.evaluate(()=>[VB.P.b,VB.P.r,VB.rs]),await page.evaluate(()=>[BD.a,BD.b,'']));
 await page.goto(U);await page.waitForSelector('#vbPub:not([hidden])');assert.equal(await page.getAttribute('.stabs [aria-selected=true]','data-st'),'plan');
 await tab('info');await page.click('[data-inf="guide"]');await page.click('[data-gdgo="bd"]');assert(await page.isVisible('#bdBoard'));
 await page.goto(U+'?tab=vb');await page.waitForSelector('#vbgrid button');assert(await page.isVisible('#vbPub'));
 // 망가진 코드·이상한 값
 const bad=await page.evaluate(()=>{const x='<img src=x onerror=window.XSS=1>',v=vbNorm({P:{b:[x,1,null]},seq:[{c:'없는챔프'},{c:'아리'},{c:'아리'},{c:'제드'}],hist:[null,{b:'x'}]});VB=v;vbDraw();return [v.seq.length,v.hist.length,window.XSS];});assert.deepEqual(bad,[2,1,undefined]);
 await page.goto(U+'?tab=vb&vb=%%%');await page.waitForSelector('#vbgrid button',{state:'attached'});
 console.log('모의 밴픽 OK');};
