/* 내전 방의 "게임" 고르기: 종류마다 맞는 안내만 나오는지, 방에 저장되는지. node tests/site/run.js tests/site/rmap.js */
const assert=require('assert');
module.exports=async({page,ctx,errs,out})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),now=Date.now(),F={'cfg/roles':{owner:['o@x.com'],editors:[]},'rooms/r1':J({n:'내전 1',t:now,mode:1,slots:[]})};
 await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},F);
 const o=await ctx.newPage();o.on('pageerror',e=>errs.push('운영진 '+e.message));await o.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await o.setViewportSize({width:1200,height:900});await o.goto(U);
 await o.waitForFunction(()=>typeof RM!=='undefined'&&DB&&CAN&&rooms.length===1,null,{timeout:15000});if(!await o.evaluate(()=>!!RM))await o.evaluate(()=>document.querySelector('[data-r="r1"]').click());await o.waitForFunction(()=>RM&&RM.id==='r1');
 const set=async v=>{await o.evaluate(v=>{const s=document.getElementById('rmap');s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}));},v);await o.waitForTimeout(250);
  return o.evaluate(()=>({out:document.getElementById('out').textContent,ev:document.getElementById('evbox').hidden?'':document.getElementById('evbox').textContent,map:JSON.parse(__FS['rooms/r1'].j).map}));};
 for(const from of ['','aram','evr'])for(const [v,re] of [['evv',/라이벌 대전/],['evr',/랜덤 챔/],['evf',/진영/]]){if(from===v)continue;await set(from);const r=await set(v);assert.equal(r.map,v);assert.match(r.ev,re);assert.doesNotMatch(r.out,/칼바람 방으로|협곡 방으로/,(from||'협곡')+' → '+v);}
 await o.locator('#evbox').scrollIntoViewIfNeeded();await set('evv');await o.screenshot({path:out+'/rmap-evv.png'});
 let r=await set('aram');assert.match(r.out,/칼바람 방으로 바꿨어요/);assert.equal(r.ev,'');assert.equal(r.map,'aram');r=await set('');assert.match(r.out,/협곡 방으로 바꿨어요/);assert.equal(r.ev,'');
 console.log('방 종류 안내 OK');};
