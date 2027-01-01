/* 운영진: 리플이 없는 경기(협곡·이벤트) 카드의 “리플 등록”(10명·승패가 맞을 때만 채움, 닉네임 바뀐 사람은 라인으로) + “날짜 고치기”.
   node tests/site/run.js tests/site/grf1.js */
const assert=require('assert'),fs=require('fs'),os=require('os'),path=require('path');
const N=['새벽기사','모닥불','유리검','은방패','달빛수호','붉은망토','철갑토끼','바람개비','느린화살','별사탕'],C=[['Jax','잭스'],['Vi','바이'],['Sylas','사일러스'],['Jhin','진'],['Seraphine','세라핀'],['Jayce','제이스'],['Sejuani','세주아니'],['Orianna','오리아나'],['Ezreal','이즈리얼'],['Leona','레오나']],POS=['TOP','JUNGLE','MIDDLE','BOTTOM','UTILITY'];
const DIR=fs.mkdtempSync(path.join(os.tmpdir(),'kgs-grf1-'));
const file=(name,o={})=>{const nm=o.names||N,w=o.win!==false,L=nm.map((n,i)=>({RIOT_ID_GAME_NAME:n,RIOT_ID_TAG_LINE:'KR1',SKIN:C[i][0],TEAM:i<5?'100':'200',WIN:(i<5)===w?'Win':'Fail',TEAM_POSITION:POS[i%5],CHAMPIONS_KILLED:String(3+i%4),NUM_DEATHS:String(2+i%5),ASSISTS:String(5+i),LEVEL:'16',GOLD_EARNED:String(9000+i*313),MINIONS_KILLED:'150',VISION_SCORE:'20',TOTAL_DAMAGE_DEALT_TO_CHAMPIONS:String(15000+i*777),ITEM0:'3078',PERK0:'8010'}));
 const b=Buffer.from(JSON.stringify({gameLength:1860000,statsJson:JSON.stringify(L)})),e=Buffer.alloc(4);e.writeUInt32LE(b.length);const p=path.join(DIR,name);fs.writeFileSync(p,Buffer.concat([Buffer.from('RIOT....'),b,e]));return p;};
module.exports=async({page,errs,out})=>{const T=Date.UTC(2027,0,1,15,11),J=o=>({j:JSON.stringify(o),u:1}),F={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 N.forEach((n,i)=>{F['pool/p'+i]=J({n,t:'에메랄드2',r:POS[i%5],c:'일반',a:'',g:n+'#KR1'});});
 const W=N.slice(0,5),L=N.slice(5),ln={w:W,l:L};
 /* 이벤트(라이벌 대전, 직접 입력·리플 없음) 3판 + 협곡 직접 입력 1판 */
 F['games/e1']=J({w:W,l:L,t:T,map:'evt',ev:'riv',riv:{L:1,a:'모닥불',b:'철갑토끼'},ln,k:0.1,m:1});F['games/e2']=J({w:L,l:W,t:T+60e3,map:'evt',ev:'riv',riv:{L:1,a:'모닥불',b:'철갑토끼'},ln:{w:L,l:W},k:0.1,m:1});
 F['games/g1']=J({w:W,l:L,t:T-864e5,ln,k:0.1,m:1});
 await page.addInitScript(f=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};if(!localStorage.getItem('fakefs'))localStorage.setItem('fakefs',f);},JSON.stringify(F));
 await page.setViewportSize({width:1280,height:900});await page.goto('http://kgs.test/');await page.waitForFunction(()=>!SNAPMODE&&OWNER&&games.length===1&&EVG.length===2,null,{timeout:15000});
 const doc=id=>page.evaluate(id=>JSON.parse(JSON.parse(localStorage.getItem('fakefs'))['games/'+id].j),id);
 /* 1) 이벤트 카드: 리플 등록 버튼, 반대 팀이 이긴 리플은 거절 */
 await page.evaluate(()=>{try{evStatDraw();}catch(_){}document.getElementById('evsec').hidden=false;let p=document.getElementById('evsec');while(p){if(p.hidden)p.hidden=false;p=p.parentElement;}});
 await page.locator('input[data-grf1="e1"]').waitFor({state:'attached'});assert.equal(await page.locator('input[data-grf1]').count(),3,'리플 없는 경기 3개 모두(협곡 1 + 이벤트 2)');
 await page.setInputFiles('input[data-grf1="e1"]',file('KR-100001.rofl',{win:false}));await page.waitForFunction(()=>/반대 팀이 이겼/.test(document.querySelector('[data-grf1m="e1"]').textContent));assert.ok(!(await doc('e1')).st);
 /* 닉네임이 바뀐 사람(모닥불 → 모닥불2) 은 같은 편 정글로 맞춤 */
 const nm=N.slice();nm[1]='모닥불2';await page.setInputFiles('input[data-grf1="e1"]',file('KR-100002.rofl',{names:nm}));await page.waitForFunction(()=>/리플을 붙였어요/.test(document.querySelector('[data-grf1m="e1"]').textContent),null,{timeout:10000});
 {const d=await doc('e1');assert.equal(Object.keys(d.st).length,10);assert.ok(d.st['모닥불']);assert.equal(d.pc['새벽기사'],'잭스');assert.equal(d.kda['모닥불'],'4/3/6');assert.equal(d.rf,'KR-100002');assert.equal(d.map,'evt');assert.equal(d.ev,'riv');assert.deepEqual(d.ln,ln,'라인은 원래 것 그대로');}
 /* 같은 리플을 다른 경기에 또 올리면 거절 */
 await page.setInputFiles('input[data-grf1="e2"]',file('KR-100002.rofl',{win:false}));await page.waitForFunction(()=>/이미 다른 경기에/.test(document.querySelector('[data-grf1m="e2"]').textContent));
 await page.setInputFiles('input[data-grf1="e2"]',file('KR-100003.rofl',{win:false}));await page.waitForFunction(()=>/리플을 붙였어요/.test(document.querySelector('[data-grf1m="e2"]').textContent),null,{timeout:10000});assert.equal(Object.keys((await doc('e2')).st).length,10);
 /* 2) 날짜 고치기(이벤트 카드) */
 await page.evaluate(()=>{evStatDraw();document.querySelector('#evlist [data-gdt="e1"]').click();});assert.equal(await page.evaluate(()=>document.querySelector('#evlist .gdtf input').value),'2027-01-02T00:11');
 await page.evaluate(()=>{document.querySelector('#evlist .gdtf input').value='2027-01-02T00:30';document.querySelector('#evlist .gdtf [data-gdtgo]').click();});await page.waitForFunction(()=>EVG.find(g=>g.id==='e1').t===Date.UTC(2027,0,1,15,30),null,{timeout:10000});assert.equal((await doc('e1')).t,Date.UTC(2027,0,1,15,30));
 /* 3) 협곡 카드: 리플 등록·날짜 고치기 */
 await page.evaluate(()=>{for(const k of TABS){setTab(k,true);if(document.getElementById('gcards').closest('[data-tab],main,section')?.offsetParent)break;}document.querySelector('[data-rvb="games"]').click();});
 await page.locator('#gcards [data-gdt="g1"]').waitFor();await page.locator('#gcards [data-gdt="g1"]').click();await page.locator('#gcards .gdtf input').fill('2027-01-01T21:05');await page.locator('#gcards [data-gdtgo]').click();await page.waitForFunction(()=>games[0].t===Date.UTC(2027,0,1,12,5),null,{timeout:10000});
 /* 날짜 저장 뒤 카드가 다시 그려질 때까지 */await page.waitForFunction(()=>!document.querySelector('#gcards .gdtf'));await page.waitForTimeout(800);
 await page.setInputFiles('#gcards input[data-grf1="g1"]',file('KR-100004.rofl'));await page.waitForFunction(()=>games[0].st&&Object.keys(games[0].st).length===10,null,{timeout:10000});assert.equal(await page.locator('#gcards input[data-grf1="g1"]').count(),0,'리플이 붙으면 버튼이 사라짐');
 await page.screenshot({path:out+'/grf1.png'});
 console.log('리플 등록·날짜 고치기 OK');};
