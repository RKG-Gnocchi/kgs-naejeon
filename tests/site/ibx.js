/* 접수함 정리: 지울 줄만 고르는지(칭호·랭킹·건의에 쓰는 줄은 남김), 지우는 사이 들어온 새 신청, 처리한 줄 수(sgmeta/gf), 백업 되돌리기. node tests/site/run.js tests/site/ibx.js */
const assert=require('assert'),fs=require('fs');
module.exports=async({page,out})=>{const U='http://kgs.test/',N=['가람','나래','다온','라온','마루','바다'],J=o=>({j:JSON.stringify(o),u:1}),now=Date.now(),D=864e5,F={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 const code=(k,o)=>'#'+k+':'+Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),h=s=>{let x=5381;for(const c of s)x=(x*33+c.codePointAt(0))>>>0;return x.toString(36);};
 N.forEach((n,i)=>{F['pool/p'+i]=J({n,t:'골드1',r:'탑',c:'일반',g:n+'#KR'+i});});
 const cur='e'+(now-6e4).toString(36),old=t=>'e'+t.toString(36),R=[],want={},add=(id,t,c,del)=>{R.push(id);want[id]=del;F['inbox/'+id]={c,t};},s1=(i,ev,at)=>code('S1',{n:N[i],g:N[i]+'#KR'+i,r1:'탑',ev,at,h:'any',m:'any',p:'any'});
 F['sgmeta/info']=J({ev:cur,title:'',open:true,at:now-6e4});
 // 지난 모집 6번: 가람이 늘 처음(칭호 5회 이상), 마지막은 라온, 중간 사람과 취소는 지움
 for(let k=0;k<6;k++){const t=now-(30-k)*D,ev=old(t);add('a'+k+'0',t+1000,s1(0,ev,t+1000),false);add('a'+k+'1',t+2000,s1(1,ev,t+2000),true);add('a'+k+'2',t+3000,s1(2,ev,t+3000),true);add('a'+k+'3',t+4000,s1(3,ev,t+4000),false);
  add('a'+k+'4',t+5000,s1(4,ev,t+5000),true);add('a'+k+'5',t+6000,code('C1',{n:N[4],g:N[4]+'#KR4',ev,at:t+6000,k:''}),true);}
 const o=now-20*D;add('b0',o,code('S1',{n:'떠난이',g:'떠난이#X',r1:'탑',ev:old(o),at:o}),false); // 명단에 없는 사람
 const b1=code('B1',{n:N[0],room:'r9',s:'b',p:100,at:o}),b2=code('B1',{n:N[1],room:'r9',s:'r',p:50,at:o});add('c0',o+1,b1,true);F['meta/toto']=J({b:{['b'+h(b1.slice(4))]:{n:N[0],room:'r9',s:'b',p:100,t:o,x:'라이엇 태그 불일치'},['b'+h(b2.slice(4))]:{n:N[1],room:'r9',s:'r',p:50,t:o,x:'라이엇 태그 불일치'}}});
 // 사과게임(옛 기록): 사람별 최고만 남김
 add('d0',o+2,code('F1',{n:N[0],g:'KR0',s:50,at:o}),true);add('d1',o+3,code('F1',{n:N[0],g:'KR0',s:90,at:o+1}),false);add('d2',o+4,code('F1',{n:N[1],g:'KR1',s:70,at:o+2}),false);
 add('e0',o+5,code('G1',{k:'기타',ti:'건의',b:'내용',n:'',at:o}),false);add('e1',o+6,'[내전 결과]\n'+code('R1',{rid:'x',ps:[]}),true);add('e2',o+7,code('P1',{room:'r9',at:o,k:0,n:N[2]}),true);add('e3',o+8,code('Z9',{a:1}),false);add('e4',o+9,'그냥 글',false);
 const T=(k,at)=>code('T1',{n:N[0],tag:'KR0',k,at});add('f0',o+10,T('4',o),true);add('f1',o+11,T('0',now),false);/* f1: 아직 없는 칭호라 적용 안 됨 → 남김 */F['meta/rep']=J({m:{},at:{[N[0]]:o}});
 const j1={n:'새싹',g:'새싹#KR9',t:'골드1',r1:'탑',at:o},j2={n:'풋내',g:'풋내#KR8',t:'골드1',r1:'탑',at:o};add('g0',o+12,code('J1',j1),true);add('g1',o+13,code('J1',j2),false);
 add('h0',now-3*D,code('P1',{room:'r9',at:o,k:0,n:N[2]}),false);add('h1',now-3e4,s1(5,cur,now-3e4),false);
 F['sgmeta/gf']=J({n:R.length,at:1});
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 await page.goto(U);const jid=await page.evaluate(c=>jrIdOf(jrParse(c)[0]),code('J1',j1));F['sgmeta/jr']=J({[jid]:{s:'ok',at:o}});
 await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},F);
 const open=async()=>{await page.goto('about:blank');await page.goto(U+'#today');await page.waitForFunction(()=>typeof OWNER!=='undefined'&&OWNER&&GFN!=null&&APDEL!==null&&SGLREADY&&!document.getElementById('ibxgo').hidden,null,{timeout:15000});await page.click('[data-tvb="signup"]');};
 const calc=()=>page.evaluate(()=>{const r=Object.keys(__FS).filter(k=>k.startsWith('inbox/')).map(k=>__FS[k]).sort((a,b)=>a.t-b.t);const s=suflCalc(r.map(x=>x.c));return {su:Object.keys(s).sort().map(k=>[k,s[k].f,s[k].l]),ap:apSnap(),jr:jrPending().map(x=>x.n),g:sgItems().map(x=>x.ti)};});
 const ids=()=>page.evaluate(()=>Object.keys(__FS).filter(k=>k.startsWith('inbox/')).map(k=>k.slice(6)).sort()),gf=()=>page.evaluate(()=>[JSON.parse(__FS['sgmeta/gf'].j).n,GFN]);
 await open();const a=await calc();assert.deepEqual(a.su,[['가람',6,0],['라온',0,6]]);assert.deepEqual(a.ap.all.map(x=>x.slice(0,2)),[['가람',90],['나래',70]]);assert.deepEqual(a.jr,['풋내']);assert.deepEqual(a.g,['건의']);
 // 찾기: 지울 줄이 기대와 같음, 취소하면 그대로
 await page.click('#ibxgo');await page.waitForSelector('[data-ibx="go"]');{const g=await page.evaluate(()=>IBXP.ids),W=R.filter(i=>want[i]);assert.deepEqual([W.filter(i=>!g.includes(i)),g.filter(i=>!W.includes(i))],[[],[]],'[못 고른 줄, 잘못 고른 줄]');}
 for(const w of [1200,360]){await page.setViewportSize({width:w,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+w);await page.locator('#ibxbox').screenshot({path:out+'/ibx-'+w+'.png'});}
 page.once('dialog',d=>d.dismiss());await page.click('[data-ibx="go"]');await page.waitForTimeout(200);assert.equal((await ids()).length,R.length,'취소하면 안 지움');
 // 지우기: 지우는 사이 들어온 새 신청도 등록됨
 await page.click('#ibxgo');await page.waitForSelector('[data-ibx="go"]');await page.evaluate(([c,t])=>{const d=kgsInbox.del;kgsInbox.del=async(...a)=>{firebase.firestore().doc('inbox/new1').set({c,t});await d(...a);};},[s1(2,cur,now),now+5]);
 page.once('dialog',d=>d.accept());const [dl]=await Promise.all([page.waitForEvent('download'),page.click('[data-ibx="go"]')]);const bk=out+'/ibx-backup.json';await dl.saveAs(bk);
 await page.waitForFunction(()=>/지웠어요/.test(document.getElementById('ibxbox').textContent));const keep=R.filter(i=>!want[i]).concat('new1').sort();
 await page.waitForFunction(()=>Object.keys(__FS).filter(k=>k.startsWith('signup/')).some(k=>JSON.parse(__FS[k].j).n==='다온'),null,{timeout:5000});assert.deepEqual(await ids(),keep);assert.deepEqual(await gf(),[keep.length,keep.length]);
 const B=JSON.parse(fs.readFileSync(bk,'utf8'));assert.equal(B.kind,'kgs-inbox-backup');assert.deepEqual(B.rows.map(r=>r.id).sort(),R.filter(i=>want[i]).sort());
 a.su.push(['바다',1,0]);/* 새 신청으로 이번 모집이 2명이 되어 바다가 첫 신청 */await open();assert.deepEqual(await calc(),a,'정리 뒤 칭호·랭킹·등록 신청·건의가 그대로');await page.click('#ibxgo');await page.waitForFunction(()=>/지금 지울 줄이 없어요/.test(document.getElementById('ibxbox').textContent));
 // 되돌리기: 원래 id·시각으로, 옛 신청이 새로 등록되지 않음
 const sg0=await page.evaluate(()=>Object.keys(__FS).filter(k=>k.startsWith('signup/')).length);page.once('dialog',d=>d.accept());await Promise.all([page.waitForNavigation({timeout:15000}),page.setInputFiles('[data-fb="imp"]',bk)]);
 await page.waitForFunction(()=>GFN!=null&&!document.getElementById('ibxgo').hidden,null,{timeout:15000});await page.waitForTimeout(600);assert.deepEqual(await ids(),R.concat('new1').sort());assert.deepEqual(await gf(),[R.length+1,R.length+1]);assert.equal(await page.evaluate(()=>__FS['inbox/a01'].t),F['inbox/a01'].t);
 assert.equal(await page.evaluate(()=>Object.keys(__FS).filter(k=>k.startsWith('signup/')).length),sg0);assert.deepEqual(await calc(),a);
 // 검산: 필요한 줄을 지우려 하면 이름을 알려 줌
 const df=await page.evaluate(async()=>{const r=await kgsInbox.rows(),D={jr:{}};return [ibxDiff(r,['a00'],D),ibxDiff(r,['d1'],D),ibxDiff(r,['e0'],D),ibxDiff(r,['a01'],D)];});assert.deepEqual(df,['신청 칭호','사과게임 랭킹','건의','']);
 console.log('접수함 정리 OK (',R.length,'줄 중',R.filter(i=>want[i]).length,'줄 지움)');};
