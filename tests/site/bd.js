/* 팀짜기 보드: 이름 눌러 넣기, 자동 후보 3개, 바꾸면 차이, 결과 글, 공유 링크, 오늘 팀, 이상한 값.
   python3 tests/site/live.py && node tests/site/run.js tests/site/bd.js --live */
const assert=require('assert');
module.exports=async({page,ctx,out})=>{await ctx.grantPermissions(['clipboard-read','clipboard-write']).catch(()=>{});page.on('dialog',d=>d.accept());
 const U='http://kgs.test/',act=a=>page.click('#bdBoard [data-act="'+a+'"]'),ev=(f,a)=>page.evaluate(f,a),shot=async n=>{for(const w of [1200,360,390]){await page.setViewportSize({width:w,height:900});await ev(()=>scrollTo(0,0));await page.waitForTimeout(250);assert(await ev(()=>document.documentElement.scrollWidth<=innerWidth),n+' 가로 넘침 '+w);await page.locator('#bdBoard').screenshot({path:out+'/bd-'+n+'-'+w+'.png',style:'body header.top.top.top.top{position:static}'});}};
 await page.goto(U);await ev(()=>localStorage.clear());await page.goto(U+'?tab=bd');await page.waitForSelector('#bdnames button');await ev(()=>MYRELP);
 // 아무도 없고 신청자도 없으면 자동 넣기 버튼이 없음
 assert.equal(await ev(()=>{const f=window.suList;window.suList=()=>[];bdDraw();const n=document.querySelectorAll('#bdBoard [data-act=auto]').length;window.suList=f;bdDraw();return n;}),0);
 // 이름 눌러 넣기·검색(초성)·빼기
 await page.click('#bdnames button >> nth=0');await page.click('#bdnames button >> nth=1');assert.equal(await ev(()=>BD.ppl.length),2);await page.click('#bdnames button >> nth=0');assert.equal(await ev(()=>BD.ppl.length),1);
 await page.fill('#bdq','ㄴㅊ');await page.press('#bdq','Enter');assert(await ev(()=>BD.ppl.some(p=>p.n==='나쵸')));assert.equal(await page.inputValue('#bdq'),'');assert.equal(await ev(()=>document.activeElement.id),'bdq');
 // 명단에 없는 사람(이름에 태그가 있어도 글로만)
 const X='<b onclick=1>\'"새';await page.click('summary:has-text("직접 추가")');await page.fill('#bdmn',X);await page.fill('#bdmt','골드4');await page.selectOption('#bdm1','탑');await act('man');assert(await ev(x=>BD.ppl.some(p=>p.n===x&&p.u),X));
 await shot('add');assert(await ev(()=>[...document.querySelectorAll('#bdnames b')].every(b=>b.offsetHeight>=16)),'이름 잘림');await page.click('#bdnames [aria-pressed="true"]:has-text("새")');assert.equal(await ev(()=>BD.ppl.length),2);
 while(await ev(()=>BD.ppl.length)<10)await page.click('#bdnames button[aria-pressed="false"]');
 assert.equal(await page.locator('#bdnames').count(),0,'10명이면 접힘');
 // 자동 후보: 1안은 운영진 balance 1등과 같고, 후보끼리 서로 다름
 await act('auto');await page.waitForSelector('[data-cand="2"]');
 const R=await ev(()=>{const C=bdCs(),P=BD.ppl.map(p=>C[p.n]),k=balance(P)[0],a=['','','','',''];k.a.forEach((p,j)=>{a[k.pa[j]]=P[p].name;});return {a,A:BD.a,all:BD.cand.map(k=>k.a.slice().sort().join()),n:new Set(BD.a.concat(BD.b)).size};});assert.deepEqual(R.a,R.A);assert.equal(new Set(R.all).size,3);assert.equal(R.n,10);
 await page.click('[data-cand="1"]');assert.equal(await page.getAttribute('[data-cand="1"]','aria-pressed'),'true');await page.click('[data-cand="0"]');await shot('auto');
 // 양 팀 칸이 한 화면에: 폰 390x844 에서 '팀 나누기' 상자, PC 에서 배치표
 for(const [w,h,m] of [[390,844,690],[1200,900,670]]){await page.setViewportSize({width:w,height:h});const g=await ev(()=>[document.getElementById('bdteam').offsetHeight,document.querySelector('.bd-grid').offsetHeight]);console.log('높이',w,g);assert(g[0]<=m,'한 화면에 안 들어옴 '+w+' '+g);}await page.setViewportSize({width:390,height:844});
 // 바꾸면 차이: 미리 보인 값 = 바꾼 뒤 값
 await page.click('[data-slot="a2"]');await shot('sel');const pv=(await page.textContent('[data-slot="b4"] .bd-pv')).match(/[\d.]+/)[0],w=await ev(()=>[BD.a[2],BD.b[4]]);
 await page.click('[data-slot="b4"]');assert.equal(await page.textContent('.bd-dif b'),pv);assert.deepEqual(await ev(()=>[BD.b[4],BD.a[2]]),w);
 // 요약의 차이 = 운영진 체크 계산(pairEval)
 assert(await ev(()=>{const C=bdCs(),e=bdEval(C);return Math.abs(Math.abs(bdTot(BD.a,C).s-bdTot(BD.b,C).s)-e.sd)<.11;}),'차이가 bdEval 과 다름');
 console.log(await ev(()=>bdText()));
 // 새로고침·공유 링크
 const T=await ev(()=>JSON.stringify(bdPack()));await page.reload();await page.waitForSelector('.bd-res');assert.equal(await ev(()=>JSON.stringify(bdPack())),T);
 await act('link');await page.waitForSelector('.bd-res .bd-msg');console.log(await page.textContent('.bd-res .bd-msg'));
 const code=await ev(()=>b64e(bdPack()));await ev(()=>localStorage.clear());await page.goto(U+'?tab=bd&bd='+code);await page.waitForSelector('.bd-res');assert.equal(await ev(()=>JSON.stringify(bdPack())),T);assert(!page.url().includes('bd='+code));
 // 한 명 빼고 신청자·오늘 팀
 await page.click('[data-out] >> nth=0');assert.equal(await page.locator('.bd-res').count(),0);assert.equal(await page.locator('.bd-bench .bd-chip').count(),1);
 await ev(()=>{const N=bdP().slice(20,30).map(p=>p.n);SNAP.rooms=[{id:'r',n:'오늘',t:Date.now(),mode:1,pick:{L:[0,1,2,3,4].map(i=>[N[i],0,0,1,N[i+5],0,0,1])}}];BD.op=true;bdDraw();});await act('room');assert.deepEqual(await ev(()=>[BD.a,BD.b]),await ev(()=>{const P=vbNames(SNAP.rooms[0]);return [P.b,P.r];}));
 // 큰 차이 칸 글자 대비, 이상한 값
 assert.deepEqual(await ev(()=>{const o=bdNorm({ppl:[null,{n:5},{n:'가'},{n:'가'},{n:'나',u:1,t:3,c:'x'}],a:['가','가','없음'],b:['가'],lk:{'가':9,'나':2}});return [o.ppl.length,o.a.filter(Boolean),o.b.filter(Boolean),o.lk];}),[2,['가'],[],{'나':2}]);
 await page.goto(U+'?tab=bd&bd=%%%');await page.waitForSelector('#bdBoard .bd-hd');await act('fold');await act('reset');assert.equal(await ev(()=>BD.ppl.length),0);
 // 신청자 불러오기: 칼바람 신청은 빼고, 명단에 없는 사람은 알려 줌
 /* 실제 데이터에 파티 내전이 있으면 그 사람은 빠지므로 비움 */const nm=await ev(()=>{const N=bdP().slice(0,3).map(p=>p.n);SNAP.pty=[];window.suList=()=>N.map(n=>({n})).concat([{n:'없는사람임'},{n:bdP()[4].n,map:'aram'}]);bdDraw();return N;});await act('auto');assert.deepEqual(await ev(()=>BD.ppl.map(p=>p.n)),nm);assert.deepEqual(await ev(()=>BD.a.concat(BD.b).filter(Boolean).sort()),nm.slice().sort());assert.match(await page.textContent('#bdBoard .bd-msg'),/3명을 넣었어요.*없는사람임.*7명을 더/);
 // 카톡 명단 붙여넣기
 await page.click('summary:has-text("카톡 투표")');await page.fill('#bdpaste','1. '+await ev(()=>bdP()[5].n));await act('paste');assert.equal(await ev(()=>BD.ppl.length),4);
 // 신청자 12명: 한 번 누르면 먼저 신청한 10명으로 팀까지, 못 넣은 2명은 알려 줌
 const N12=await ev(()=>{Object.assign(BD,bdNorm(null));const N=bdP().filter(p=>p.w>2).slice(0,12).map(p=>p.n);window.suList=()=>N.map(n=>({n}));bdDraw();return N;});await act('auto');await page.waitForSelector('[data-cand="2"]');assert.deepEqual(await ev(()=>BD.a.concat(BD.b).sort()),N12.slice(0,10).sort());const mm=await page.textContent('#bdteam .bd-msg');assert(mm.includes(N12[10])&&mm.includes(N12[11]),mm);await page.waitForTimeout(700);await page.screenshot({path:out+'/bd-one.png'});
 // 자동 넣기는 제목 줄 안의 작은 버튼 하나
 assert.deepEqual(await ev(()=>{const b=[...document.querySelectorAll('#bdBoard [data-act=auto]')];return [b.length,!!b[0].closest('.bd-hd'),b[0].offsetWidth<=130&&b[0].offsetHeight<=46];}),[1,true,true]);
 console.log('팀짜기 보드 OK');};
