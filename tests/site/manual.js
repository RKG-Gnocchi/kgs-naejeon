/* 결과 직접 입력(공개 화면): 3판·5판에서 내용이 같은 다음 판도 기록되는지, 같은 칸에서 두 번 누르거나 다른 사람이 같은 판을 또 올리면 늘지 않는지, 단판은 전처럼 한 번만.
   node tests/site/run.js tests/site/manual.js */
const assert=require('assert');
const N=['새벽기사','모닥불','유리검','은방패','달빛수호','붉은망토','철갑토끼','바람개비','느린화살','별사탕'];
module.exports=async({page,ctx,errs,tab})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),now=Date.now(),F={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 N.forEach((n,i)=>{F['pool/p'+i]=J({n,t:'골드1',r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반',a:'',g:n+'#KR1'});});
 [['s3',3],['s5',5],['tw',3],['one',1]].forEach(([id,mode],k)=>{F['rooms/'+id]=J({n:'시험 '+id,t:now-36e5+k,mode,pick:{L:[0,1,2,3,4].map(i=>[N[i],0,0,20,N[i+5],0,0,20]),s:[100,100],ch:[],nm:[]}});});
 await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},F);
 const staff=async()=>{await page.goto(U);const p=await ctx.newPage();p.on('pageerror',e=>errs.push('운영진 '+e.message));await p.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await p.goto(U);await p.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&pool.length===10&&Object.values(rReady).every(Boolean),null,{timeout:15000});await p.waitForFunction(()=>GFN===Object.keys(__FS).filter(k=>k.startsWith('inbox/')).length,null,{timeout:15000});await p.waitForTimeout(1200);return p;};
 const G=(p,room)=>p.evaluate(r=>Object.keys(__FS).filter(k=>k.startsWith('games/')).map(k=>JSON.parse(__FS[k].j)).filter(g=>g.room===r).sort((a,b)=>a.t-b.t),room),S=(p,room)=>p.evaluate(r=>{const s=JSON.parse(__FS['rooms/'+r].j).set;return s?[s.b,s.r]:null;},room),pend=p=>p.evaluate(()=>rPend.map(x=>x.err));
 let o=await staff();await o.waitForFunction(()=>window.__FS['pub/snap'],null,{timeout:20000});const j=await o.evaluate(()=>__FS['pub/snap'].j);await o.close();
 await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:j}}})}));
 const nIn=()=>page.evaluate(()=>Object.keys(__FS).filter(k=>k.startsWith('inbox/')).length);
 /* 공개 화면에서 실제로 누름. twice: 같은 칸의 등록하기를 빠르게 두 번 */
 const man=async(room,win,twice)=>{const box='.hx-room:has([data-man="'+room+'"])',pane=page.locator(box+' .hx-rpp'),n=await nIn();await page.click('[data-man="'+room+'"]');await pane.locator('[data-mw="'+win+'"]').click();await pane.locator('a[data-rpsub]').waitFor();
  await page.evaluate(([s,t])=>{const a=document.querySelector(s+' a[data-rpsub]');a.click();if(t)a.click();},[box,!!twice]);await pane.locator('.hx-rpm.ok').waitFor();await page.waitForFunction(n=>Object.keys(__FS).filter(k=>k.startsWith('inbox/')).length===n,n+(twice?2:1));};
 const open=async()=>{await page.goto('about:blank');await page.goto(U);await page.waitForSelector('[data-man="s3"]',{state:'attached'});await tab('room');await page.waitForFunction(()=>SUX.ready);};
 /* 1) 운영진 화면이 닫힌 사이에 "블루 승"을 두 번: 2판 모두 기록되고 세트가 끝남. 5판은 새로고침하고 세 번 */
 await open();await man('s3','b');await man('s3','b');for(let i=0;i<3;i++){await open();await man('s5','r');}
 /* 2) 같은 칸에서 두 번 누르면 1판 */
 await open();await man('tw','b',true);
 /* 3) 단판은 같은 결과를 또 올려도 1판 */
 await man('one','b');await man('one','b');
 o=await staff();assert.equal((await G(o,'s3')).length,2,'3판 2선승 두 번째 판');assert.deepEqual(await S(o,'s3'),[2,0]);assert((await G(o,'s3')).every(g=>g.m===3&&g.w[0]===N[0]));assert.equal((await G(o,'s5')).length,3,'5판 3선승 세 판');assert.deepEqual(await S(o,'s5'),[0,3]);
 assert.equal((await G(o,'tw')).length,1,'같은 칸에서 두 번');assert.equal((await G(o,'one')).length,1,'단판');assert.deepEqual(await pend(o),[]);await o.close();
 /* 4) 다른 사람(다른 기기)이 10분 안에 같은 결과를 올리면 자동으로 기록하지 않고 확인 목록에. 결과가 다르면 그대로 기록 */
 await page.evaluate(()=>localStorage.removeItem('lol-suk'));await open();await man('tw','b');o=await staff();assert.equal((await G(o,'tw')).length,1,'다른 사람이 같은 판을 또 올림');assert.equal((await pend(o)).length,1);assert.match((await pend(o))[0],/다른 사람이 같은 결과/);
 /* 다른 판이면 확인하고 기록 */
 await o.evaluate(()=>document.querySelector('#rpend [data-rp]').click());await o.waitForTimeout(300);await o.evaluate(()=>document.getElementById('rfgo').click());await o.waitForTimeout(500);assert.equal((await G(o,'tw')).length,2);assert.deepEqual(await S(o,'tw'),[2,0]);assert.deepEqual(await pend(o),[]);await o.close();
 console.log('직접 입력 OK');};
