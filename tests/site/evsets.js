/* 이벤트 다전제 세트 번호(evSets): 같은 10명·방식, 방 없이 올린 리플(past-)은 방이 달라도, 5시간 넘게 벌어지면 새 경기, 선승하면 끝. node tests/site/run.js tests/site/evsets.js */
const assert=require('assert');
module.exports=async({page})=>{await page.goto('http://kgs.test/');await page.waitForFunction(()=>typeof evSets==='function');
 const r=await page.evaluate(()=>{const W=['a','b','c','d','e'],L=['f','g','h','i','j'],H=36e5,T=Date.UTC(2027,0,1,13);
  const G=[{id:1,w:W,l:L,t:T,m:3,room:'past-1'},{id:2,w:L,l:W,t:T+H,m:3,room:'past-2'},{id:3,w:W,l:L,t:T+2*H,m:3,room:'past-2'},/* 2:1 끝 */{id:4,w:W,l:L,t:T+3*H,m:3,room:'past-2'},/* 새 경기 1세트 */
   {id:5,w:W,l:L,t:T+10*H,m:3,room:'past-2'},/* 5시간 넘게 → 새 경기 */{id:6,w:W,l:L,t:T+11*H,m:1,room:'r9'},/* 단판 */{id:7,w:W,l:L,t:T+12*H,m:3,room:'r1'},{id:8,w:W,l:L,t:T+12.5*H,m:3,room:'r2'}/* 다른 내전 방 */];
  const M=evSets(G);return G.map(g=>{const x=M.get(g);return g.id+':'+(x?x.n:'-');});});
 assert.deepEqual(r,['1:1','2:2','3:3','4:1','5:1','6:-','7:1','8:1']);
 assert.ok((await page.evaluate(()=>evCard({w:['a'],l:['b'],t:0,ev:'riv',s:2,sm:3}))).includes('2세트 · 3판 2선승'));
 console.log('이벤트 세트 번호 OK');};
