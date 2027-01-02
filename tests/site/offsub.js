/* 팀 화면 “오프” 표시: 부라인 자리는 오프로 안 보이고, 주·부 라인이 아닌 자리만 오프. 점수(감점)·오프 인원 계산은 그대로.
   운영진(후보 카드·확정 표·저장되는 pick.L·외전 목록): node tests/site/run.js tests/site/offsub.js
   공개 이번 내전 팀(예전에 부라인도 오프로 저장된 방 포함): python3 tests/site/live.py && node tests/site/run.js tests/site/offsub.js --live */
const assert=require('assert');
module.exports=async({page,errs})=>{
 if(process.argv.includes('--live')){await page.goto('http://kgs.test/');await page.waitForFunction(()=>typeof SNAPMODE!=='undefined'&&SNAPMODE&&SNAP&&SNAP.bp,null,{timeout:20000});
  const r=await page.evaluate(()=>{const P=bdPool(),R=['TOP','JUNGLE','MIDDLE','BOTTOM','UTILITY'];
    const sub=P.find(p=>!anyLane(p.r)&&roles(p.r).length>=2),mainOnly=P.find(p=>p!==sub&&!anyLane(p.r)&&roles(p.r).length===1);
    const Ls=R.indexOf(roles(sub.r)[1]),Lo=[0,1,2,3,4].find(L=>L!==Ls&&!roles(mainOnly.r).includes(R[L]));
    const others=P.filter(p=>p!==sub&&p!==mainOnly).slice(0,8).map(p=>p.n);
    const L=[0,1,2,3,4].map(i=>[others[i],0,0,50,others[i+4]||'',0,0,50]);L[Ls][0]=sub.n;L[Ls][1]=1;L[Lo][4]=mainOnly.n;L[Lo][5]=1;
    const d=document.createElement('div');d.innerHTML=hxView({L,s:[250,250],ch:[]},'');
    const tag=n=>{const e=[...d.querySelectorAll('.hx-p')].find(x=>x.querySelector('.hx-nm b').textContent===n);return e?[...e.querySelectorAll('.hx-nm i')].map(i=>i.textContent):null;};
    return {sub:[sub.n,sub.r,Ls],main:[mainOnly.n,mainOnly.r,Lo],subTags:tag(sub.n),offTags:tag(mainOnly.n)};});
  assert(r.subTags&&!r.subTags.includes('오프'),'부라인은 오프 아님 '+JSON.stringify(r));assert(r.offTags&&r.offTags.includes('오프'),'진짜 오프는 표시 '+JSON.stringify(r));
  console.log('공개 팀 화면 오프 표시 OK',JSON.stringify(r.sub),JSON.stringify(r.main));return;}
 const N=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오'],R=['미드|탑','정글','미드','원딜|서폿','서폿','탑','정글|미드','미드','원딜','서폿'],J=o=>({j:JSON.stringify(o),u:1}),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}};
 N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:R[i],c:'일반'});});
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);await page.goto('http://kgs.test/');
 await page.waitForFunction(()=>typeof pool!=='undefined'&&pool.length===10);
 const r=await page.evaluate(()=>{document.getElementById('demo').click();const {P}=buildP(),g=n=>P.find(p=>p.name===n);const a=g('가람'),d=g('라온'),m=g('마루');
   const sh=(p,L)=>nm(p,L).includes('>오프<');
   return {aOff:a.off,aSub:a.sub,top:[sh(a,0),offOnly(a,0)],jg:[sh(a,1),offOnly(a,1)],mid:sh(a,2),sup:[sh(d,4),offOnly(d,4)],mTop:sh(m,0),
     /* 점수: 부라인 감점은 그대로(주라인보다 낮고, 오프보다 높거나 같음) */ sc:[a.S[2],a.S[0],a.S[1]],
     /* 확정 표(예전 기록: 부라인도 1로 저장됨) */ cv:(()=>{const c={L:[['가람',1,0,50,'바다',0,0,50],['나래',0,0,50,'가람',1,0,50],['다온',0,0,50,'사랑',0,0,50],['라온',0,0,50,'아라',1,0,50],['마루',0,0,50,'차오',0,0,50]],s:[250,250],ch:[],nm:[]};const h=document.createElement('div');h.innerHTML=candView(c,-1);return [...h.querySelectorAll('tbody tr')].map(tr=>[...tr.querySelectorAll('td.b:not(.n),td.r:not(.n)')].map(td=>td.textContent));})()};});
 assert.deepEqual(r.aOff,[true,true,false,true,true]);assert.deepEqual(r.aSub,[true,false,false,false,false]);
 assert.deepEqual(r.top,[false,false],'가람 탑(부) → 오프 표시 없음');assert.deepEqual(r.jg,[true,true],'가람 정글 → 오프');assert.equal(r.mid,false);
 assert.deepEqual(r.sup,[false,false],'라온 서폿(부)');assert.equal(r.mTop,true,'마루(서폿만) 탑 → 오프');
 assert(r.sc[0]>r.sc[1]&&r.sc[1]>=r.sc[2],'점수 감점 그대로 '+r.sc);
 // 확정 표: 가람 탑(부, 예전처럼 1로 저장)·가람 정글(오프)·바다 탑(주)·아라 원딜(미드만 → 오프)
 const cell=(row,side)=>r.cv[row][side];assert(!cell(0,0).includes('오프'),'가람 탑 부라인 '+cell(0,0));assert(cell(1,1).includes('오프'),'가람 정글 '+cell(1,1));assert(!cell(0,1).includes('오프'),'바다 탑 주라인 '+cell(0,1));assert(cell(3,1).includes('오프'),'아라 원딜 '+cell(3,1));
 // 팀 짜기 → 후보 카드 글, 저장될 pick.L
 await page.evaluate(()=>document.getElementById('go').click());await page.waitForSelector('#out .cand',{state:'attached'});const t=await page.textContent('#out');
 assert(t.includes('주라인 아닌 사람')&&!t.includes('오프포지션'),'밸런스 체크 이름');
 const pk=await page.evaluate(()=>{const P=last.P;return last.picks.map(k=>candData(k,P).L.flatMap((x,L)=>[[x[0],L,x[1]],[x[4],L,x[5]]])).flat().filter(x=>x[2]).map(x=>x[0]+':'+x[1]);});
 const bad=pk.filter(s=>{const [n,L]=s.split(':');const rr=R[N.indexOf(n)].split('|'),K=['탑','정글','미드','원딜','서폿'][+L];return rr.includes(K);});assert.deepEqual(bad,[],'저장되는 오프는 주·부 라인이 아닌 자리만');
 console.log('운영진 오프 표시 OK · 저장 오프',pk.length,'칸');};
