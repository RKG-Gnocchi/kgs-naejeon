/* node tests/league.e2e.js — 가짜 Firebase 로 운영진 화면(주인 로그인)·공개 리그 사이트·기존 공개 화면을 띄워 확인
 * 확인: 콘솔 오류 없음, 리그 탭(참가자 추가 → 자동 밸런스 → 대진·일정 → 결과 → 순위), 드래프트, #L1 신청 접수, pub/league 저장, 공개 사이트 각 탭·.ics·신청 */
const {chromium}=require('playwright');const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert');
const ROOT=path.resolve(__dirname,'..'),FAKE=fs.readFileSync(path.join(__dirname,'fake-firebase.js'),'utf8');
const OUT=process.env.SHOTS||path.join(ROOT,'tests','shots');fs.mkdirSync(OUT,{recursive:true});
const srv=http.createServer((q,r)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);
  if(!f.startsWith(ROOT)||!fs.existsSync(f)){r.writeHead(404);r.end();return;}const ext=path.extname(f);r.writeHead(200,{'content-type':{'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml'}[ext]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
/* ---------- 시드 데이터 ---------- */
const enc=o=>({j:JSON.stringify(o),u:1});
const NAMES=['가람','나래','다온','라온','마루','바다','사랑','아라','자두','차돌','카이','타미','파도','하늘','강산','누리','도담','로아','미르','보라','소리','여름'];
const TIERS=['다이아1','다이아3','에메랄드1','에메랄드3','플래티넘2','마스터 200','골드1','플래티넘4','에메랄드2','다이아2'];
const LN=['탑','정글','미드','원딜','서폿'],CH=['아리','리신','가렌','이즈리얼','쓰레쉬','아칼리','자르반 4세','진','룰루','다리우스','카이사','니달리'];
function seed(){const S={'cfg/roles':{owner:['owner@test.kr'],editors:[]}};let r=7;const rnd=()=>{r=(r*1103515245+12345)%2147483648;return r/2147483648;};
  NAMES.forEach((n,i)=>{S['pool/p'+i]=enc({n,t:TIERS[i%TIERS.length],r:LN[i%5]+'|'+LN[(i+2)%5],c:i===1?'완전 원챔':'일반',a:'',x:'',g:n+'#KR'+i,m:['','피오라 40판 55%, 잭스 12판','','오른, 세주아니, 누누'][i%4]});});
  for(let k=0;k<60;k++){const ps=NAMES.slice().sort(()=>rnd()-.5).slice(0,10),w=ps.slice(0,5),l=ps.slice(5),pc={},kda={};ps.forEach(n=>{pc[n]=CH[Math.floor(rnd()*CH.length)];kda[n]=Math.floor(rnd()*10)+'/'+Math.floor(rnd()*8)+'/'+Math.floor(rnd()*12);});
    S['games/g'+k]=enc({w,l,t:Date.UTC(2026,9,1)+k*864e5,k:0.2,pc,kda,ln:{w,l},room:'r'+k});}
  return S;}
const errs=[];
async function page(br,url,user,seedObj,name){const ctx=await br.newContext({viewport:{width:1280,height:900},acceptDownloads:true});
  await ctx.addInitScript(([s,u])=>{window.__SEED=s;window.__USER=u;},[seedObj,user]);
  await ctx.route('https://www.gstatic.com/**',rt=>rt.fulfill({contentType:'text/javascript',body:rt.request().url().includes('app-compat')?FAKE:''}));
  await ctx.route(/fonts\.googleapis|fonts\.gstatic|cdn\.jsdelivr/,rt=>rt.fulfill({contentType:'text/css',body:''}));
  await ctx.route(/firestore\.googleapis|script\.google|ddragon|riotgames|communitydragon/,rt=>{rt.fulfill({status:200,contentType:'application/json',body:'{}'});});
  const p=await ctx.newPage();p.on('console',m=>{if(m.type()==='error')errs.push(name+': '+m.text());});p.on('pageerror',e=>errs.push(name+' pageerror: '+e.message));p.on('response',r=>{if(r.status()>=400&&!/firestore\.googleapis|script\.google|ddragon|riotgames/.test(r.url()))errs.push(name+' '+r.status()+' '+r.url());});
  p.on('dialog',d=>d.accept());await p.goto(url);return p;}
(async()=>{await new Promise(r=>srv.listen(0,r));const B='http://localhost:'+srv.address().port;const br=await chromium.launch();let ok=0;const t=(m)=>{ok++;console.log('ok',m);};
  /* 1) 운영진(주인) 화면 */
  const S=seed();
  const U={uid:'u1',email:'owner@test.kr',displayName:'주인'};
  const P=await page(br,B+'/index.html#league',U,S,'admin');
  await P.waitForSelector('#lgroot:not([hidden])',{state:'attached',timeout:15000});await P.click('[data-tabbtn="league"]');await P.waitForSelector('#lgroot .lg-sub',{timeout:15000});t('리그전 탭 보임');
  assert.ok(await P.isVisible('[data-tabbtn="league"]'));
  const lg=()=>P.evaluate(()=>{const d=window.__STORE.get('league/cur');return d?JSON.parse(d.j):null;});
  await P.waitForFunction(()=>window.__STORE.has('league/cur'));t('league/cur 생성');
  // 설정: 4팀, 풀리그+상위4 플레이오프
  await P.fill('[data-lgk="nT"]','4');await P.press('[data-lgk="nT"]','Enter');await P.locator('[data-lgk="nT"]').evaluate(e=>e.blur());
  await P.selectOption('[data-lgo="fmt"]','rr_po4');await P.waitForTimeout(300);
  await P.fill('[data-lgk="rules"]','지각 15분이면 몰수패.\n피어리스 드래프트.');await P.locator('[data-lgk="rules"]').evaluate(e=>e.blur());await P.waitForTimeout(600);
  let L=await lg();assert.equal(L.teams.length,4);assert.equal(L.o.fmt,'rr_po4');assert.ok(L.rules.includes('몰수패'));t('설정 저장');
  // 참가자: 풀에서 20명
  // 자동 선택 라인 균형(참가자 0명): 10명 → 주 라인마다 2명
  await P.click('[data-lgsub="ps"]');await P.fill('[data-lgap="n"]','10');await P.selectOption('[data-lgap="days"]','0');await P.click('[data-lgact="apgo"]');
  {const txt=await P.textContent('#lgbody');assert.ok(txt.includes('주 라인: 탑 2 · 정글 2 · 미드 2 · 원딜 2 · 서폿 2'),txt.slice(0,300));}await P.click('[data-lgact="apx"]');t('자동 선택 라인 균형');
  await P.click('[data-lgsub="ps"]');await P.fill('#lgpln',['가람','나래','다온','라온','마루','바다','사랑','아라','자두','차돌','카이','타미','파도','하늘','강산','누리','도담','로아','미르','보라'].join(','));
  await P.click('[data-lgact="addpool"]');await P.waitForTimeout(600);L=await lg();assert.equal(L.ps.length,20);t('풀에서 20명 추가');
  // 자동 선택: 기존 20명 빼고 다시 → 남은 2명(풀 22명) 중 후보
  await P.evaluate(()=>{});{const before=(await lg()).ps.length;await P.fill('[data-lgap="n"]','5');await P.selectOption('[data-lgap="days"]','0');await P.click('[data-lgact="apgo"]');
    const rows=await P.$$eval('[data-lgapc]',e=>e.map(x=>x.dataset.lgapc));assert.equal(rows.length,2);await P.uncheck('[data-lgapc="'+rows[0]+'"]');await P.click('[data-lgact="apadd"]');await P.waitForTimeout(600);
    L=await lg();assert.equal(L.ps.length,before+1);assert.ok(L.ps.some(p=>p.n===rows[1]));await P.click('[data-lgdel="'+rows[1]+'"]');await P.waitForTimeout(600);L=await lg();assert.equal(L.ps.length,before);}
  t('풀에서 자동 선택(미리 보기·체크 해제·추가)');
  // 직접 추가
  await P.fill('#lgan','외부인');await P.fill('#lgag','외부인#KR9');await P.fill('#lgat','골드2');await P.selectOption('#lgar1','미드');await P.click('[data-lgact="addman"]');await P.waitForTimeout(500);
  L=await lg();assert.equal(L.ps.length,21);await P.click('[data-lgdel="외부인"]');await P.waitForTimeout(500);L=await lg();assert.equal(L.ps.length,20);t('직접 추가·빼기');
  {const g0=(await lg()).ps.find(p=>p.n==='다온');await P.selectOption('[data-lglr1="다온"]','정글');await P.waitForTimeout(600);let g=(await lg()).ps.find(p=>p.n==='다온');assert.equal(g.r1,'정글');
   await P.selectOption('[data-lglr2="다온"]','서폿');await P.waitForTimeout(600);g=(await lg()).ps.find(p=>p.n==='다온');assert.deepEqual([g.r1,g.r2],['정글','서폿']);
   await P.selectOption('[data-lglr1="다온"]',g0.r1);await P.selectOption('[data-lglr2="다온"]',g0.r2.split('|')[0]);await P.waitForTimeout(600);g=(await lg()).ps.find(p=>p.n==='다온');assert.equal(g.r1,g0.r1);t('참가자 주·부 라인 고치기');}
  // 공개 신청(#L1) 접수: lgForm
  const code=await P.evaluate(id=>{const o={v:1,lg:id,n:'신청자',g:'신청자#KR1',t:'플래티넘1',r1:'서폿',r2:'원딜',memo:'주말만',ch:'리신 20판, 바이',dy:[6,0,9],hr:[21,22],at:Date.now()};return '#L1:'+btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');},L.id);
  await P.evaluate(c=>window.lgForm([['2026. 12. 11 오후 9:00:00','[리그 신청]\n'+c]]),code);await P.waitForTimeout(500);
  L=await lg();assert.ok(L.ps.some(p=>p.n==='신청자'&&p.src==='sg'&&p.r1==='서폿'&&JSON.stringify(p.dy)==='[6,0]'&&JSON.stringify(p.hr)==='[21,22]'&&JSON.stringify(p.ch)==='["리 신","바이"]'));t('#L1 신청 접수(가능 요일·시간 포함)');
  await P.evaluate(c=>window.lgForm([['2026. 12. 11 오후 9:00:00','[리그 신청]\n'+c]]),code);L=await lg();assert.equal(L.ps.filter(p=>p.n==='신청자').length,1);t('같은 신청 중복 안 됨');
  await P.click('[data-lgsub="ps"]');await P.click('[data-lgdel="신청자"]');await P.waitForTimeout(400);
  await P.evaluate(c=>window.lgForm([['2026. 12. 11 오후 9:00:00','[리그 신청]\n'+c]]),code);L=await lg();assert.ok(!L.ps.some(p=>p.n==='신청자'));t('뺀 신청은 다시 안 들어옴');
  // 팀 구성: 자동 밸런스
  await P.click('[data-lgsub="team"]');await P.click('[data-lgtm="auto"]');await P.click('[data-lgact="auto"]');await P.waitForTimeout(600);
  L=await lg();assert.deepEqual(L.teams.map(t=>t.m.length),[5,5,5,5]);assert.equal(new Set(L.teams.flatMap(t=>t.m)).size,20);
  L.teams.forEach(t=>{const v=Object.values(t.pos||{}).sort();assert.deepEqual(v,[0,1,2,3,4],'팀마다 다섯 라인');});
  const mainOK=await P.evaluate(()=>{const L=JSON.parse(window.__STORE.get('league/cur').j),KO=['탑','정글','미드','원딜','서폿'];return L.teams.every(t=>Object.entries(t.pos).every(([n,i])=>{const p=L.ps.find(x=>x.n===n);return p.r1===KO[i];}));});
  assert.ok(mainOK,'모두 주 라인');t('라인마다 한 명·주 라인 우선');
  // 엄격 모드: 6팀이면 라인마다 6명이 필요(주+부 8명이라 가능), 9팀이면 불가 → 알림
  await P.check('[data-lgstrict]');await P.waitForTimeout(300);
  await P.click('[data-lgsub="set"]');await P.fill('[data-lgk="nT"]','5');await P.locator('[data-lgk="nT"]').evaluate(e=>e.blur());await P.waitForTimeout(300);
  await P.click('[data-lgsub="team"]');await P.click('[data-lgact="auto"]');await P.waitForTimeout(600);L=await lg();
  assert.ok(L.teams.every(t=>new Set(Object.values(t.pos)).size===4)||(await P.textContent('#lgmsg')).length>0);
  console.log('   5팀 엄격:',await P.textContent('#lgmsg'));
  await P.click('[data-lgsub="set"]');await P.fill('[data-lgk="nT"]','4');await P.locator('[data-lgk="nT"]').evaluate(e=>e.blur());await P.waitForTimeout(300);
  await P.click('[data-lgsub="team"]');await P.click('[data-lgact="auto"]');await P.waitForTimeout(600);L=await lg();
  assert.ok(L.teams.every(t=>Object.keys(t.pos).length===5));t('엄격 모드');
  const avgs=await P.$$eval('.lg-avg',e=>e.map(x=>parseFloat(x.textContent.split('평균 ')[1])));const spread=Math.max(...avgs)-Math.min(...avgs);console.log('   팀 평균',avgs,'차이',spread.toFixed(2));assert.ok(spread<3);t('자동 밸런스 4팀×5명');
  await P.fill('[data-lgtn="t1"]','용사단');await P.locator('[data-lgtn="t1"]').evaluate(e=>e.blur());await P.waitForTimeout(500);L=await lg();assert.equal(L.teams.find(t=>t.id==='t1').name,'용사단');t('팀 이름');
  await P.screenshot({path:path.join(OUT,'admin-team.png'),fullPage:false});
  // 직접 배치: 한 명 빼고 다른 팀에 넣기
  await P.click('[data-lgtm="man"]');const mv=L.teams[0].m[4];await P.click('[data-lgx="t1|'+mv+'"]');await P.waitForTimeout(300);
  await P.selectOption('[data-lgput="'+mv+'"]','t2');await P.waitForTimeout(500);L=await lg();assert.ok(L.teams.find(t=>t.id==='t2').m.includes(mv));
  await P.click('[data-lgx="t2|'+mv+'"]');await P.waitForTimeout(300);await P.selectOption('[data-lgput="'+mv+'"]','t1');await P.waitForTimeout(500);t('직접 배치');
  // 일정 일괄 배정
  await P.click('[data-lgsub="sch"]');await P.fill('#lgsd','2026-12-14');await P.fill('#lgst','21:00');await P.fill('#lgsn','2');await P.click('[data-lgact="bulk"]');await P.waitForTimeout(500);
  L=await lg();const sch=Object.values(L.sch).sort();assert.equal(Object.keys(L.sch).length,9);/* 풀리그 6 + 준결승 2 + 결승 1 */
  assert.equal(new Date(sch[0]+9*36e5).toISOString().slice(0,16),'2026-12-14T21:00');t('일정 9경기 배정(KST)');
  // 가능 시간: 한 명을 토요일만으로 고치면 월요일 경기에서 '안 됨'으로 표시
  const who=L.teams[0].m[0];await P.click('[data-lgsub="ps"]');await P.click('[data-lgaved="'+who+'"]');await P.check('[data-lgav="d"][value="6"]');await P.click('[data-lgavok="'+who+'"]');await P.waitForTimeout(600);
  L=await lg();assert.deepEqual(L.ps.find(p=>p.n===who).dy,[6]);await P.click('[data-lgsub="sch"]');
  const avt=await P.textContent('#lgbody');assert.ok(avt.includes('참가자 가능 시간'));assert.ok(avt.includes('안 됨: '+who));t('가능 시간 수정·일정 가능 인원 표시');
  // 챔프폭: 리그전에서 운영진이 챔피언·챔프폭 넣기(모르는 이름은 알림)
  await P.click('[data-lgsub="ps"]');await P.click('[data-lgched="가람"]');await P.fill('[data-lgchin]','오른, 세주아니,  누누 , 없는챔프');await P.selectOption('[data-lgcwin]','준원챔(-15)');await P.click('[data-lgchok="가람"]');await P.waitForTimeout(600);
  L=await lg();{const g=L.ps.find(p=>p.n==='가람');assert.deepEqual([g.ch,g.cw],[['오른','세주아니','누누와 윌럼프'],'준원챔(-15)']);}assert.ok((await P.textContent('#lgmsg')).includes('없는챔프'));
  assert.ok((await P.textContent('#lgbody')).includes('오른, 세주아니, 누누와 윌럼프'));t('리그전 챔프폭 입력');
  // 결과: 정규리그 6경기 모두 a 승 → 순위 · 플레이오프 대진
  await P.click('[data-lgsub="res"]');
  for(let k=0;k<6;k++){const s=await P.$('select[data-lgset^="rr"]:not([disabled]):has(option[value=""]:checked)');if(!s)break;await s.selectOption('a');await P.waitForTimeout(250);}await P.waitForTimeout(600);
  L=await lg();const st=await P.evaluate(()=>{const L=JSON.parse(window.__STORE.get('league/cur').j);const R=LG.resolve(L);return {ok:R.st.rr.ok,rows:R.st.rr.rows,po:R.M.filter(m=>m.st==='po').map(m=>[m.A,m.B])};});
  assert.ok(st.ok);assert.equal(st.rows.reduce((a,r)=>a+r.w,0),6);assert.ok(st.po[0][0]&&st.po[0][1]);assert.equal(st.po[0][0],st.rows[0].id);assert.equal(st.po[0][1],st.rows[3].id);t('정규리그 결과 → 순위 → 플레이오프 1위-4위');
  // 플레이오프는 3판 2선승: 2:1
  const po1=await P.$$('select[data-lgset^="po1-1|"]');await po1[0].selectOption('a');await P.waitForTimeout(250);
  await (await P.$('select[data-lgset="po1-1|1"]')).selectOption('b');await P.waitForTimeout(250);await (await P.$('select[data-lgset="po1-1|2"]')).selectOption('a');await P.waitForTimeout(400);
  const r2=await P.evaluate(()=>{const R=LG.resolve(JSON.parse(window.__STORE.get('league/cur').j));const m=R.byId['po1-1'];return [m.wa,m.wb,m.done,R.byId['po2-1'].A];});
  assert.deepEqual(r2.slice(0,3),[2,1,true]);assert.ok(r2[3]);t('플레이오프 2:1 → 결승 진출');
  await P.screenshot({path:path.join(OUT,'admin-res.png'),fullPage:false});
  // 분석 + 코멘트
  await P.click('[data-lgsub="an"]');await P.waitForSelector('.lg-an');const an=await P.textContent('.lg-an');assert.ok(an.includes('예상 라인업'));
  await P.fill('[data-lgcm="t1"]','한타 집중력이 좋음\n바텀 듀오 주목');await P.locator('[data-lgcm="t1"]').evaluate(e=>e.blur());await P.waitForTimeout(500);t('전력 분석·코멘트');
  // 공개 저장본
  // 후원: 공개 신청(#D1) 2건 → 1건 승인, 1건 거절 / 직접 추가
  const dc=o=>'#D1:'+Buffer.from(JSON.stringify(Object.assign({v:1,lg:L.id,at:Date.now()},o))).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const d1=dc({n:'큰손',c:'우승팀',b:'치킨 5마리'}),d2=dc({n:'장난',c:'',b:'광고'});
  await P.evaluate(([a,b])=>window.lgForm([['2026. 12. 11 오후 9:00:00','[리그 후원]\n'+a],['2026. 12. 11 오후 9:01:00','[리그 후원]\n'+b]]),[d1,d2]);
  await P.click('[data-lgsub="sp"]');L=await lg();assert.equal(L.sp.filter(d=>d.st==='q').length,2);
  const id1=L.sp.find(d=>d.n==='큰손').id,id2=L.sp.find(d=>d.n==='장난').id;
  await P.click('[data-lgspok="'+id1+'"]');await P.click('[data-lgspx="'+id2+'"]');await P.waitForTimeout(600);
  await P.fill('#lgspn','운영진');await P.fill('#lgspc','MVP');await P.fill('#lgspb','문화상품권');await P.click('[data-lgact="spadd"]');await P.waitForTimeout(600);
  await P.evaluate(([a,b])=>window.lgForm([['x','[리그 후원]\n'+a],['x','[리그 후원]\n'+b]]),[d1,d2]);await P.waitForTimeout(300);
  L=await lg();assert.deepEqual(L.sp.map(d=>[d.n,d.st]),[['큰손','ok'],['운영진','ok']]);t('후원 신청 → 승인·거절·직접 추가(재접수 안 됨)');
  await P.screenshot({path:path.join(OUT,'admin-sp.png'),fullPage:false});
  await P.evaluate(([a])=>window.lgForm([['x','[리그 후원]\n'+a]]),[dc({n:'대기중',c:'결승',b:'피자'})]);await P.waitForTimeout(300);
  await P.click('[data-lgsub="set"]');await P.click('[data-lgact="pub"]');await P.waitForFunction(()=>window.__STORE.has('pub/league'),null,{timeout:8000});
  const pub=await P.evaluate(()=>JSON.parse(window.__STORE.get('pub/league').j));assert.equal(pub.teams.length,4);assert.ok(pub.key);assert.ok(pub.st['가람'].g>0);assert.ok(Object.keys(pub.an).length===4);assert.deepEqual(pub.cm.t1,['한타 집중력이 좋음','바텀 듀오 주목']);
  assert.ok(!JSON.stringify(pub.ps).includes('memo'));assert.equal(pub.sp.length,3);assert.deepEqual(pub.st['나래'].mm,['피오라','잭스']);assert.equal(pub.st['나래'].cw,'완전 원챔');assert.deepEqual(pub.st['라온'].mm,['오른','세주아니','누누와 윌럼프']);assert.ok(/챔프폭 좁은 멤버: [^"]*나래\(완전 원챔 · 피오라\)/.test(JSON.stringify(pub.an)));assert.ok(JSON.stringify(pub.an).includes('밴 추천: 피오라 (나래 완전 원챔)'));assert.ok(JSON.stringify(pub.an).includes('내전 픽 + 풀 주요 챔프 기준'));assert.deepEqual(pub.st['가람'].mm.slice(0,3),['오른','세주아니','누누와 윌럼프']);assert.equal(pub.st['가람'].cw,'준원챔(-15)');assert.ok(Object.values(pub.an).every(a=>a.sty&&a.sty.f+a.sty.s+a.sty.t>=98));assert.ok(Object.values(pub.an).some(a=>a.pro.concat(a.con).some(x=>x.includes('운영'))));console.log('   성향',Object.values(pub.an).map(a=>a.sty.m||'혼합').join(','),'|',Object.values(pub.an)[0].vs[Object.keys(Object.values(pub.an)[0].vs)[0]].filter(x=>x.startsWith('운영')).join(''));t('pub/league 저장(전적·분석·코멘트 포함)');
  // 드래프트
  await P.click('[data-lgsub="team"]');await P.click('[data-lgtm="draft"]');await P.click('[data-lgact="capsauto"]');await P.click('[data-lgact="drstart"]');await P.waitForTimeout(400);
  for(let k=0;k<6;k++){await P.click('[data-lgpick]');await P.waitForTimeout(150);}await P.waitForTimeout(600);
  L=await lg();assert.deepEqual(L.teams.map(t=>t.m.length),[2,2,3,3]);/* 팀장 + 스네이크 1,2,3,4,4,3 */await P.click('[data-lgact="drundo"]');await P.waitForTimeout(600);L=await lg();assert.deepEqual(L.teams.map(t=>t.m.length),[2,2,2,3]);t('팀장 드래프트(스네이크)·되돌리기');
  await P.screenshot({path:path.join(OUT,'admin-draft.png'),fullPage:false});
  // 경매: 4팀 × 5명, 예산 100, 최소 10
  await P.click('[data-lgtm="auc"]');await P.click('[data-lgact="capsauto"]');
  for(const [k,v] of [['bud','100'],['min','10'],['inc','10'],['size','5']]){await P.fill('[data-lgau="'+k+'"]',v);await P.locator('[data-lgau="'+k+'"]').evaluate(e=>e.blur());}
  // 팀별 예산: 자동 조정 → 모두 같게 → 4팀만 120
  await P.click('[data-lgact="aubtauto"]');await P.waitForTimeout(600);{const b=(await lg()).au.bt;assert.equal(Object.keys(b).length,4);assert.ok(Object.values(b).some(v=>v!==100),JSON.stringify(b));}
  await P.click('[data-lgact="aubtclr"]');await P.fill('[data-lgaubt="t4"]','120');await P.locator('[data-lgaubt="t4"]').evaluate(e=>e.blur());await P.waitForTimeout(600);assert.deepEqual((await lg()).au.bt,{t4:120});
  await P.fill('[data-lgk="caprule"]','입찰 철회 불가. 담합 금지.');await P.locator('[data-lgk="caprule"]').evaluate(e=>e.blur());await P.waitForTimeout(500);
  await P.click('[data-lgact="austart"]');await P.waitForTimeout(600);L=await lg();assert.equal(L.au.on,1);assert.equal(L.au.q.length,16);const capLn=L.teams.map(t=>t.pos[t.cap]);assert.ok(capLn.every(x=>x!=null),'팀장 주 라인 배정');assert.ok(L.teams.every(t=>t.m.length===1));
  const first=L.au.q[0];await P.click('[data-lgaub="t1"]');await P.click('[data-lgaub="t2"]');await P.click('[data-lgact="ausell"]');await P.waitForTimeout(600);
  L=await lg();assert.deepEqual([L.teams.find(t=>t.id==='t2').m[1],L.teams.find(t=>t.id==='t2').pr[first]],[first,20]);
  // 최대 입찰 넘기면 거절: 남은 80, 남은 자리 3 → 최대 60
  await P.fill('[data-lgaui="t2"]','70');await P.click('[data-lgaux="t2"]');await P.waitForTimeout(300);assert.ok((await P.textContent('#lgmsg')).includes('최대 60'));L=await lg();assert.equal(L.au.bid,null);
  await P.fill('[data-lgaui="t2"]','60');await P.click('[data-lgaux="t2"]');await P.waitForTimeout(600);L=await lg();assert.deepEqual([L.au.bid.t,L.au.bid.p],['t2',60]);
  const second=L.au.q[0];await P.click('[data-lgact="aubidx"]');await P.click('[data-lgact="aupass"]');await P.waitForTimeout(600);L=await lg();assert.equal(L.au.q[L.au.q.length-1],second);
  await P.click('[data-lgact="auundo"]');await P.waitForTimeout(600);L=await lg();assert.equal(L.au.q[0],second);
  await P.click('[data-lgaub="t3"]');await P.click('[data-lgact="ausell"]');await P.waitForTimeout(600);
  await P.screenshot({path:path.join(OUT,'admin-auction.png'),fullPage:false});
  await P.click('[data-lgsub="set"]');await P.click('[data-lgact="pub"]');await P.waitForTimeout(800);
  const pubA=await P.evaluate(()=>JSON.parse(window.__STORE.get('pub/league').j));assert.equal(pubA.au.on,1);assert.equal(pubA.aur.note,'입찰 철회 불가. 담합 금지.');assert.deepEqual(pubA.aur.btx.map(x=>x[1]),[100,100,100,120]);assert.equal(pubA.au.bt.t4,120);assert.equal(pubA.aur.bud,100);assert.equal(pubA.au.last[0].p,10);assert.equal(pubA.teams.find(t=>t.id==='t2').pr[first],20);
  // 팀장 입찰(공개 화면 → 접수함 #A1): 맞는 PIN 은 받고, 틀린 PIN·지난 매물은 거절, 자동 진행으로 낙찰
  await P.click('[data-lgsub="team"]');await P.fill('[data-lgaut="tb"]','5');await P.locator('[data-lgaut="tb"]').evaluate(e=>e.blur());await P.waitForTimeout(600);
  L=await lg();const pins=L.au.pins,lot=L.au.lot,curN=L.au.q[0];assert.ok(/^\d{4}$/.test(pins.t1));
  const sendA=(o)=>P.evaluate(o=>{const b=x=>btoa(unescape(encodeURIComponent(JSON.stringify(x)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    return firebase.firestore().collection('inbox').add({c:'[리그 경매]\n#A1:'+b(Object.assign({v:1},o)),t:firebase.firestore.FieldValue.serverTimestamp()});},o);
  await sendA({lg:L.id,t:'t1',pin:pins.t1,k:lot,p:10});await P.waitForTimeout(800);L=await lg();assert.deepEqual([L.au.bid.t,L.au.bid.p,L.au.bid.src],['t1',10,'cap']);
  await sendA({lg:L.id,t:'t2',pin:'0000',k:lot,p:30});await sendA({lg:L.id,t:'t3',pin:pins.t3,k:lot-1,p:40});await sendA({lg:L.id,t:'t4',pin:pins.t4,k:lot,p:10});await P.waitForTimeout(800);
  L=await lg();assert.deepEqual([L.au.bid.t,L.au.bid.p],['t1',10]);{const r=L.au.rj.slice(-3);assert.deepEqual(r.map(x=>x.t),['t2','t3','t4']);assert.ok(r[0].why.includes('PIN')&&r[1].why.includes('다음 사람')&&r[2].why.includes('최고가'));}
  const lauc=await P.evaluate(()=>JSON.parse(window.__STORE.get('pub/lgauc').j));assert.equal(lauc.teams.find(t=>t.id==='t4').bud,120);assert.ok(!JSON.stringify(lauc).includes(pins.t1)||!JSON.stringify(lauc).includes('"pins"'));assert.ok(!('pins' in lauc));assert.equal(lauc.bid.t,'t1');
  await P.waitForTimeout(5600);L=await lg();assert.equal(L.teams.find(t=>t.id==='t1').pr[curN],10,'자동 진행: 5초 뒤 낙찰');assert.equal(L.au.lot,lot+1);t('팀장 입찰: PIN 확인·지난 매물 거절·자동 낙찰');
  {L=await lg();const ok=L.teams.every(t=>{const v=Object.values(t.pos||{});return new Set(v).size===v.length&&t.m.filter(n=>t.pos[n]!=null).length===Math.min(5,t.m.length);});assert.ok(ok,'팀마다 라인 겹침 없이 배정');
   assert.ok((await P.textContent('#lgbody')).includes('라인 배치표'));assert.ok(await P.$$eval('.lg-lane th',e=>e.length)>=7);assert.ok((await P.textContent('#lgbody')).includes('신청자 라인표'));assert.ok(await P.$$eval('.lg-pl>div',e=>e.length)>=5);t('경매 라인 배치표(운영진)');}
  const lauc2=await P.evaluate(()=>JSON.parse(window.__STORE.get('pub/lgauc').j)),pubB=await P.evaluate(()=>JSON.parse(window.__STORE.get('pub/league').j));
  {const Qc=await page(br,B+'/league/#auc',null,Object.assign({},S,{'pub/league':{j:JSON.stringify(pubB),u:1},'pub/lgauc':{j:JSON.stringify(lauc2),u:1}}),'league-auc-cap');
    await Qc.waitForSelector('[data-p="auc"] .axp');assert.ok((await Qc.textContent('[data-p="auc"] details.card')).includes('담합 금지'));assert.ok(await Qc.isVisible('[data-p="auc"] details.card .sum'),'로그인 전엔 펼침');assert.equal(await Qc.$$eval('.axln thead th',e=>e.length),7);assert.ok(await Qc.$$eval('.plc',e=>e.length)>=5);assert.ok((await Qc.textContent('.plg')).includes('지금 경매 중'));assert.ok((await Qc.textContent('.axln')).includes('누리'));assert.ok(await Qc.isVisible('[data-ks="auc"]'));await Qc.selectOption('#acT','t2');await Qc.fill('#acP',pins.t2);await Qc.click('[data-ac="in"]');
    await Qc.waitForSelector('[data-ac="bid"]');await Qc.click('[data-ac="bid"]');await Qc.waitForFunction(()=>[...window.__STORE.values()].some(v=>String(v.c||'').includes('#A1:')),null,{timeout:5000});
    const c=await Qc.evaluate(()=>[...window.__STORE.values()].find(v=>String(v.c||'').includes('#A1:')).c),o=JSON.parse(Buffer.from(c.split('#A1:')[1].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString());
    assert.deepEqual([o.t,o.pin,o.k,o.p],['t2',pins.t2,lauc2.lot,lauc2.min]);await Qc.screenshot({path:path.join(OUT,'league-auc-cap.png'),fullPage:false});
    await Qc.setViewportSize({width:390,height:844});await Qc.screenshot({path:path.join(OUT,'league-m-auc.png'),fullPage:false});assert.ok(!(await Qc.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1)));
    await Qc.context().close();t('공개 [경매] 탭: 팀장 PIN 로그인·입찰 → 접수함 #A1');}
  await P.click('[data-lgsub="team"]');await P.click('[data-lgact="aufill"]');await P.waitForTimeout(600);L=await lg();
  assert.ok(L.teams.every(t=>t.m.length===5));assert.equal(L.au.q.length,0);assert.ok(L.teams.every(t=>100-Object.values(t.pr).reduce((a,b)=>a+b,0)>=0));t('경매: 입찰·최대가 제한·낙찰·유찰·되돌리기·자동 배정');
  await P.click('[data-lgact="auend"]');await P.waitForTimeout(600);assert.ok((await P.textContent('#lgbody')).includes('라인 배치표 (지금 팀)'));assert.ok(await P.isVisible('[data-lgact="austart"]'));t('경매 끝낸 뒤에도 라인 배치표');
  {L=await lg();assert.deepEqual(L.teams.map(t=>t.pos[t.cap]),capLn,'낙찰·자동 배정·경매 끝까지 팀장 라인 그대로');
   assert.ok(L.teams.every(t=>new Set(Object.values(t.pos)).size===5),'경매 끝나면 빈 라인 채움');t('팀장 라인 고정·끝나면 빈 라인 채움');}
  {const Qa=await page(br,B+'/league/#teams',null,Object.assign({},S,{'pub/league':{j:JSON.stringify(pubA),u:1}}),'league-auc');await Qa.waitForSelector('.auc');{await Qa.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),'rules');const rt=await Qa.textContent('#caprules');assert.ok(rt.includes('팀 예산은 팀마다 달라요')&&rt.includes('4팀 120점')&&rt.includes('최대 입찰가')&&rt.includes('담합 금지'));await Qa.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),'teams');}const tx=await Qa.textContent('.auc');assert.ok(tx.includes('경매 진행 중')&&tx.includes('80'));
    await Qa.screenshot({path:path.join(OUT,'league-auction.png'),fullPage:false});await Qa.context().close();t('공개 사이트 경매 진행 화면');}
  const store=await P.evaluate(()=>Object.fromEntries([...window.__STORE.entries()].map(([k,v])=>[k,JSON.parse(JSON.stringify(v))])));
  await P.context().close();
  /* 2) 공개 리그 사이트(로그인 안 함) — 드래프트 전 저장본 사용 */
  const S2=Object.assign({},S,{'pub/league':{j:JSON.stringify(pub),u:1}});
  const Q=await page(br,B+'/league/',null,S2,'league');await Q.waitForSelector('[data-p="home"] .nxi');t('공개 리그: 개요');await Q.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),'rules');await Q.waitForSelector('.sum li');t('규칙 탭');
  assert.ok((await Q.textContent('[data-p="rules"]')).includes('몰수패'));
  for(const k of ['home','rules','sch','teams','bracket','stand','join','sp']){await Q.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),k);await Q.waitForTimeout(200);await Q.screenshot({path:path.join(OUT,'league-'+k+'.png'),fullPage:true});}
  await Q.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),'sch');assert.ok(await Q.$$eval('.cal .ev',e=>e.length)>=2);t('달력에 경기 표시');
  const [dlf]=await Promise.all([Q.waitForEvent('download'),Q.click('[data-ics="all"]')]);const icsTxt=fs.readFileSync(await dlf.path(),'utf8');
  assert.ok(icsTxt.startsWith('BEGIN:VCALENDAR'));assert.equal((icsTxt.match(/BEGIN:VEVENT/g)||[]).length,9);assert.ok(icsTxt.includes('DTSTART:20261214T120000Z'));t('.ics 전체 내보내기(9경기, UTC)');
  const gl=await Q.getAttribute('a[href^="https://calendar.google.com"]','href');assert.ok(gl.includes('ctz=Asia%2FSeoul'));t('구글 캘린더 링크');
  await Q.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),'teams');assert.equal(await Q.$$eval('.tdet:not([hidden])',e=>e.length),0,'처음엔 접힘');assert.equal(await Q.$$eval('.tsm span',e=>e.length),20);
  await Q.click('[data-topen="t1"]');assert.equal(await Q.$$eval('.tdet:not([hidden])',e=>e.length),1);assert.ok(await Q.isVisible('[data-tc="t1"] .mr:not(.mh)'));
  await Q.click('[data-topen="all"]');assert.equal(await Q.$$eval('.tdet:not([hidden])',e=>e.length),4);await Q.screenshot({path:path.join(OUT,'league-teams-open.png'),fullPage:false});
  await Q.click('[data-topen="all"]');assert.equal(await Q.$$eval('.tdet:not([hidden])',e=>e.length),0);t('팀 카드 접기·펼치기');assert.ok((await Q.textContent('[data-p="teams"]')).includes('운영진 코멘트'));assert.ok(await Q.$$eval('.tc',e=>e.length)===4);t('팀·분석·코멘트');
  await Q.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),'bracket');assert.ok(await Q.$$eval('.xt',e=>e.length)===1);assert.ok(await Q.$$eval('.bm',e=>e.length)===3);t('대진표(풀리그 표 + 플레이오프 트리)');
  await Q.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),'stand');assert.ok(await Q.$$eval('.st tbody tr',e=>e.length)===4);t('순위표');
  await Q.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),'join');await Q.fill('#jn','새얼굴');await Q.fill('#jg','새얼굴#KR3');await Q.selectOption('#jr1','정글');await Q.fill('#jc','리신, 바이');await Q.click('.tg:has([data-av="d"][value="6"])');await Q.click('.tg:has([data-av="h"][value="21"])');await Q.click('#jf button[type=submit]');
  await Q.waitForFunction(()=>[...window.__STORE.entries()].some(([k,v])=>k.startsWith('inbox/')&&String(v.c).includes('#L1:')),null,{timeout:5000});
  const inb=await Q.evaluate(()=>[...window.__STORE.entries()].find(([k,v])=>k.startsWith('inbox/'))[1].c);assert.ok(inb.includes('[리그 신청]'));{const o=JSON.parse(Buffer.from(inb.split('#L1:')[1].replace(/-/g,'+').replace(/_/g,'/'),'base64').toString());assert.deepEqual([o.dy,o.hr,o.ch],[[6],[21],'리신, 바이']);}t('공개 신청 → inbox #L1');
  await Q.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),'sp');const spt=await Q.textContent('[data-p="sp"]');assert.ok(spt.includes('치킨 5마리')&&spt.includes('피자')&&!spt.includes('광고'));
  assert.equal(await Q.$$eval('[data-p="sp"] .card:nth-child(1) .nxi',e=>e.length),2);assert.equal(await Q.$$eval('[data-p="sp"] .card:nth-child(2) .nxi',e=>e.length),1);
  await Q.fill('#spn','새후원');await Q.fill('#spc','전원');await Q.fill('#spb','음료');await Q.click('#spf button[type=submit]');
  await Q.waitForFunction(()=>[...window.__STORE.values()].some(v=>String(v.c||'').includes('#D1:')),null,{timeout:5000});t('후원 탭: 목록·신청 목록·신청 → inbox #D1');
  await Q.setViewportSize({width:390,height:844});for(const k of ['home','sch','teams','sp']){await Q.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),k);await Q.waitForTimeout(150);await Q.screenshot({path:path.join(OUT,'league-m-'+k+'.png'),fullPage:false});}
  const ov=await Q.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth+1);
  {await Q.setViewportSize({width:1280,height:900});await Q.evaluate(()=>localStorage.setItem('kgs-theme','dark'));await Q.reload();await Q.waitForFunction(()=>document.getElementById('lname').textContent!=='리그');
   await Q.evaluate(k=>document.querySelector('nav.lt [data-t="'+k+'"]').click(),'teams');await Q.click('[data-topen="all"]');await Q.screenshot({path:path.join(OUT,'league-dark.png'),fullPage:false});
   assert.equal(await Q.evaluate(()=>document.documentElement.dataset.theme),'dark');await Q.click('.ks-th');assert.equal(await Q.evaluate(()=>localStorage.getItem('kgs-theme')),'light');await Q.setViewportSize({width:390,height:844});t('어두운 화면·밝게 바꾸기');}assert.ok(!ov,'모바일 가로 넘침 없음');t('모바일 390px 가로 넘침 없음');
  // 운영진이 넣은 inbox 신청을 실제 gfPull 경로로 받는지(주인 화면 다시 열기)
  await Q.context().close();
  const S3=Object.assign({},store);delete S3['pub/league'];
  Object.keys(store).filter(k=>k.startsWith('inbox/')).forEach(k=>delete S3[k]);
  const lid=JSON.parse(store['league/cur'].j).id;
  const c2=Buffer.from(JSON.stringify({v:1,lg:lid,n:'폼신청',g:'폼신청#KR5',r1:'탑',r2:'',memo:'',at:Date.now()})).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  S3['inbox/x1']={c:'[리그 신청]\n#L1:'+c2,t:{__ts:Date.now()}};
  const P2=await page(br,B+'/index.html#league',U,S3,'admin2');
  // 가짜 저장소의 시각 표시 형식을 Timestamp 로
  await P2.waitForFunction(()=>{const d=window.__STORE.get('league/cur');return d&&JSON.parse(d.j).ps.some(p=>p.n==='폼신청');},null,{timeout:30000});t('접수함(gfPull) 경로로 #L1 신청 반영');
  await P2.context().close();
  /* 3) 기존 공개 화면(index.html, 로그인 안 함) */
  const O=await page(br,B+'/index.html',null,S,'public-index');await O.waitForTimeout(2500);assert.ok(await O.evaluate(()=>document.body.classList.contains('snap')));t('기존 공개 화면 열림');
  await O.screenshot({path:path.join(OUT,'public-index.png')});await O.context().close();
  /* 4) 공개 리그 사이트: 저장본 없을 때 */
  const Z=await page(br,B+'/league/',null,S,'league-empty');await Z.waitForSelector('.emp');assert.ok((await Z.textContent('.emp')).includes('없어요'));t('저장본 없을 때 안내');await Z.context().close();
  await br.close();srv.close();
  if(errs.length){console.log('\n콘솔 오류:\n'+errs.join('\n'));process.exit(1);}
  console.log('\n모두 통과:',ok,'· 콘솔 오류 0');})().catch(e=>{console.error(e);console.log('콘솔 오류:',errs);process.exit(1);});
