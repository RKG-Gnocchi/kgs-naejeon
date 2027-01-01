/* 공개 화면에서 올린 리플: 공개 화면 등록 → 접수함(inbox) → 운영진 화면 자동 기록까지. 세부 통계(st)·경기 정보(meta)가 빠지지 않는지,
   이름을 못 찾아 "확인하고 기록"으로 갈 때와 이상한 압축 값·통계 없는 옛 등록도 확인. node tests/site/run.js tests/site/rofl.js */
const assert=require('assert');
const N=['새벽기사','모닥불','유리검','은방패','달빛수호','붉은망토','철갑토끼','바람개비','느린화살','별사탕'],C=[['Jax','잭스'],['Vi','바이'],['Sylas','사일러스'],['Jhin','진'],['Seraphine','세라핀'],['Jayce','제이스'],['Sejuani','세주아니'],['Orianna','오리아나'],['Ezreal','이즈리얼'],['Leona','레오나']],POS=['TOP','JUNGLE','MIDDLE','BOTTOM','UTILITY'];
/* 진짜 리플만큼 큰 통계(선수마다 280개쯤, 값은 모두 글자) */
let sd=7;const rnd=n=>{sd=(sd*1103515245+12345)%2147483648;return sd%n;};
const stat=(i,gn)=>{const s={NAME:gn,RIOT_ID_GAME_NAME:gn,RIOT_ID_TAG_LINE:'KR1',PUUID:'비밀-'+i,SKIN:C[i][0],TEAM:i<5?'100':'200',WIN:i<5?'Win':'Fail',TEAM_POSITION:POS[i%5],INDIVIDUAL_POSITION:POS[i%5],CHAMPIONS_KILLED:String(3+i%4),NUM_DEATHS:String(2+i%5),ASSISTS:String(5+i),LEVEL:'16',GOLD_EARNED:String(9000+i*313),MINIONS_KILLED:String(150+i),NEUTRAL_MINIONS_KILLED:'12',VISION_SCORE:String(20+i*3),TOTAL_DAMAGE_DEALT_TO_CHAMPIONS:String(15000+i*777),TOTAL_DAMAGE_TAKEN:String(21000+i*501),TIME_CCING_OTHERS:String(10+i),TURRETS_KILLED:'1',DRAGON_KILLS:'0',BARON_KILLS:'0'};
 [3078,6610,3047,3053,6333,0,3340].forEach((x,j)=>{s['ITEM'+j]=String(x);});[8010,9111,9105,8299,8473,8242].forEach((x,j)=>{s['PERK'+j]=String(x);for(let k=1;k<4;k++)s['PERK'+j+'_VAR'+k]=String(rnd(4000));});
 for(let k=0;k<110;k++)s['SOME_REPLAY_STAT_NUMBER_'+k]=String(k%3?rnd(60000):0);s['2026_S1A1_SR_FaerieWards']='3';for(let k=0;k<110;k++)s['Missions_SomeMissionCounter'+k]=String(k%4?0:rnd(300));return s;};
const file=(name,names)=>{sd=7;const b=Buffer.from(JSON.stringify({gameLength:1860000,gameVersion:'16.25.1',lastGameChunkId:62,statsJson:JSON.stringify(names.map((n,i)=>stat(i,n)))})),t=Buffer.alloc(4);t.writeUInt32LE(b.length);return {name,mimeType:'application/octet-stream',buffer:Buffer.concat([Buffer.from('RIOT....'),b,t])};};
module.exports=async({page,ctx,errs,tab})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),now=Date.now(),F={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 N.forEach((n,i)=>{F['pool/p'+i]=J({n,t:'골드1',r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반',a:'',g:n+'#KR1'});});
 ['r1','r2','r3'].forEach((id,k)=>{F['rooms/'+id]=J({n:'시험 '+id,t:now-36e5+k,mode:1,pick:{L:[0,1,2,3,4].map(i=>[N[i],0,0,20,N[i+5],0,0,20]),s:[100,100],ch:[],nm:[]}});});
 await page.goto(U);await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},F);
 const staff=async()=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push('운영진 '+e.message));await p.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await p.goto(U);await p.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&pool.length===10&&Object.values(rReady).every(Boolean),null,{timeout:15000});return p;};
 const G=p=>p.evaluate(()=>Object.keys(__FS).filter(k=>k.startsWith('games/')).map(k=>JSON.parse(__FS[k].j)));
 let o=await staff();await o.waitForFunction(()=>window.__FS['pub/snap'],null,{timeout:20000});const j=await o.evaluate(()=>__FS['pub/snap'].j);await o.close();
 await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:j}}})}));
 /* 공개 화면에서 올리기 */
 /* 이름이 다 맞는 리플은 올리자마자 방이 공개 화면에서 내려감(rr.js 에서 확인). 여기서는 같은 방에 여러 번 올리므로 그 실시간 글을 지우고 시작 */
 const up=async(room,name,names)=>{await page.goto(U);await page.evaluate(()=>{const D=JSON.parse(localStorage.getItem('fakefs'));Object.keys(D).filter(k=>k.startsWith('pubsu/c-rr')).forEach(k=>delete D[k]);localStorage.setItem('fakefs',JSON.stringify(D));});await page.goto('about:blank');await page.goto(U);await page.waitForSelector('input[data-room="'+room+'"]',{state:'attached'});await tab('room');await page.setInputFiles('input[data-room="'+room+'"]',file(name,names));const pane=page.locator('.hx-room:has(input[data-room="'+room+'"]) .hx-rpp');await pane.locator('[data-rpsub]').click();await page.locator('.hx-rpm.ok').first().waitFor();await page.waitForFunction(()=>Object.keys(__FS).some(k=>k.startsWith('inbox/')));await page.waitForTimeout(200);
  return page.evaluate(()=>{const k=Object.keys(__FS).filter(k=>k.startsWith('inbox/'));return __FS[k[k.length-1]].c;});};
 const c1=await up('r1','KR-101.rofl',N);console.log('접수 글자 수',c1.length);assert(c1.length<30000,'접수함 한도(3만 자) 안');assert(!c1.includes('비밀'));
 o=await staff();await o.waitForFunction(()=>Object.keys(__FS).some(k=>k.startsWith('games/')),null,{timeout:15000});let g=await G(o);assert.equal(g.length,1);
 /* 리플은 피들스틱만 FiddleSticks 로 적음. 이름표의 이름은 모두 챔피언 목록에 있음 */assert.deepEqual(await page.evaluate(()=>[koChamp('FiddleSticks'),koChamp('Fiddlesticks'),vbCh('FiddleSticks'),psCls('정글',koChamp('FiddleSticks'))!=='기타']),['피들스틱','피들스틱','피들스틱',true]);
 assert.deepEqual(g[0].w,N.slice(0,5));assert.equal(g[0].kda['새벽기사'],'3/2/5');assert.equal(g[0].pc['새벽기사'],'잭스');
 assert(g[0].st,'공개 화면에서 올린 경기에 세부 통계가 없음');
 const full=(g,i,n)=>{sd=7;const want=Array.from({length:10},(_,k)=>stat(k,n[k]))[i],x=g.st[N[i]];assert(x,'통계 없음 '+N[i]);assert.equal(x.PUUID,undefined);delete want.PUUID;assert.deepEqual(Object.keys(x).sort(),Object.keys(want).sort());Object.keys(want).forEach(k=>assert.equal(String(x[k]),want[k],k));assert.equal(typeof x.GOLD_EARNED,'number');};
 assert.equal(Object.keys(g[0].st).length,10);N.forEach((n,i)=>full(g[0],i,N));assert.equal(g[0].meta.gameLength,1860000);
 assert.deepEqual(await o.evaluate(()=>[perfCalc().length,!!relData().games[0].b]),[10,true],'활약 점수·최종 빌드에 바로 쓰임');await o.close();
 /* 명단에 없는 이름 → "확인하고 기록"에서 골라 기록해도 통계가 붙음 */
 const N2=['처음보는이름',...N.slice(1)];await up('r2','KR-102.rofl',N2);o=await staff();await o.waitForFunction(()=>rPend.length===1,null,{timeout:15000});await o.evaluate(()=>{document.querySelector('#rpend [data-rp]').click();});
 await o.waitForSelector('#rofl [data-rw="0"]',{state:'attached'});await o.evaluate(n=>{const s=document.querySelector('#rofl [data-rw="0"]');s.value=n;s.dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('rfgo').click();},N[0]);
 await o.waitForFunction(()=>Object.keys(__FS).filter(k=>k.startsWith('games/')).length===2,null,{timeout:15000});g=(await G(o)).find(x=>x.rf!==g[0].rf);full(g,0,N2);full(g,9,N2);await o.close();
 /* 화면이 덜 열렸을 때의 버튼(결과 보내기): 보내는 값에는 통계, 카톡용 글에는 없음 */
 await page.goto(U);await page.waitForSelector('input[data-room="r3"]',{state:'attached'});await tab('room');await page.waitForFunction(()=>SUX.ready);await page.evaluate(()=>{SUX.ready=false;});await page.setInputFiles('input[data-room="r3"]',file('KR-103.rofl',N));
 const pn=page.locator('.hx-room:has(input[data-room="r3"]) .hx-rpp');await pn.locator('button[data-rpsub]').click();await pn.locator('a[data-gfdone]').waitFor();const [hr,ta]=await pn.evaluate(e=>[new URL(e.querySelector('a[data-gfdone]').href).searchParams.get('d'),e.querySelector('textarea').value]);
 assert(hr.startsWith(ta+'.')&&hr.length>5000&&hr.length<30000);assert(!ta.includes('.'));
 /* 받는 쪽: 통계가 없는 옛 등록, 깨진 값, 너무 큰 값, 이상한 항목 */
 const r=await page.evaluate(async([hr,ta])=>{const gz=async o=>{const b=new Uint8Array(await new Response(new Blob([typeof o==='string'?o:JSON.stringify(o)]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';b.forEach(x=>{s+=String.fromCharCode(x);});return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');};
  const ten=x=>Array.from({length:10},()=>x),odd=await stUnz(await gz({k:['GOLD_EARNED','<img src=x>','__proto__','PUUID','NAME','X'],v:ten([5,1,1,'p','가'.repeat(200),{a:1}]),m:{gameLength:1,'<b>':2}}));
  return {old:rcParse(ta).map(x=>[x.ps.length,x.z]),now:rcParse(hr).map(x=>[x.ps.length,!!x.z]),two:rcParse(hr+'\n'+ta+'. 끝').length,long:rcParse(ta+'.'+'a'.repeat(27000)).map(x=>x.z),bad:await stUnz('abcd'),big:await stUnz(await gz('"'+'a'.repeat(5e6)+'"')),nine:await stUnz(await gz({k:['A'],v:ten([1]).slice(1),m:{}})),odd:[odd.S[0],odd.m,Object.getPrototypeOf(odd.S[0])===Object.prototype]};},[hr,ta]);
 assert.deepEqual(r,{old:[[10,undefined]],now:[[10,true]],two:2,long:[undefined],bad:null,big:null,nine:null,odd:[{GOLD_EARNED:5},{gameLength:1},true]});
 /* 깨진 통계여도 승패는 기록 */
 await page.evaluate(([c,t])=>{__FS['inbox/zz']={c,t};localStorage.setItem('fakefs',JSON.stringify(__FS));},[ta+'.abcd',Date.now()+5]);o=await staff();await o.waitForFunction(()=>Object.keys(__FS).filter(k=>k.startsWith('games/')).length===3,null,{timeout:15000});g=(await G(o)).filter(x=>!x.st);assert.equal(g.length,1);assert.equal(Object.keys(g[0].kda).length,10);
 await o.close();
 /* 통계 없이 기록된 경기: 공개 화면에서(다른 방에서라도) 다시 올리면 새 경기로 늘지 않고 그 경기에 채워지고, 확인할 것도 안 남음 */
 const strip=(name,fn)=>page.evaluate(([name,fn])=>{const k=Object.keys(__FS).find(k=>k.startsWith('games/')&&JSON.parse(__FS[k].j).rf===rfKey(name)),g=JSON.parse(__FS[k].j);delete g.st;if(fn)g.pc[g.w[0]]='가렌';__FS[k]={j:JSON.stringify(g),u:1};localStorage.setItem('fakefs',JSON.stringify(__FS));},[name,fn]);
 const sts=async p=>(await G(p)).map(x=>Object.keys(x.st||{}).length).sort((a,b)=>a-b),pend=p=>p.evaluate(()=>rPend.map(x=>x.err));
 await up('r1','KR-103.rofl',N);o=await staff();await o.waitForFunction(()=>Object.keys(__FS).filter(k=>k.startsWith('games/')).every(k=>JSON.parse(__FS[k].j).st),null,{timeout:15000});assert.deepEqual(await sts(o),[10,10,10]);await o.waitForTimeout(300);assert.deepEqual(await pend(o),[]);assert.match(await o.textContent('#rpend'),/세부 통계를 채웠습니다/);await o.close();
 /* 처음 올렸던 방에서 같은 리플(같은 등록 번호)을 다시 올려도 채워짐. 방이 지워졌어도 됨 */
 await page.goto(U);await strip('KR-101.rofl');await up('r1','KR-101.rofl',N);await page.evaluate(()=>{delete __FS['rooms/r1'];localStorage.setItem('fakefs',JSON.stringify(__FS));});o=await staff();await o.waitForFunction(()=>Object.keys(__FS).filter(k=>k.startsWith('games/')).every(k=>JSON.parse(__FS[k].j).st),null,{timeout:15000});assert.deepEqual(await sts(o),[10,10,10]);await o.close();
 /* 기록된 챔피언과 다르면 채우지 않고 운영진에게 알림. 운영진 "리플 등록"으로 채우기 */
 await page.goto(U);await strip('KR-103.rofl',true);await up('r2','KR-103.rofl',N);o=await staff();await o.waitForFunction(()=>rPend.some(x=>/챔피언이 다릅니다/.test(x.err)),null,{timeout:15000});assert.deepEqual(await sts(o),[0,10,10]);
 await o.evaluate(()=>{const k=Object.keys(__FS).find(k=>k.startsWith('games/')&&!JSON.parse(__FS[k].j).st);return DB.doc(k).update({pc:Object.assign({},games.find(g=>!g.st).pc,{[games.find(g=>!g.st).w[0]]:'잭스'})});});await o.setInputFiles('#grff',file('KR-103.rofl',N));await o.waitForFunction(()=>/채웠어요/.test(document.getElementById('grfo').textContent),null,{timeout:15000});assert.deepEqual(await sts(o),[10,10,10]);await o.close();
 /* 운영진 화면이 열려 있는 채로 세부 통계만 채워져도 공개 저장본이 저절로 갱신됨 */
 await page.goto(U);await strip('KR-103.rofl');await up('r2','KR-103.rofl',N);const line=await page.evaluate(()=>{const k=Object.keys(__FS).filter(k=>k.startsWith('inbox/')).pop(),c=__FS[k].c;/* 앞 단계의 등록 글이 먼저 채우지 않게 비움 */Object.keys(__FS).filter(x=>/^(inbox|rsub|rskip)\//.test(x)).forEach(x=>delete __FS[x]);localStorage.setItem('fakefs',JSON.stringify(__FS));return c;});
 const boxes=p=>p.evaluate(async()=>{try{const r=JSON.parse(__FS['pub/snap'].j).rel,b=Uint8Array.from(atob(r.slice(3)),c=>c.charCodeAt(0));return JSON.parse(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).text()).games.filter(g=>g.b).length;}catch(_){return -1;}});
 o=await staff();for(let i=0;i<30&&await boxes(o)!==2;i++)await o.waitForTimeout(500);assert.equal(await boxes(o),2,'채우기 전 저장본');await o.waitForTimeout(2000);
 await o.evaluate(c=>firebase.firestore().collection('inbox').add({c,t:Date.now()}),line);for(let i=0;i<30&&await boxes(o)!==3;i++)await o.waitForTimeout(500);assert.deepEqual(await sts(o),[10,10,10]);assert.equal(await boxes(o),3,'채운 뒤 저장본');await o.close();
 console.log('공개 화면 리플 OK');};
