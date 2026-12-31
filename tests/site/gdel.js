/* 지운 경기가 되살아나지 않는지: 공개 화면 결과 → 자동 기록 → 운영진 삭제(전적·세트 되돌리기·방금 기록 되돌리기·칼바람) → 새로고침해도 그대로.
   같은 리플을 다시 올리면 자동으로 기록하지 않고 확인 목록에 "운영진이 지운 경기"로 나오는지. node tests/site/run.js tests/site/gdel.js */
const assert=require('assert');
const N=['새벽기사','모닥불','유리검','은방패','달빛수호','붉은망토','철갑토끼','바람개비','느린화살','별사탕'],C=['잭스','바이','사일러스','진','세라핀','제이스','세주아니','오리아나','이즈리얼','레오나'];
module.exports=async({page,ctx,errs,out})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),now=Date.now(),H=36e5,F={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 N.forEach((n,i)=>{F['pool/p'+i]=J({n,t:'골드1',r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반',a:'',g:n+'#KR1'});});
 const room=(id,mode,o={})=>{F['rooms/'+id]=J({n:'시험 '+id,t:now-3*H,mode,pick:{L:[0,1,2,3,4].map(i=>[N[i],0,0,20,N[i+5],0,0,20]),s:[100,100],ch:[],nm:[]},...o});};
 room('one',1);room('ser',3);room('ar',1,{map:'aram'});
 await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},F);
 /* 공개 화면이 보내는 것과 같은 코드를 그 화면의 함수로 만들어 접수함에 넣음. file 이 없으면 직접 입력 */
 let k=0;/* 운영진 화면을 닫은 뒤에만 부름(가짜 DB 는 화면마다 따로 들고 있어서, 새로 열어야 최신 값) */const send=async(room,file,o={})=>{await page.goto(U);await page.evaluate(([room,file,o,N,C,k])=>{const R={room,file,len:18e5,end:o.end||0,win:'b',ps:N.map((n,i)=>({gn:n,tag:'KR1',ch:file?C[i]:'',team:i<5?'b':'r',win:i<5,pos:i%5,...(file?{k:3+i%4+(o.s||0),d:2,a:5}:{})})),bans:{b:[o.ban||'','','','',''],r:['','','','','']},...(o.past?{past:1,pm:1}:{})};
   __FS['inbox/n'+String(k).padStart(3,'0')]={c:resText(resItem(R)),t:Date.now()+k};localStorage.setItem('fakefs',JSON.stringify(__FS));},[room,file,o,N,C,k++]);};
 const staff=async()=>{await page.goto(U);const p=await ctx.newPage();p.on('pageerror',e=>errs.push('운영진 '+e.message));p.on('dialog',d=>d.accept());await p.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await p.goto(U);await p.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&pool.length===10&&Object.values(rReady).every(Boolean),null,{timeout:15000});await p.waitForFunction(()=>GFN===Object.keys(__FS).filter(k=>k.startsWith('inbox/')).length,null,{timeout:15000});return p;};
 const G=p=>p.evaluate(()=>Object.keys(__FS).filter(k=>k.startsWith('games/')).map(k=>Object.assign(JSON.parse(__FS[k].j),{id:k.slice(6)}))),pend=p=>p.evaluate(()=>rPend.map(x=>[x.file,x.err]));
 const has=(p,n)=>p.waitForFunction(n=>Object.keys(__FS).filter(k=>k.startsWith('games/')).length===n,n,{timeout:15000});
 /* 새로고침(운영진 화면을 다시 엶) 뒤에도 기록 수가 그대로인지 */
 const still=async(p,n,m)=>{await p.close();p=await staff();await p.waitForTimeout(700);assert.equal((await G(p)).length,n,m+': 지운 경기가 되살아남');assert.deepEqual(await pend(p),[],m+': 확인할 것도 없음');return p;};
 const arm=(p,sel)=>p.evaluate(s=>{const b=document.querySelector(s);b.click();b.click();},sel);

 /* 1) 전적의 삭제 단추 */
 await send('one','KR-100000.rofl',{s:9});let o=await staff();await has(o,1);let g=(await G(o))[0];await arm(o,'#glist [data-gd="'+g.id+'"]');await has(o,0);o=await still(o,0,'전적 삭제');
 /* 같은 리플을 밴만 다르게 두 사람이 올렸으면(등록 번호가 다름) 둘 다 막힘 */
 await o.close();await send('one','KR-100001.rofl');o=await staff();await has(o,1);await o.close();await send('one','KR-100001.rofl',{ban:'가렌'});o=await staff();await o.waitForFunction(()=>rPend.length===1);assert.match((await pend(o))[0][1],/이미 기록된 경기/);
 g=(await G(o))[0];await arm(o,'#glist [data-gd="'+g.id+'"]');await has(o,0);o=await still(o,0,'같은 리플 두 등록');
 /* 2) 다시 올리면: 자동으로 기록하지 않고 확인 목록에. 또 보내도 한 건 */
 await o.close();await send('one','KR-100001.rofl');await send('one','KR-100001.rofl');o=await staff();await o.waitForFunction(()=>rPend.length===1,null,{timeout:15000});await o.waitForTimeout(500);assert.equal((await G(o)).length,0,'자동 기록 안 함');assert.match((await pend(o))[0][1],/운영진이 지운 경기/);assert.equal((await pend(o)).length,1);
 await o.evaluate(()=>{setTab('today',true);setTV('room');});await o.locator('#rpend').screenshot({path:out+'/gdel-pend.png'});
 /* 밴을 다르게 적어(등록 번호가 다름) 다시 올려도 자동 기록 안 함 */
 await o.close();await send('one','KR-100000.rofl',{s:9,ban:'가렌'});o=await staff();await o.waitForFunction(()=>rPend.length===2,null,{timeout:15000});assert.equal((await G(o)).length,0);assert((await pend(o)).every(x=>/운영진이 지운 경기/.test(x[1])));await o.evaluate(()=>{const r=rPend.find(x=>/100000/.test(x.file));document.querySelector('#rpend [data-rs="'+r.rid+'"]').click();});await o.waitForFunction(()=>rPend.length===1);
 /* 버리면 사라지고, 또 올리면 다시 보임. 확인하고 기록하면 1개만 */
 await o.evaluate(()=>document.querySelector('#rpend [data-rs]').click());await o.waitForFunction(()=>!rPend.length);o=await still(o,0,'버리기');
 await o.close();await send('one','KR-100001.rofl');o=await staff();await o.waitForFunction(()=>rPend.length===1,null,{timeout:15000});
 await o.evaluate(()=>document.querySelector('#rpend [data-rp]').click());await o.waitForTimeout(300);assert.equal((await G(o)).length,0,'확인 칸을 열어도 자동 기록 안 함');await o.evaluate(()=>document.getElementById('rfgo').click());await has(o,1);o=await still(o,1,'확인하고 기록');
 /* 다시 기록한 경기를 또 지워도 그대로 */
 g=(await G(o))[0];assert.equal(g.rf,'KR-100001');await arm(o,'#glist [data-gd="'+g.id+'"]');await has(o,0);o=await still(o,0,'두 번째 삭제');
 /* 3) 이전 내전(방 없음) */
 await o.close();await send(null,'KR-100002.rofl',{past:1,end:now-48*H,s:1});o=await staff();await has(o,1);g=(await G(o))[0];await o.evaluate(()=>setTab('hist',true)).catch(()=>{});await arm(o,'#glist [data-gd="'+g.id+'"]');await has(o,0);o=await still(o,0,'이전 내전');
 await o.close();await send(null,'KR-100002.rofl',{past:1,end:now-48*H,s:1});o=await staff();await o.waitForFunction(()=>rPend.length===1,null,{timeout:15000});assert.match((await pend(o))[0][1],/운영진이 지운 경기/);await o.evaluate(()=>document.querySelector('#rpend [data-rs]').click());o=await still(o,0,'이전 내전 버리기');
 /* 4) 세트 되돌리기(undo3), 5) 방금 기록 되돌리기(data-undo) */
 await o.close();await send('ser','KR-100003.rofl',{s:2});o=await staff();await has(o,1);await o.evaluate(()=>openRoom('ser'));await o.waitForFunction(()=>curSet()&&curSet().hist.length===1&&curSet().hist[0].id);await o.evaluate(()=>undo3());await has(o,0);assert.equal(await o.evaluate(()=>curSet().b),0);o=await still(o,0,'세트 되돌리기');
 await o.close();await send('ser','KR-100004.rofl',{s:3});o=await staff();await has(o,1);await o.waitForFunction(()=>lastId);await o.evaluate(()=>{const x=document.getElementById('out');x.innerHTML='<button data-undo="1">방금 기록 되돌리기</button>';x.firstChild.click();});await has(o,0);o=await still(o,0,'방금 기록 되돌리기');
 /* 6) 칼바람 방: 다른 목록에 있는 경기도 */
 await o.close();await send('ar','KR-100005.rofl',{s:4});o=await staff();await has(o,1);g=(await G(o))[0];assert.equal(g.map,'aram');await o.evaluate(()=>document.querySelector('[data-ardel]').click());await has(o,0);o=await still(o,0,'칼바람');
 /* 7) 직접 입력(단판): 지운 뒤 같은 내용을 또 보내면 확인 목록 */
 await o.close();await send('one','');o=await staff();await has(o,1);g=(await G(o))[0];await arm(o,'#glist [data-gd="'+g.id+'"]');await has(o,0);o=await still(o,0,'직접 입력');
 await o.close();await send('one','');o=await staff();await o.waitForFunction(()=>rPend.length===1,null,{timeout:15000});assert.match((await pend(o))[0][1],/운영진이 지운 경기/);assert.equal((await G(o)).length,0);
 /* 8) 새 경기는 전처럼 자동 기록, 건너뜀 목록의 옛 값은 남음 */
 await o.close();await send('one','KR-100009.rofl',{s:5});o=await staff();await has(o,1);assert.equal((await G(o))[0].rf,'KR-100009');assert((await o.evaluate(()=>JSON.parse(__FS['rskip/list'].j).ids)).includes('d:KR-100001'));await o.close();
 console.log('지운 경기 OK');};
