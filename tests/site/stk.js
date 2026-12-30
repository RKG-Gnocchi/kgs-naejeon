/* 연승·연패 보정: 최종 승패로 5연승·5연패부터(다전제는 하나, '내 점수'의 지금 N연패 중과 같음), 점수는 그대로 두고 맨 앞 후보만 바꿈.
   고른 후보를 손 계산(모든 후보 중 체크 같고 차이 3.3 미만에서 가장 맞는 것)과 비교, 운영진 카드·저장된 후보·공개 보드 글, 칼바람·랜덤 제외.
   node tests/site/run.js tests/site/stk.js */
const assert=require('assert');
const N=['새벽기사','모닥불','유리검','은방패','달빛수호','붉은망토','철갑토끼','바람개비','느린화살','별사탕','가온','나래','다솜','라온','마루','바다','사랑','아라','자람','하늘'],TI=['다이아2','플래티넘1','에메랄드3','골드1','플래티넘4','에메랄드1','골드3','다이아4','실버1','플래티넘2'];
module.exports=async({page,ctx,errs,out})=>{const U='http://kgs.test/',J=o=>({j:JSON.stringify(o),u:1}),F={'cfg/roles':{owner:['o@x.com'],editors:[]}},t0=Date.now()-20*864e5;
 N.forEach((n,i)=>{F['pool/p'+i]=J({n,t:TI[i%10],r:['탑','정글','미드','원딜','서폿'][i%5]+'|'+['정글','미드','원딜','서폿','탑'][i%5],c:'일반',a:''});});
 /* L0(새벽기사)은 다섯 번 내리 지고 W5(붉은망토)는 다섯 번 내리 이김. 세 번째는 3판 2선승(2:1)이라 한 번으로 셈. 모닥불은 4연패 */
 const O=N.filter((n,i)=>![0,1,5].includes(i));let g=0,o=0;const nx=k=>Array.from({length:k},()=>O[o++%O.length]),add=(w,l,m,room,h)=>{F['games/g'+String(g).padStart(2,'0')]=J({w,l,t:t0+g*36e5*(h||12),k:.1,m:m||1,...(room?{room}:{})});g++;};
 add([N[0],N[1],...nx(3)],[N[5],...nx(4)]);
 for(let i=0;i<5;i++){const w=[N[5],...nx(4)],l=[N[0],...(i?[N[1],...nx(3)]:nx(4))];if(i===2){add(w,l,3,'r1');add(l,w,3,'r1');add(w,l,3,'r1');}else add(w,l);}
 const own=await ctx.newPage();own.on('pageerror',e=>errs.push('운영진 '+e.message));await own.addInitScript(f=>{window.__FAKEUSER={uid:'u1',email:'o@x.com',displayName:'O'};if(!localStorage.getItem('fakefs'))localStorage.setItem('fakefs',f);},JSON.stringify(F));
 await own.goto(U);await own.waitForFunction(n=>typeof OWNER!=='undefined'&&OWNER&&games.length===n&&pool.length===20,g,{timeout:15000});
 assert.deepEqual(await own.evaluate(()=>stkMap()),{[N[0]]:-5,[N[5]]:5},'5번부터, 4연패는 아직');
 const T=[N[0],N[5],...O.slice(0,8)];await own.evaluate(T=>{RM=null;rows=T.map(n=>({n,t:'',r:'',c:'일반',a:''}));draw();},T);
 /* 점수는 그대로, 팀 고르기만 손 계산과 같음. 점수를 여러 모양으로 바꿔 가며 */
 const R=await own.evaluate(()=>{const {P,errs}=buildP(),S0=P.map(p=>p.S.slice()),ST0=P.map(p=>p.stk),key=k=>[k.a,k.b,k.pa,k.pb].join('|'),out={errs,stk:ST0,same:0,moved:0,bad:[],S:true};P.forEach(p=>{p.stk=0;});out.S=JSON.stringify(P.map(p=>p.S))===JSON.stringify(S0);let sd=7;const rnd=()=>{sd=(sd*1103515245+12345)%2147483648;return (Math.floor(sd/65536)%1000)/1000;};
  for(let q=0;q<14;q++){P.forEach((p,i)=>{p.S=S0[i].map(v=>r1(v+(q?(rnd()-.5)*(q%2?6:14):0)));p.stk=0;});const A=balance(P,300),W=q%4===3?ST0.map((v,i)=>i===4?-7:v):ST0;P.forEach((p,i)=>{p.stk=W[i];});const B=balance(P,300);
   const v=k=>{const d=k.a.reduce((s,p,j)=>s+P[p].S[k.pa[j]],0)-k.b.reduce((s,p,j)=>s+P[p].S[k.pb[j]],0)+Math.max(0,...k.a.map(i=>P[i].odv||0))-Math.max(0,...k.b.map(i=>P[i].odv||0));return [Math.abs(d),W.reduce((s,w,i)=>w?s+(k.a.includes(i)?d:-d)*(w<0?1:-1):s,0)];};
   const Q=A.filter(k=>k.f<=A[0].f&&v(k)[0]<3.3),mx=Math.max(v(A[0])[1],...Q.map(k=>v(k)[1]));if(Math.abs(v(B[0])[1]-mx)>1e-6)bad('가장 맞는 후보가 아님');if(B[0].f!==A[0].f)bad('체크가 나빠짐');
   if(key(B[0])===key(A[0])){out.same++;if(B[0].sk||A.map(key).join()!==B.map(key).join())bad('안 바뀌었는데 표시');}else{out.moved++;if(!B[0].sk||v(B[0])[0]>=3.3)bad('차이 '+v(B[0])[0]);if(key(B[1])!==key(A[0]))bad('원래 1등이 2번이 아님');if(A.map(key).sort().join()!==B.map(key).sort().join())bad('후보가 빠짐');}
   function bad(t){out.bad.push([q,t]);}}
  return out;});
 assert.deepEqual([R.errs,R.bad,R.S],[[],[],true]);assert.deepEqual(R.stk,[-5,5,0,0,0,0,0,0,0,0]);assert(R.moved>=8,'바뀐 경우 '+R.moved);
 /* 화면: 후보마다 누구 팀이 얼마나 앞서는지, 맨 앞에 뒀으면 그 말도 */
 const C=await own.evaluate(()=>{document.getElementById('go').click();const line=e=>[...e.querySelectorAll('.hcl')].map(x=>x.innerText||x.textContent).find(t=>/연승·연패 보정/.test(t))||'';const D=last.picks.map(k=>candData(k,last.P)),d=document.createElement('div');d.innerHTML=candView(D[0],0);return {n:last.picks.length,card:[...document.querySelectorAll('#out .cand')].map(line),sk:D.map(x=>x.sk),view:line(d),s:D.map(x=>[x.s,x.L.map(l=>[l[0],l[4]])]),flag:!!last.picks[0].sk};});
 assert.equal(C.card.length,C.n);C.s.forEach(([s,L],i)=>{const d=+(s[0]-s[1]).toFixed(1),A=L.map(l=>l[0]),lead=n=>(A.includes(n)?1:-1)*d,x=lead(N[0]),y=lead(N[5]);assert(C.card[i].includes(C.sk[i]),C.card[i]);const f=(n,t,v)=>v?new RegExp(n+'\\('+t+'\\)[^·]*팀이 '+Math.abs(v).toFixed(1)+'점 '+(v>0?'앞섬':'뒤짐')):/차이 없음/;assert.match(C.sk[i],f(N[0],'5연패',x));assert.match(C.sk[i],f(N[5],'5연승',y));});
 assert(C.view.includes(C.sk[0]));assert.equal(/맨 앞에 뒀어요/.test(C.sk[0]),C.flag);assert(C.flag&&!C.sk.slice(1).some(t=>/맨 앞에/.test(t)));
 await own.evaluate(()=>{const e=document.querySelector('#out .cand');let p=e;while(p=p.parentElement){p.hidden=false;if(getComputedStyle(p).display==='none')p.style.display='block';}});for(const w of [1200,390]){await own.setViewportSize({width:w,height:900});await own.locator('#out .cand').first().screenshot({path:out+'/stk-staff-'+w+'.png'});}
 /* 랜덤 팀·칼바람 방에는 없음 */
 assert.deepEqual(await own.evaluate(()=>{document.getElementById('gor').click();const a=/연승·연패 보정/.test(document.getElementById('out').textContent),b='sk' in candData(last.picks[0],last.P);RM={id:'x',map:'aram'};const c=buildP().P.map(p=>p.stk).some(Boolean);RM=null;return [a,b,c];}),[false,false,false]);
 const pub=await own.evaluate(async()=>({rel:await relPack(),bp:bpSnap(),hx:hxSnap(),mp:null}));
 /* 한 번 이기면 바로 끝 */
 assert.deepEqual(await own.evaluate(n=>{const G=games;games=G.concat({w:[n,'a','b','c','d'],l:['e','f','g','h','i'],t:Date.now(),m:1});const m=stkMap()[n];games=G;return [m===undefined,stkMap()[n]];},N[0]),[true,-5]);await own.close();
 /* 공개 보드: 전적을 다 읽은 뒤 계산, 1안은 보정·2안은 균형만 본 팀, '내 점수'와 같은 연승·연패 */
 await page.goto(U);await page.evaluate(()=>localStorage.clear());const SN=await page.evaluate(()=>SNAP);await ctx.route(/firestore\.googleapis\.com.*pub\/snap/,q=>q.fulfill({contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({fields:{j:{stringValue:JSON.stringify({...SN,...pub,rooms:[],su:[],cls:null})}}})}));
 await page.evaluate(()=>localStorage.removeItem('lol-snap'));await page.goto('about:blank');await page.goto(U+'?tab=bd');await page.waitForFunction(n=>typeof bdFind==='function'&&bdFind(n)&&document.querySelector('#bdnames button'),N[0]);
 const B=await page.evaluate(async T=>{BD.ppl=[];T.forEach(n=>bdAdd({n}));bdDraw();MYREL=null;MYRELP=null;bdAuto();while(BD.busy)await new Promise(r=>setTimeout(r,20));const C=bdCs(),P=BD.ppl.map(p=>C[p.n]),nm=k=>{const o=t=>{const a=[];k[t].forEach((p,j)=>{a[k['p'+t][j]]=P[p].name;});return a.join();};return o('a')+'/'+o('b');},c=BD.cand.map(k=>k.a.join()+'/'+k.b.join()),pure=nm(balance(P)[0]);P.forEach(p=>{p.stk=stkB(p.name);});const fix=balance(P)[0];const now=T.map(n=>{const X=myStats(MYREL,n);return X.now>=5?(X.R[X.R.length-1]?X.now:-X.now):0;});return {msg:document.querySelector('#bdteam').innerText,c,pure,fix:nm(fix),sk:!!fix.sk,stk:T.map(stkB),now};},T);
 assert.deepEqual(B.stk,[-5,5,0,0,0,0,0,0,0,0]);assert.deepEqual(B.now,B.stk,'내 점수와 같음');assert.equal(B.c[0],B.fix);assert(B.sk);assert.equal(B.c[1],B.pure);assert.equal(new Set(B.c).size,3);assert.match(B.msg,/연승·연패 보정: .*새벽기사\(5연패\).* 균형만 보면 2안이에요\./);
 for(const w of [1200,360]){await page.setViewportSize({width:w,height:900});await page.waitForTimeout(150);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));const h=await page.locator('.bd-cands button').evaluateAll(a=>a.map(e=>e.offsetHeight));assert.equal(new Set(h).size,1,'단추 높이 '+h);await page.locator('#bdteam').screenshot({path:out+'/stk-bd-'+w+'.png'});}
 /* 연승·연패가 없으면 예전 그대로, 글도 없음 */
 const Z=await page.evaluate(async T=>{BD.ppl=[];T.forEach(n=>bdAdd({n}));bdAuto();while(BD.busy)await new Promise(r=>setTimeout(r,20));const C=bdCs(),P=BD.ppl.map(p=>C[p.n]),k=balance(P)[0],a=[];k.a.forEach((p,j)=>{a[k.pa[j]]=P[p].name;});return [BD.msg,BD.cand[0].a.join()===a.join()];},[...O.slice(0,10)]);assert.deepEqual(Z,['',true]);
 /* 규칙에 적힌 숫자가 코드와 같음 */
 const K=await page.evaluate(()=>{const b=[...document.querySelectorAll('.rules .rbox')].filter(x=>/^연승·연패 보정/.test((x.querySelector('h3')||x).textContent.trim()));return [b.length,b.every(x=>x.textContent.includes(STKN+'연패 이상')&&x.textContent.includes(STKN+'연승 이상')&&x.textContent.includes(HC[0][0]+'점 미만'))];});assert(K[0]>=1&&K[1],'규칙 '+K);
 console.log('연승·연패 보정 OK · 바뀐 경우',R.moved,'그대로',R.same);};
