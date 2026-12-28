/* 내 정보(lol-me): 한 번 저장하면 신청·토토·칭호·팀뽑기·사과게임·건의에 채워지는지, 옛 저장값 옮기기, 틀린 태그, 지우기.
   python3 tests/site/live.py && node tests/site/run.js tests/site/me.js --live */
const assert=require('assert'),fs=require('fs'),path=require('path');
module.exports=async({page,ctx,out})=>{const U='http://kgs.test/',H=fs.readFileSync(path.join(__dirname,'out/index-live.html'),'utf8'),D=JSON.parse(fs.readFileSync(path.join(__dirname,'out/live.json'),'utf8'));
 const tag=p=>String(p[8]||'').split('#')[1]||'',T=D.tt&&D.tt.t||{},Q=D.bp.filter(tag),A=Q.find(p=>(T[p[0]]||[]).length)||Q[0],R=Q.filter(p=>p!==A),B=R[10],now=Date.now(),o=JSON.parse(JSON.stringify(D));
 o.su=Object.assign({},o.su,{open:true});o.rooms=[{id:'q1',n:'시험',t:now-6e5,mode:1,pick:{L:[0,1,2,3,4].map(i=>[R[i][0],0,0,20,R[i+5][0],0,0,20]),s:[100,100],ch:[],nm:[]}}];o.to=Object.assign({g:1000,lb:[]},o.to,{r:{q1:{dl:now+36e5,b:0,nb:0}}});
 const k='const SNAP=(()=>{const F=',i=H.indexOf(k)+k.length,tail=JSON.stringify(D).slice(-60).replace(/</g,'\\u003c'),e=H.indexOf(tail,i);assert(e>i);const html=H.slice(0,i)+JSON.stringify(o).replace(/</g,'\\u003c')+H.slice(e+tail.length);
 await ctx.route(u=>u.origin==='http://kgs.test'&&u.pathname==='/',r=>r.fulfill({contentType:'text/html; charset=utf-8',body:html}));
 const open=async ls=>{await page.goto(U);await page.evaluate(s=>{localStorage.clear();Object.keys(s).forEach(k=>localStorage.setItem(k,JSON.stringify(s[k])));},ls||{});await page.goto(U);await page.waitForSelector('.mebtn');await page.waitForSelector('.stabs [data-st="room"]');};
 const lab=()=>page.textContent('.mebtn span'),me=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('lol-me')||'null')),toto=()=>page.evaluate(()=>[document.querySelector('[data-ton]').value,document.querySelector('[data-totag]').value]);
 // 저장 전: 비어 있음, 틀린 태그는 저장 안 됨
 await open();assert.equal(await lab(),'내 정보');assert.deepEqual(await toto(),['','']);
 await page.click('.mebtn');await page.selectOption('[data-men]',A[0]);await page.fill('[data-met]','틀림9');await page.click('[data-mes]');assert.match(await page.textContent('.medlg .pmsg'),/달라요/);assert.equal(await me(),null);
 await page.screenshot({path:out+'/me-dlg.png'});
 // 저장: 열려 있던 칸에 바로, 새로고침 뒤에도
 await page.fill('[data-met]','#'+tag(A));await page.click('[data-mes]');assert.equal(await page.locator('.medlg').count(),0);
 for(let n=0;n<2;n++){assert.equal(await lab(),A[0]+' 님');assert.deepEqual(await toto(),[A[0],tag(A)]);assert.match(await page.textContent('[data-tobal]'),/보유/);assert.equal(await page.inputValue('#sgnm'),A[0]);assert.equal(await page.inputValue('#myq'),A[0]);await page.reload();await page.waitForSelector('.mebtn');await page.waitForSelector('#sgnm',{state:'attached'});}
 // 신청
 await page.click('.stabs [data-st="su"]');await page.click('[data-suopen]');assert.equal(await page.inputValue('[data-sf="pick"]'),A[0]);assert.equal(await page.evaluate(()=>document.querySelector('#hxsu .hx-sup')._F.pick.n),A[0]);
 // 칭호·사과게임·팀뽑기
 if((T[A[0]]||[]).length){await page.click('.stabs [data-st="me"]');await page.locator('[data-ttsel]').first().click();assert.equal(await page.inputValue('[data-tttag]'),tag(A));}
 await page.evaluate(()=>{AP.sc=0;AP.sd=1;AP.mv=[];apCheck=()=>'';apEnd();});assert.deepEqual(await page.evaluate(()=>[apn.value,apg.value]),[A[0],tag(A)]);
 assert.deepEqual(await page.evaluate(([a,b])=>{DRP={a,b};const r=[drMe()];drMeSet({n:b,tag:''});r.push(drMe());localStorage.removeItem('lol-drme');DRP=null;return r;},[A[0],B[0]]),[{n:A[0],tag:tag(A)},{n:B[0],tag:''}]);
 // 토토: 다른 이름을 고르면 내 태그가 빠지고, 보내도 내 정보는 그대로
 await page.click('.stabs [data-st="room"]');await page.click('[data-ri="toto"]');await page.selectOption('[data-ton]',B[0]);if(tag(A).toLowerCase()!==tag(B).toLowerCase())assert.equal((await toto())[1],'');await page.selectOption('[data-ton]',A[0]);assert.equal((await toto())[1],tag(A));
 await page.evaluate(([n,t])=>meLearn(n,t),[B[0],tag(B)]);assert.equal((await me()).n,A[0]);
 // 토토 보내기: 채워진 그대로 #B1 에 이름·태그가 들어감
 await page.click('[data-tos="b"]');await page.fill('[data-top]','100');
 const b1=await page.evaluate(()=>b64d(document.querySelector('[data-tosend]').href.split('d=')[1]&&decodeURIComponent(document.querySelector('[data-tosend]').href.split('d=')[1]).split('#B1:')[1]));assert.equal(b1.n,A[0]);assert.equal(b1.tag,tag(A));
 // 화면 너비
 for(const [w,dark] of [[1200,0],[360,0],[320,0],[360,1]]){await page.setViewportSize({width:w,height:800});await page.evaluate(d=>document.documentElement.classList.toggle('pdark',!!d),dark);await page.evaluate(()=>scrollTo(0,0));await page.waitForTimeout(300);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'가로 넘침 '+w);assert(await page.evaluate(()=>{const h=document.querySelector('header.top>h1'),r=document.createRange();r.selectNodeContents(h);const a=r.getBoundingClientRect();return a.height<45&&a.right<=document.querySelector('header.top>.pgrp').getBoundingClientRect().left;}),'제목이 깨짐 '+w);await page.screenshot({path:out+'/me-'+w+(dark?'-dark':'')+'.png'});}
 await page.click('.mebtn');await page.screenshot({path:out+'/me-dlg-360.png'});
 // 지우기
 await page.click('[data-mex]');assert.equal(await me(),null);assert.equal(await lab(),'내 정보');assert.deepEqual(await toto(),['','']);assert.equal(await page.inputValue('#sgnm'),'');
 await page.setViewportSize({width:1200,height:800});
 // 옛 저장값 옮기기(사과게임·팀뽑기), 태그가 틀리면 안 옮김, 명단에서 빠진 사람은 무시
 await open({'lol-apple':{n:A[0],g:tag(A),best:50}});assert.equal(await lab(),A[0]+' 님');await page.click('.mebtn');await page.click('[data-mex]');assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('lol-apple'))),{best:50});await page.reload();await page.waitForSelector('.mebtn');assert.equal(await lab(),'내 정보');
 await open({'lol-drme':{n:B[0],tag:tag(B)}});assert.equal(await lab(),B[0]+' 님');
 await open({'lol-apple':{n:A[0],g:'틀림9'}});assert.equal(await lab(),'내 정보');await open({'lol-me':{n:'없는사람',tag:'X'}});assert.equal(await lab(),'내 정보');
 // 저장 없이 직접 보내면 그때 기억
 await page.evaluate(([n,t])=>meLearn(n,t),[A[0],tag(A)]);assert.equal(await lab(),A[0]+' 님');
 console.log('내 정보 OK');};
