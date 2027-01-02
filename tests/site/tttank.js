/* 칭호 74 “든든국밥”(희귀): 탱커 챔피언(챔피언 유형 분류 PSCL 에서 이름에 '탱커'가 든 유형, 라인 상관없이)으로 10판 이상. 9판은 없음, 분류를 고치면 따라감, 공개 저장본. node tests/site/run.js tests/site/tttank.js */
module.exports=async({page})=>{const assert=require('assert'),N=['가람','나래','다온','라온','마루','바다','사랑','아라','자람','차오'],J=o=>({j:JSON.stringify(o),u:1}),fs={'cfg/roles':{owner:['o@x.com'],editors:[]}},t0=Date.UTC(2026,11,1,12)-9*36e5;
 N.forEach((n,i)=>{fs['pool/p'+i]=J({n,t:'골드1',r:'탑',c:'일반'});});
 // 가람: 초가스 6 + 레오나(서폿 탱커·이니시) 4 = 10 / 나래: 말파이트 9 + 아리 5 / 다온: 문도 박사 5 + 뽀삐 5 = 10
 const pick=i=>({'가람':i<6?'초가스':i<10?'레오나':'가렌','나래':i<9?'말파이트':'아리','다온':i<5?'문도 박사':i<10?'뽀삐':'럭스','라온':'아리'});
 for(let i=0;i<14;i++)fs['games/g'+i]=J({w:N.slice(0,5),l:N.slice(5),t:t0+i*864e5,m:1,pc:pick(i)});
 await page.goto('http://kgs.test/');await page.evaluate(f=>{localStorage.clear();localStorage.setItem('fakefs',JSON.stringify(f));},fs);
 await page.addInitScript(()=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};});await page.goto('http://kgs.test/');
 await page.waitForFunction(()=>typeof ttGet==='function'&&!SNAPMODE&&OWNER&&games.length===14,null,{timeout:15000});
 const r=await page.evaluate(()=>{TTC=null;const f=n=>ttGet(n).filter(e=>e[0]===74).map(e=>e[1]);const S=ttSnap();
   const out={def:TTD[74],a:f('가람'),b:f('나래'),c:f('다온'),d:f('라온'),snap:(S.t['가람']||[]).some(e=>e[0]===74),cat:JSON.stringify(S.c||'').includes('든든국밥')};
   /* 주인이 분류에서 초가스를 탱커(탑·정글)에서 빼면 가람은 4판 → 없음 */const keep=JSON.stringify(PSCL);Object.values(PSCL).forEach(A=>A.forEach(x=>{x[1]=x[1].filter(c=>c!=='초가스');}));TTC=null;out.moved=f('가람');
   Object.assign(PSCL,JSON.parse(keep));TTC=null;out.back=f('가람');return out;});
 assert.deepEqual(r.def,['든든국밥',1,'탱커 챔피언으로 10판 이상 (챔피언 유형 분류의 탱커·탱커·이니시, 라인 상관없이)']);
 assert.deepEqual(r.a,['탱커 10판 · 초가스 6 · 레오나 4']);assert.deepEqual(r.b,[],'9판은 없음');assert.deepEqual(r.c,['탱커 10판 · 문도 박사 5 · 뽀삐 5']);assert.deepEqual(r.d,[]);
 assert(r.snap&&r.cat,'공개 저장본');assert.deepEqual(r.moved,[],'분류를 고치면 따라감');assert.equal(r.back.length,1);
 console.log('든든국밥 OK',r.a,r.c);};
