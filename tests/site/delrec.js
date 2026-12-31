/* 내전 기록에서 명단에 없는 사람을 "삭제": 그 사람의 승패만 지워지고 경기 문서(챔피언·KDA·방·리플 번호·세부 기록)는 그대로인지, 나머지 9명의 기록이 공개 저장본에 남는지,
   리플이 다시 기록되지 않는지, 새로고침해도 그대로인지, 그 뒤에 새로 뛴 경기는 세는지. node tests/site/run.js tests/site/delrec.js */
const assert=require('assert');
const N=['떠난기사','모닥불','유리검','은방패','달빛수호','붉은망토','철갑토끼','바람개비','느린화살','별사탕'],C=['잭스','바이','사일러스','진','세라핀','제이스','세주아니','오리아나','이즈리얼','레오나'];
module.exports=async({page,ctx,errs})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),now=Date.now(),D=864e5,F={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 /* 떠난기사는 명단에 없음. 옛사람은 예전 전적(base)만 있음 */
 N.slice(1).forEach((n,i)=>{F['pool/p'+i]=J({n,t:'골드1',r:['정글','미드','원딜','서폿','탑'][i%5],c:'일반',a:'',g:n+'#KR1'});});
 const game=(i,win)=>({w:win?N.slice(0,5):N.slice(5),l:win?N.slice(5):N.slice(0,5),t:now-(9-i)*D,k:.1,m:3,room:'past-r'+(i>>1),rid:'kgame'+i,rf:'KR-10000'+i,ln:{w:win?N.slice(0,5):N.slice(5),l:win?N.slice(5):N.slice(0,5)},pc:Object.fromEntries(N.map((n,k)=>[n,C[k]])),kda:Object.fromEntries(N.map((n,k)=>[n,[k,1,i].join('/')])),bans:{b:['가렌','','','',''],r:['','','','','']},st:Object.fromEntries(N.map((n,k)=>[n,{GOLD_EARNED:9000+k,LEVEL:16}])),meta:{gameLength:18e5}});
 [1,1,0,1].forEach((w,i)=>{F['games/g'+i]=J(game(i,!!w));F['rsub/c-kgame'+i]=J({items:[{rid:'kgame'+i,t:now-(9-i)*D,past:1,pm:3,end:now-(9-i)*D,room:null,file:'KR-10000'+i+'.rofl',ps:N.map((n,k)=>({gn:n,tag:'KR1',ch:C[k],team:k<5?'b':'r',win:(k<5)===!!w,pos:k%5,k,d:1,a:i})),bans:{b:[],r:[]}}]});});
 F['meta/base']=J({m:{'떠난기사':{w:2,l:0},'옛사람':{w:1,l:3},'모닥불':{w:1,l:0}}});
 await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},F);
 const staff=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push('운영진 '+e.message));await p.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await p.goto(U);await p.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&pool.length===9&&games.length>=4&&!!base['모닥불']&&Object.values(rReady).every(Boolean),null,{timeout:15000});await p.waitForTimeout(800);return p;};
 const G=p=>p.evaluate(()=>Object.fromEntries(Object.keys(__FS).filter(k=>k.startsWith('games/')).sort().map(k=>[k,JSON.parse(__FS[k].j)]))),names=p=>p.evaluate(()=>[...document.querySelectorAll('#hist tbody tr')].map(r=>r.children[1].textContent)),rec=(p,n)=>p.evaluate(n=>roster[n]?[roster[n].w,roster[n].l]:null,n);
 const del=async(p,n)=>{await p.evaluate(()=>setTab('hist',true)).catch(()=>{});await p.evaluate(n=>{const q=()=>[...document.querySelectorAll('#hist [data-delrec]')].find(b=>b.dataset.delrec===n);q().focus();q().click();q().click();},n);await p.waitForTimeout(500);};
 let o=await staff();const g0=await G(o),mates=await o.evaluate(()=>[roster['모닥불'],roster['별사탕'],relData().games.length,ENS&&JSON.stringify(fmMap()['모닥불'])]);assert.deepEqual(await rec(o,'떠난기사'),[5,1]);assert((await names(o)).includes('떠난기사'));assert.equal(await o.locator('#hist [data-delrec]').count(),2,'명단에 없는 사람만 삭제 단추');
 /* 1) 삭제: 경기 문서는 한 글자도 그대로, 그 사람만 목록에서 빠짐 */
 await del(o,'떠난기사');assert.deepEqual(await G(o),g0,'경기 정보가 지워짐');assert(!(await names(o)).includes('떠난기사'),'목록에서 빠짐');
 assert.deepEqual(await o.evaluate(()=>[roster['모닥불'],roster['별사탕'],relData().games.length,ENS&&JSON.stringify(fmMap()['모닥불'])]),mates,'나머지 사람의 기록은 그대로');
 /* 경기가 없는 사람은 예전 전적만 지움 */
 await del(o,'옛사람');assert(!(await names(o)).includes('옛사람'));assert.deepEqual(await G(o),g0);assert.deepEqual(await o.evaluate(()=>Object.keys(JSON.parse(__FS['meta/base'].j).m).sort()),['떠난기사','모닥불']);
 /* 2) 공개 기록실: 경기 4개 모두 남고, 점수 레이스에는 지운 사람이 없음 */
 const pub=()=>o.evaluate(async()=>{const x=__FS['pub/snap'];return x?relUnpack(JSON.parse(x.j).rel):null;});let D1=null;for(let i=0;i<60;i++){D1=await pub();if(D1&&D1.rx)break;await o.waitForTimeout(300);}
 assert.equal(D1.games.length,4);assert.deepEqual(D1.rx,['떠난기사']);assert.deepEqual(D1.rb,{'모닥불':.1});assert.equal(D1.games[0].pc['모닥불'],'바이');
 const race=await o.evaluate(async D=>{const f=document.createElement('iframe');f.style.cssText='width:1000px;height:800px';document.body.appendChild(f);f.srcdoc=relDoc(D);await new Promise(r=>{f.onload=r;});await new Promise(r=>setTimeout(r,500));const L=[...f.contentDocument.querySelectorAll('#rcrace .rcnm b')].map(b=>b.textContent);f.remove();return L;},D1);assert.equal(race.length,9);assert(!race.includes('떠난기사'));
 await o.close();
 /* 3) 새로고침: 그대로이고, 리플이 다시 기록되거나 확인 목록에 나오지 않음 */
 o=await staff();await o.waitForTimeout(1500);assert.deepEqual(await G(o),g0,'새로고침 뒤 경기');assert.equal(await o.evaluate(()=>rPend.length),0,'확인할 것 없음');assert(!(await names(o)).includes('떠난기사'));
 /* 명단에 돌아오면 0승 0패부터(공개 화면의 점수 계산도 0 에서 끝남) */
 await o.evaluate(()=>DB.doc('pool/back').set({n:'떠난기사',t:'골드1',r:'탑',c:'일반',a:'',g:''}));await o.waitForFunction(()=>pool.length===10);await o.waitForTimeout(300);assert((await names(o)).includes('떠난기사'));assert.deepEqual(await rec(o,'떠난기사'),[0,0]);assert.deepEqual(await o.evaluate(()=>{const D=relData();return [D.rx,D.rb['떠난기사']];}),[undefined,-.2]);await o.evaluate(()=>DB.doc('pool/back').delete());await o.waitForFunction(()=>pool.length===9);
 /* 4) 지운 뒤 새로 뛴 경기는 셈. 옛 경기를 하나 지워도 이상한 줄이 생기지 않음 */
 await o.evaluate(()=>DB.doc('games/g0').delete());await o.waitForTimeout(500);assert(!(await names(o)).includes('떠난기사'),'−1승으로 나타나지 않음');
 await o.evaluate(g=>Promise.all([0,1].map(i=>DB.collection('games').add(Object.assign({},g,{t:Date.now()+i,rid:'new'+i,rf:'KR-20000'+i,room:null,m:1})))),game(0,true));await o.waitForTimeout(500);assert((await names(o)).includes('떠난기사'),'새 경기는 셈');
 assert.deepEqual(await o.evaluate(()=>relData().rx),undefined);
 /* 승·패 숫자를 직접 고치는 기능은 전처럼 */
 await o.evaluate(()=>setRec('떠난기사',7,3));assert.deepEqual(await rec(o,'떠난기사'),[7,3]);await o.close();
 console.log('기록 삭제 OK');};
