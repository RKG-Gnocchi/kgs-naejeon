/* 내 점수 칭호 카드: 밝은·어두운 화면 모두 글자 대비가 4.5 이상인지(모든 등급), '대표' 표시가 이름을 가리지 않는지.
   python3 tests/site/live.py && node tests/site/run.js tests/site/ttdark.js --live */
const assert=require('assert'),path=require('path'),fs=require('fs');
module.exports=async({ctx,page,out})=>{const J=JSON.parse(fs.readFileSync(path.join(out,'live.json'),'utf8')),nm=Object.entries(J.tt.t).sort((a,b)=>b[1].length-a[1].length)[0][0];
 await ctx.route(/firestore\.googleapis\.com/,r=>r.fulfill({status:404,body:''}));
 for(const th of ['dark','light'])for(const w of [1280,390]){await page.setViewportSize({width:w,height:900});await page.goto('http://kgs.test/tests/site/README.md');
  await page.evaluate(([t,n])=>{localStorage.clear();localStorage.setItem('kgs-theme',t);localStorage.setItem('lol-stab','me');localStorage.setItem('lol-my',n);},[th,nm]);
  await page.goto('http://kgs.test/');await page.waitForSelector('#myScore .tt-c');
  // 등급이 모두 나오게 더하고, 등급마다 하나씩 대표로 달아 봄
  const reps=await page.evaluate(n=>{const T=SNAP.tt,A=T.t[n];[0,1,2,3].forEach(g=>{if(!A.some(e=>e[0]!==99&&ttGr(e)===g))A.push([TTD.findIndex(d=>d[1]===g),'시험']);});if(!A.some(e=>e[0]===99))A.push([99,'시험','후원자',4]);
   return [0,1,2,3,4].map(g=>A.filter(e=>ttGr(e)===g).sort((a,b)=>ttName(b).length-ttName(a).length)[0]).filter(Boolean).map(ttKey);},nm);assert(reps.length>=5,'등급이 모자람');
  for(const k of reps){const r=await page.evaluate(([n,k])=>{SNAP.tt.r[n]=k;myDraw();document.querySelectorAll('.tt-lock').forEach(d=>{d.open=true;});
    const x=Object.assign(document.createElement('canvas'),{width:1,height:1}).getContext('2d',{willReadFrequently:true}),px=L=>{x.clearRect(0,0,1,1);L.forEach(c=>{x.fillStyle=c;x.fillRect(0,0,1,1);});return [...x.getImageData(0,0,1,1).data].slice(0,3);};
    const lum=c=>{const f=v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4;return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2]);},bad=[];
    document.querySelectorAll('.tt-c b,.tt-c small,.tt-c em,.tt-rb').forEach(e=>{if(!e.checkVisibility()||!e.textContent.trim())return;const st=[];for(let p=e;p;p=p.parentElement)st.unshift(getComputedStyle(p).backgroundColor);const bg=px(['#fff',...st]),a=lum(bg),b=lum(px(['rgb('+bg+')',getComputedStyle(e).color])),c=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);if(c<4.5)bad.push((e.closest('.tt-c')||e).className+' '+e.tagName+' '+c.toFixed(2));});
    const em=document.querySelector('.tt-c em'),t=em&&em.parentNode.querySelector('b'),R=document.createRange();let ov=null;if(t){R.selectNodeContents(t);const q=em.getBoundingClientRect();ov=[...R.getClientRects()].some(c=>c.right>q.left&&c.left<q.right&&c.bottom>q.top&&c.top<q.bottom);}
    return {bad:[...new Set(bad)],ov,name:t&&t.textContent};},[nm,k]);
   const at=th+' '+w+' '+r.name;assert.equal(r.ov,false,at+': 대표 표시가 이름을 가림');assert.deepEqual(r.bad,[],at+': 글자가 잘 안 보임');}
  await (await page.$('#myScore .tt')).screenshot({path:path.join(out,'tt-'+th+'-'+w+'.png')});}
 /* 받은 칭호 접기: 개수는 접어도 보이고, 새로고침·다른 이름에서도 접힌 채로, 다시 펴면 그대로 */
 const D=page.locator('#myScore .tt-my'),sm=D.locator('summary.tt-h'),op=()=>D.evaluate(e=>e.open),re=async()=>{await page.reload();await page.waitForSelector('#myScore .tt-my');};
 assert.equal(await op(),true,'처음에는 펼친 채로');const cnt=await sm.innerText();assert.match(cnt,/받은 칭호 \d+개/);const h0=(await page.locator('#myScore .tt').boundingBox()).height;await sm.click();assert.equal(await op(),false);assert.equal(await D.locator('.tt-c').first().isVisible(),false);assert.equal(await sm.innerText(),cnt);assert((await page.locator('#myScore .tt').boundingBox()).height<h0-40);await page.waitForTimeout(100);await (await page.$('#myScore .tt')).screenshot({path:path.join(out,'tt-fold.png')});
 await re();assert.equal(await op(),false,'새로고침해도 접힌 채로');await page.evaluate(n=>{localStorage.setItem('lol-my',Object.keys(SNAP.tt.t).find(x=>x!==n&&SNAP.tt.t[x].length&&SNAP.bp.some(b=>b[0]===x)));myDraw();},nm);assert.equal(await op(),false,'다른 이름도');await sm.focus();await page.keyboard.press('Enter');assert.equal(await op(),true);await page.waitForTimeout(100);await re();assert.equal(await op(),true,'다시 편 상태도 기억');
 console.log('칭호 카드 대비·접기 OK');};
