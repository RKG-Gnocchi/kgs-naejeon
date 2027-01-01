/* 모의 밴픽 참가자 빼기(운영진 화면): 줄마다 ✕·모두 빼기·방 팀 다시 불러오기, 밴픽은 그대로, 새로고침 유지, ✕가 이름과 안 겹침. node tests/site/run.js tests/site/vbdel.js */
const assert=require('assert');
module.exports=async({page,errs,out,tab})=>{const N=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오'],J=o=>({j:JSON.stringify(o),u:1}),t=Date.now(),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 page.on('dialog',d=>d.accept());N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'탑',c:'일반'});});
 fs['rooms/r1']=J({n:'시험 방',t,mode:1,pickAt:t,pick:{L:[0,1,2,3,4].map(i=>[N[i],0,0,1,N[i+5],0,0,1]),s:[5,5],ch:[],nm:[]}});
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);await page.goto('http://kgs.test/');
 await page.waitForSelector('#vbgrid button',{state:'attached'});await tab('vb');await page.waitForFunction(()=>VB.rs.startsWith('r1|'));
 const names=()=>page.evaluate(()=>VB.P.b.concat(VB.P.r)),room=()=>page.textContent('#vbroom'),nx=()=>page.locator('#vbPub .vb-x').count();
 assert.equal(await nx(),10);assert.equal(await page.locator('[data-va="clr"]:not([disabled])').count(),1);
 // 밴픽 몇 개 한 뒤 한 명 빼기: 그 이름만 빠지고 밴픽·다른 이름은 그대로
 for(let i=0;i<8;i++)await page.click('#vbgrid button:not([disabled])');const seq=await page.evaluate(()=>JSON.stringify(VB.seq));
 await page.click('[data-vx="b0"]');assert.deepEqual(await names(),[''].concat(N.slice(1)));assert.equal(await page.evaluate(()=>JSON.stringify(VB.seq)),seq);
 assert.equal(await nx(),9);assert.equal(await page.evaluate(()=>document.activeElement.dataset.vs),'b0');assert.match(await page.textContent('#vbmsg'),/가람 님을 블루 팀에서 뺐어요/);
 assert.match(await room(),/시험 방 팀으로 하는 중이에요\. 그중 1명을 뺐어요\..*이 팀 다시 불러오기/);assert.doesNotMatch(await page.textContent('#vbstat'),/가람/);
 // 방 기록이 바뀌어도(자동 넣기) 새로고침해도 뺀 채로
 await page.evaluate(()=>{vbAuto();vbDraw();});assert.equal((await names())[0],'');
 await page.reload();await page.waitForSelector('.tp.on[data-tab="vb"] .vb-nm em');assert.equal((await names())[0],'');assert.equal(await page.evaluate(()=>JSON.stringify(VB.seq)),seq);
 // 라인을 바꾼 뒤에도 ✕는 그 줄에 보이는 사람을 뺌
 await page.selectOption('[data-vl="r0"]','3');const row=await page.evaluate(()=>{const r=document.querySelector('#vbtr .vb-row');return [r.querySelector('em').firstChild.textContent,r.querySelector('.vb-x').dataset.vx];});
 assert.equal(row[0],N[5]);assert.equal(row[1],'r3');await page.click('#vbtr .vb-row .vb-x');assert(!(await names()).includes(N[5]));assert.match(await room(),/2명을 뺐어요/);
 // 다시 불러오기 → 10명 다시
 await page.click('#vbroom [data-vr]');assert.deepEqual(await names(),N);assert.equal(await nx(),10);assert.doesNotMatch(await room(),/뺐어요/);
 // 모두 빼기: 이름만 비고 밴픽은 남음, 버튼은 꺼짐
 const seq2=await page.evaluate(()=>JSON.stringify(VB.seq));await page.click('[data-va="clr"]');assert.deepEqual(await names(),Array(10).fill(''));assert.equal(await page.evaluate(()=>JSON.stringify(VB.seq)),seq2);
 assert.equal(await nx(),0);assert.equal(await page.locator('[data-va="clr"][disabled]').count(),1);assert.equal(await page.textContent('#vbstat'),'');assert.match(await room(),/10명을 뺐어요/);
 await page.reload();await page.waitForSelector('.tp.on[data-tab="vb"] #vbgrid button');assert.deepEqual(await names(),Array(10).fill(''));
 await page.click('#vbroom [data-vr]');assert.deepEqual(await names(),N);
 // ✕가 이름·라인 단추와 안 겹치고 칸 밖으로 안 나감(긴 이름 포함), 너비·밝기별
 await page.evaluate(()=>{VB.P.r[0]='아주아주긴닉네임테스트용이름입니다';vbDraw();});
 for(const th of ['light','dark'])for(const w of [1200,861,390,360]){await page.setViewportSize({width:w,height:900});await page.evaluate(x=>{document.documentElement.dataset.theme=x;scrollTo(0,0);},th);await page.waitForTimeout(200);
  const bad=await page.evaluate(()=>{const R=e=>e.getBoundingClientRect(),o=[];document.querySelectorAll('#vbPub .vb-row').forEach(r=>{const x=R(r.querySelector('.vb-x')),rr=R(r),hit=e=>{if(!e)return false;const a=R(e);return a.right>x.left+.5&&a.left<x.right-.5&&a.bottom>x.top+.5&&a.top<x.bottom-.5;};
    if(x.right>rr.right+.5||x.top<rr.top-.5)o.push('밖');['em','b','small'].forEach(k=>{if(hit(r.querySelector('.vb-nm '+k)))o.push(k+' 겹침 '+r.querySelector('em').textContent);});if(x.width<28)o.push('작음');});
   if(document.documentElement.scrollWidth>innerWidth)o.push('가로 넘침');return o;});
  assert.deepEqual(bad,[],th+w);if(w===1200||w===390)await page.screenshot({path:out+'/vbdel-'+th+'-'+w+'.png'});}
 console.log('모의 밴픽 참가자 빼기 OK',errs.length);};
