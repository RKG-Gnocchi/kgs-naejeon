/* 최종 빌드·룬: 운영진 경기(리플 통계 st) → 저장본(relPack) → 공개 화면(기록실 전적·챔피언, 내 점수)까지 이어서 확인.
   node tests/site/run.js tests/site/build.js */
const assert=require('assert');
/* 라인별 챔피언·빌드 [챔피언,아이템 6,장신구,라인 퀘스트 칸,주문,룬 6] */
const X={w:[['Jax','잭스',[3078,6610,3047,3053,6333,0],3340,0,[4,12],[8010,9111,9105,8299,8473,8242]],['Vi','바이',[6692,3071,3111,3053,3026,0],3364,0,[11,4],[8010,9111,9104,8014,8233,8236]],['Sylas','사일러스',[3152,3100,3020,3157,4645,0],3340,0,[4,14],[8010,8009,9105,8299,8473,8242]],['Jhin','진',[3142,6676,3031,3094,3036,3072],3340,3009,[4,7],[8021,8009,9103,8014,8233,8236]],['Seraphine','세라핀',[3870,6620,6617,3158,3107,0],3364,0,[4,3],[8214,8226,8210,8237,8345,8347]]],
 l:[['Jayce','제이스',[3004,3142,3161,3158,0,0],3340,0,[4,12],[8369,8304,8345,8410,8233,8237]],['Sejuani','세주아니',[6665,3075,3047,1028,0,0],3364,0,[11,4],[8439,8401,8429,8451,9111,9105]],['Orianna','오리아나',[6655,4645,3020,3157,0,0],3340,0,[4,14],[8229,8226,8210,8237,8345,8347]],['Ezreal','이즈리얼',[3078,3042,6694,3161,0,0],3340,3158,[4,21],[8005,8009,9103,8017,8304,8345]],['Leona','레오나',[3869,3190,3111,3050,0,0],3364,0,[4,14],[8439,8463,8473,8242,8306,8347]]]};
const W=['새벽기사','모닥불','유리검','은방패','달빛수호'],L=['붉은망토','철갑토끼','바람개비','느린화살','별<u>사탕'],KW=[[8,4,6],[5,3,14],[9,2,9],[7,3,11],[1,4,21]],KL=[[4,6,3],[2,5,9],[4,6,6],[5,5,5],[1,8,11]];
const st=(b,k,i,win,o)=>{const s={SKIN:b[0],TEAM:win?'100':'200',WIN:win?'Win':'Fail',CHAMPIONS_KILLED:k[0],NUM_DEATHS:k[1],ASSISTS:k[2],LEVEL:17-i,GOLD_EARNED:14320-i*700,MINIONS_KILLED:200-i*20,NEUTRAL_MINIONS_KILLED:14,TOTAL_DAMAGE_DEALT_TO_CHAMPIONS:(win?28000:21000)-i*3100,VISION_SCORE:20+i*9,VISION_WARDS_BOUGHT_IN_GAME:1+i,TURRETS_KILLED:win?2:0,DRAGON_KILLS:i===1?(win?3:1):0,BARON_KILLS:i===1&&win?1:0,HORDE_KILLS:0,RIFT_HERALD_KILLS:0,BARRACKS_KILLED:0,ITEMS_PURCHASED:20};
  b[2].concat(b[3]).forEach((x,j)=>{s['ITEM'+j]=x;});b[6].forEach((x,j)=>{s['PERK'+j]=x;});[5008,5008,5001].forEach((x,j)=>{s['STAT_PERK_'+j]=x;});
  if(o!=='old')s.ROLE_BOUND_ITEM=b[4];if(o==='alt'){s.SUMMONER_SPELL1=String(b[5][0]);s.SUMMONER_SPELL2=String(b[5][1]);}else{s.SUMMONER_SPELL_1=b[5][0];s.SUMMONER_SPELL_2=b[5][1];}return s;};
const game=(t,flip,o,x)=>{const g={w:flip?L:W,l:flip?W:L,t,k:0.1,m:1,pc:{},kda:{},...x};g.ln={w:g.w,l:g.l};
  W.forEach((n,i)=>{g.pc[n]=X.w[i][1];g.kda[n]=(flip?KL:KW)[i].join('/');});L.forEach((n,i)=>{g.pc[n]=X.l[i][1];g.kda[n]=(flip?KW:KL)[i].join('/');});
  if(o!=='none'){g.st={};W.forEach((n,i)=>{g.st[n]=st(X.w[i],(flip?KL:KW)[i],i,!flip,o);});L.forEach((n,i)=>{g.st[n]=st(X.l[i],(flip?KW:KL)[i],i,flip,o);});g.meta={gameLength:1860000};}return g;};
module.exports=async({page,ctx,errs,tab,out})=>{const T=Date.UTC(2026,11,27,12),D=864e5,J=o=>({j:JSON.stringify(o),u:1}),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 W.concat(L).forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'에메랄드2',r:['탑','정글','미드','원딜','서폿'][i%5],c:'일반',a:'',g:n+'#KR1'});});
 const GS={a0:game(T-39*D,false,'none'),a1:game(T-36*D,true,'old'),b1:game(T,false,'',{m:3,room:'r1'}),b2:game(T+36e5,false,'alt',{m:3,room:'r1'})};Object.entries(GS).forEach(([k,g])=>{fs['games/'+k]=J(g);});
 /* 1) 운영진: 세부 내역 표 + 저장본 만들기 */
 const own=await ctx.newPage();own.on('pageerror',e=>errs.push('운영진 '+e.message));await own.addInitScript(f=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};if(!localStorage.getItem('fakefs'))localStorage.setItem('fakefs',f);},JSON.stringify(fs));
 await own.setViewportSize({width:1280,height:900});await own.goto('http://kgs.test/');await own.waitForFunction(()=>typeof relPack==='function'&&!SNAPMODE&&games.length===4&&pool.length===10,null,{timeout:15000});
 const R=await own.evaluate(async()=>({rel:await relPack(),bp:bpSnap(),D:relData()}));
 const by=R.D.games;assert.equal(by.length,4);assert.ok(!by[0].b,'리플 없는 경기엔 칸이 없음');assert.equal(by[1].b.length,10);assert.equal(by[1].len,31);
 assert.deepEqual(by[2].b[3],[14,[3142,6676,3031,3094,3036,3072,3340],3009,[4,7],[8021,8009,9103,8014,8233,8236],[5008,5008,5001],12220,154,18700,47,4],'원딜 칸(라인 퀘스트 칸 = 신발)');
 assert.equal(by[1].b[0][2],null,'라인 퀘스트 항목이 없는 예전 리플은 null');assert.deepEqual(by[3].b[0][3],[4,12],'주문 항목 이름이 달라도 읽음');assert.deepEqual(by[2].ob,[[10,0,3,1,0,0],[0,0,1,0,0,0]]);
 await own.evaluate(()=>{document.querySelectorAll('[data-gsid]').forEach(d=>{let p=d;while(p=p.parentElement){if(p.tagName==='DETAILS')p.open=true;}});});
 await own.evaluate(()=>{const g=games.find(x=>x.id==='b1');const b=document.createElement('div');b.id='bxt';b.innerHTML=gStat(g);document.body.appendChild(b);b.querySelector('details').open=true;});
 await own.waitForSelector('#bxt .bx-i[data-n="광전사의 군화"],#bxt .bx-i[data-n="라인 퀘스트 · 신속의 장화"]',{state:'attached'});
 const ths=await own.$$eval('#bxt table',a=>a.map(t=>[...t.querySelectorAll('th')].slice(0,5).map(x=>x.textContent).join('|')));assert.ok(ths.includes('선수|챔피언|K/D/A|룬|최종 빌드'),ths.join(' / '));
 await (await own.$('#bxt')).screenshot({path:out+'/bx-staff.png'});await own.close();
 /* 2) 공개 화면: 방금 만든 저장본으로 */
 let F=null;await page.goto('http://kgs.test/');F=await page.evaluate(()=>SNAP);const snap=Object.assign({},F,{rel:R.rel,bp:R.bp});
 await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,r=>r.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:JSON.stringify(snap)}}})}));
 for(const [w,th] of [[1200,'light'],[390,'light'],[360,'dark'],[760,'dark']]){await page.setViewportSize({width:w,height:900});
  await page.evaluate(t=>{localStorage.setItem('kgs-theme',t);localStorage.setItem('lol-my','새벽기사');localStorage.removeItem('rel-mon');},th);
  const wide=async s=>{const v=await page.evaluate(()=>document.documentElement.scrollWidth);assert.ok(v<=w,'가로 넘침 '+s+' '+w+' → '+v);};
  /* 글자·그림이 옆 칸과 겹치지 않는지, 줄 밖으로 나가지 않는지 */
  const lap=(root,s)=>root.evaluate((el,s)=>{const bad=[];el.querySelectorAll('.bx-r,.bx-g,.bx-u').forEach((r,k)=>{const R=r.getBoundingClientRect(),V=[...r.children].filter(e=>e.offsetWidth).map(e=>{const B=[e,...e.querySelectorAll('.bx-i,b,strong,small')].filter(x=>x.offsetWidth&&getComputedStyle(x).overflow==='visible').map(x=>x.getBoundingClientRect());return {l:Math.min(...B.map(b=>b.left)),r:Math.max(...B.map(b=>b.right)),t:Math.min(...B.map(b=>b.top)),b:Math.max(...B.map(b=>b.bottom))};});
    V.forEach((a,i)=>{if(a.r>R.right+.5)bad.push(r.className+k+' 밖 '+i);V.slice(i+1).forEach((b,j)=>{if(a.l<b.r-.8&&b.l<a.r-.8&&a.t<b.b-.8&&b.t<a.b-.8)bad.push(r.className+k+' 겹침 '+i+'-'+(i+1+j)+' '+Math.round(Math.min(a.r,b.r)-Math.max(a.l,b.l))+'px');});});});return bad;},s).then(b=>assert.ok(!b.length,s+' '+w+': '+b.slice(0,12).join(' | ')));
  await page.goto('http://kgs.test/?tab=rel');const f=page.frameLocator('#relFrame');await f.locator('[data-tab="tl"]').click();
  assert.equal(await f.locator('.tlgo').count(),2,'빌드 단추(시리즈 1 + 단판 1)');assert.equal(await f.locator('.tlno').innerText(),'리플 기록 없음');
  await f.locator('.tlgo').first().click();await f.locator('.bx-w .bx-r').first().waitFor();assert.equal(await f.locator('.bx-r').count(),10);await f.locator('.bx-q[data-n="라인 퀘스트 · 신속의 장화"]').waitFor();
  assert.equal(await f.locator('.bx-sg [data-bxi]').count(),2);await lap(f.locator('#tlbox'),'전적');assert.equal(await f.locator('.bx-nm').last().evaluate(e=>e.firstChild.textContent),'별<u>사탕','이름은 글자 그대로');await wide('전적');await page.waitForTimeout(150);await page.screenshot({path:out+'/bx-tl-'+w+'.png',fullPage:true});
  await f.locator('.bx-r .bx-i[data-n="삼위일체"]').first().click();assert.equal(await f.locator('.bx-tip').innerText(),'삼위일체');
  await f.locator('[data-bxi="1"]').click();assert.equal(await f.locator('[data-bxi="1"]').getAttribute('aria-pressed'),'true');await f.locator('[data-bxv="r"]').click();assert.equal(await f.locator('.bx-u').count(),10);await lap(f.locator('#tlbox'),'룬');await page.waitForTimeout(100);await page.screenshot({path:out+'/bx-rune-'+w+'.png',fullPage:true});
  await f.locator('.tlgo').first().click();assert.equal(await f.locator('.bx-w').count(),0,'다시 누르면 접힘');
  await f.locator('.tlgo').nth(1).click();await f.locator('.bx-r').first().waitFor();assert.equal(await f.locator('.bx-q').count(),0,'라인 퀘스트 항목이 없는 리플은 칸도 없음');assert.equal(await f.locator('[data-bxi]').count(),0);
  /* 달을 골라도 그 경기의 빌드가 나오고, 누르기가 겹쳐 등록되지 않음 */
  await f.locator('#mons [data-mon$="-11"]').first().click();await f.locator('[data-tab="tl"]').click();await f.locator('.tlgo').first().waitFor();assert.equal(await f.locator('.tlgo').count(),1);await f.locator('.tlgo').click();await f.locator('.bx-r').first().waitFor();assert.equal(await f.locator('.bx-r .bx-nm').first().evaluate(e=>e.firstChild.textContent),'붉은망토');assert.equal(await f.locator('.bx-tip').count(),1);
  await f.locator('#mons [data-mon=""]').first().click();
  await f.locator('[data-tab="champ"]').click();const jh=f.locator('tr.lgr[data-lgc="진"]');await jh.locator('.nm').click();await f.locator('.lgd .bx-two').waitFor();
  assert.match(await f.locator('.lgd .bx-two').innerText(),/많이 든 룬\s*3판 중[\s\S]*기민한 발놀림[\s\S]*3판 2승/);assert.equal(await f.locator('.lgd .bx-i[data-n="무한의 대검"]').count(),1);
  const sh=await f.locator('.lgd .bx-sb').innerText();assert.match(sh,/신발\s*2판\s*100%/,'원딜 신발은 라인 퀘스트 칸에서 셈: '+sh);await wide('챔피언');await f.locator('.lgd').scrollIntoViewIfNeeded();await page.waitForTimeout(200);await page.screenshot({path:out+'/bx-ch-'+w+'.png'});
  await page.goto('http://kgs.test/?tab=me');const m=page.locator('[data-mxn]');await m.locator('.bx-two').waitFor();assert.equal(await m.locator('.bx-g').count(),4);assert.equal(await m.locator('button.bx-g').count(),3);assert.equal(await m.locator('.bx-g .bx-no').count(),1);
  assert.match(await m.locator('.mx-ch button').first().innerText(),/잭스[\s\S]*4판 · 75%/);await lap(m,'내 점수');{/* 라인 단추: 숫자가 길어도 단추 안에, 저장본에 지표(mp)가 없으면 안내만 */const q=await page.evaluate(()=>{const T=[...document.querySelectorAll('#myScore .mp-tabs button')],o=T.map(b=>b.querySelector('small').innerHTML);T.forEach(b=>{b.querySelector('small').innerHTML='<span>31판 45%</span> <span>14승 17패</span>';});const v=[T.length,T.filter(b=>{const r=b.getBoundingClientRect();return [...b.querySelectorAll('span')].some(s=>{const x=s.getBoundingClientRect();return x.left<r.left+1||x.right>r.right-1;});}).length,document.documentElement.scrollWidth-innerWidth];T.forEach((b,i)=>{b.querySelector('small').innerHTML=o[i];});return v;});assert(q[0]===5&&!q[1]&&q[2]<=0,'라인 단추 넘침 '+w+' '+q);assert.match(await page.locator('.mp').innerText(),/탑\s*4판 75%[\s·]*3승 1패[\s\S]*플레이 지표를 준비하고 있어요/);}assert.equal(await page.locator('.bx-nm u').count(),0);await wide('내 점수');
  await m.locator('button.bx-g .bx-kd').first().click();await m.locator('.bx-w .bx-r').first().waitFor();assert.equal(await m.locator('.bx-w .bx-r').count(),10);await lap(m,'내 점수 10명');await wide('내 점수 10명');await page.waitForTimeout(200);await m.screenshot({path:out+'/bx-me-'+w+'.png'});
  await m.locator('button.bx-g .bx-i[data-n]').first().click();assert.equal(await m.locator('.bx-w').count(),1,'그림을 누르면 접히지 않음');await m.locator('button.bx-g .bx-dt').first().click();assert.equal(await m.locator('.bx-w').count(),0);}
 console.log('최종 빌드·룬 OK · 저장본 rel',R.rel.length,'자');};
