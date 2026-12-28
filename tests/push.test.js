/* 알림 서버(apps-script/push.gs) 흉내 테스트: 이틀을 1분씩 돌려 알림·닉네임이 제때 나가는지, Firestore 읽기가 한도 안인지. node tests/push.test.js [다른 push.gs 경로]
   읽기 세기: 문서 하나 = 1, 빈 조회·없는 문서도 1 */
const assert=require('assert'),fs=require('fs'),path=require('path'),vm=require('vm');
const FILE=process.argv[2]||path.join(__dirname,'../apps-script/push.gs'),MIN=6e4,H=36e5,T0=Date.UTC(2026,11,30,3,0,0);/* 12/30 12:00(한국) */
const at=(d,h,m,s)=>T0+(d*24+h-12)*H+m*MIN+(s||0)*1000,kst=t=>new Date(t+9*H).toISOString().slice(5,16).replace('T',' ');
function run(file,events,opt={}){let now=T0;const DB={},R={n:0,by:{}},OUT=[],P={SA_JSON:JSON.stringify({client_email:'a',private_key:'k'}),DC_BOT:'b',DC_WORKER:'https://w.dev',DC_KEY:'k'},C={},NICK={},fail=x=>(opt.fail||[]).some(f=>now>=f[0]&&now<f[1]&&f[2].test(x));
 const put=(p,v,raw)=>{DB[p]={j:JSON.stringify(v),u:now,...raw};},cnt=(c,n)=>{R.n+=n;R.by[c]=(R.by[c]||0)+n;};
 const F=p=>({name:'projects/rkg-lol/databases/(default)/documents/'+p,fields:Object.fromEntries(Object.entries(DB[p]).map(([k,v])=>[k,typeof v==='number'?{integerValue:String(v)}:{stringValue:v}]))});
 const res=(c,o)=>({getResponseCode:()=>c,getContentText:()=>typeof o==='string'?o:JSON.stringify(o)});
 const fetch=(url,o={})=>{const B='/databases/(default)/documents';
  if(/oauth2\.googleapis/.test(url))return res(200,{access_token:'t'});
  if(/fcm\.googleapis/.test(url)){const m=JSON.parse(o.payload).message;OUT.push([now,'알림',m.token,m.webpush.notification.title,m.webpush.notification.body]);return res(200,{});}
  if(url==='https://w.dev/api'){const q=JSON.parse(o.payload),m=q.p.match(/members\/(\d+)$/);if(q.m==='get'&&m)return res(200,{nick:NICK[m[1]]||''});
   if(q.m==='patch'&&m){if(q.b.channel_id)OUT.push([now,'음성',m[1],q.b.channel_id]);else{OUT.push([now,'닉네임',m[1],q.b.nick]);NICK[m[1]]=q.b.nick;}return res(200,{});}
   if(q.m==='post')OUT.push([now,'글',q.p,String(q.b.content).split('\n')[0]]);return res(200,{});}
  const x=url.slice(url.indexOf(B)+B.length);if(fail(x))return res(429,{error:{status:'RESOURCE_EXHAUSTED'}});
  if(x===':runQuery'){const q=JSON.parse(o.payload).structuredQuery,c=q.from[0].collectionId,f=q.where.fieldFilter;assert.equal(f.op,'GREATER_THAN_OR_EQUAL');const L=Object.keys(DB).filter(p=>p.startsWith(c+'/')&&DB[p][f.field.fieldPath]>=+f.value.integerValue);cnt(c,Math.max(1,L.length));return res(200,L.length?L.map(p=>({document:F(p),readTime:''})):[{readTime:''}]);}
  const p=x.slice(1).split('?')[0];if(p.split('/').length===1){const L=Object.keys(DB).filter(k=>k.startsWith(p+'/'));cnt(p,Math.max(1,L.length));return res(200,L.length?{documents:L.map(F)}:{});}
  cnt(p.split('/')[0]==='rooms'?'rooms':p,1);return DB[p]?res(200,F(p)):res(404,{error:{}});};
 class D extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const ctx={Date:D,Logger:{log:x=>OUT.log&&OUT.log.push(x)},Utilities:{base64EncodeWebSafe:x=>String(x).slice(0,8),base64Encode:x=>String(x),computeRsaSha256Signature:()=>'s',computeDigest:(a,s)=>s,DigestAlgorithm:{MD5:1},sleep(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>k in P?P[k]:null,setProperty:(k,v)=>{assert.equal(typeof v,'string');assert(v.length<9000,k+' 너무 김');P[k]=v;},deleteProperty:k=>{delete P[k];}})},
  CacheService:{getScriptCache:()=>({get:k=>C[k]&&C[k][1]>now?C[k][0]:null,put:(k,v,s)=>{assert(s<=21600);C[k]=[String(v),now+s*1000];},remove:k=>{delete C[k];}})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},ContentService:{createTextOutput:s=>({setMimeType:()=>s}),MimeType:{}},UrlFetchApp:{fetch,fetchAll:L=>L.map(q=>fetch(q.url,q))}};
 const src=new vm.Script(fs.readFileSync(file,'utf8')),exec=f=>{const c=vm.createContext(Object.assign({},ctx));src.runInContext(c);return f(c);};/* Apps Script 처럼 실행마다 전역 변수가 새로 생김 */
 const api={put,DB,NICK,P,del:p=>{delete DB[p];},post:o=>exec(c=>c.doPost({postData:{contents:JSON.stringify(Object.assign({tok:'t'},o))}}))};DB['cfg/roles']={};opt.seed(api);R.n=0;R.by={};
 const E=events.slice().sort((a,b)=>a[0]-b[0]),END=T0+(opt.hours||48)*H,day=[];let i=0,k=0,n0=0;OUT.log=[];
 for(let t=T0;t<END;t+=MIN,k++){const tick=t+(k*7919%21)*1000;while(i<E.length&&E[i][0]<=tick){now=E[i][0];E[i][1](api);i++;}now=tick;if(k%97!==50)exec(c=>c.tick());if((t+MIN-T0)%(24*H)===0){day.push(R.n-n0);n0=R.n;}}
 return {R,OUT,NICK,P,day};}
const LN5=(a,b)=>[0,1,2,3,4].map(i=>[a+i,'','','',b+i]),room=(n,pa,x)=>Object.assign({n,t:pa,pickAt:pa,pick:{L:LN5('가','나')}},x);
const seed=a=>{a.put('sgmeta/info',{ev:'e0',title:'',open:true});a.put('meta/dcbot',{channel:'111',voice:'b1,r1',lobby:'l1',pickPost:1,voiceAuto:1,nick:1,short:0});
 for(let i=0;i<20;i++){const n=(i<10?'가':'나')+i%10;a.put('dclink/dc_'+(1000+i),{n},i<18?{a:n}:{});a.NICK[1000+i]=n;}a.put('pub/snap',{tt:{rn:{가0:['첫칭호'],나0:['둘칭호']}}});
 for(let i=0;i<12;i++)a.put('push/p-dev'+i,{tk:'tk'+i,n:i<5?'가'+i:'구경'+i,k:['sg','pk','to','nt']});
 for(let i=0;i<3;i++){const pa=T0-(i+1)*24*H;a.put('rooms/old'+i,room('지난 '+i,pa,{end:{pa,at:pa+H}}));a.DB['rooms/old'+i].u=pa+H;}};
const EV=[[at(0,14,7),a=>a.put('sgmeta/info',{ev:'e1',title:'수요 내전',open:true})],
 [at(0,15,31),a=>{a.put('dclink/dc_1018',{n:'나8'},{a:'나8'});a.put('pub/snap',{tt:{rn:{가0:['첫칭호'],나0:['둘칭호'],나8:['새사람']}}});a.post({a:'links'});}],
 [at(0,19,30),a=>a.put('rooms/A',{n:'저녁',t:at(0,19,30)})],[at(0,20,5,20),a=>a.put('rooms/A',room('저녁',at(0,20,5,20)))],[at(0,21,40),a=>a.put('rooms/A',room('저녁',at(0,20,5,20),{end:{pa:at(0,20,5,20),at:at(0,21,40)}}))],
 [at(0,23,0),a=>a.put('pub/snap',{tt:{rn:{가0:['바꾼칭호'],나0:['둘칭호'],나8:['새사람']}}})],
 [at(1,4,50),a=>a.put('rooms/B',room('새벽',at(1,4,50)))],[at(1,5,40),a=>a.del('rooms/B')],
 [at(1,14,20),a=>a.put('rooms/C',{n:'낮',t:at(1,14,20)})],[at(1,14,30),a=>a.put('rooms/C',room('낮',at(1,14,30)))],[at(1,15,50),a=>a.put('rooms/C',room('낮',at(1,14,30),{end:{pa:at(1,14,30),at:at(1,15,50)}}))],
 [at(1,16,0),a=>a.put('meta/dcbot',{channel:'222',voice:'b1,r1',lobby:'l1',pickPost:1,voiceAuto:1,nick:1,short:0})],
 [at(1,20,10),a=>a.put('rooms/D',room('둘째날',at(1,20,10)))]];
const FAIL=[[at(1,3,0),at(1,5,0),/./]];/* 새벽 3~5시 한도 초과 */
const key=x=>x.slice(1).join(' | ').replace(/마감 \d+분 전/,'마감 n분 전');
if(process.argv[3]==='--dump'){const r=run(FILE,EV,{seed,fail:FAIL});console.log(JSON.stringify({day:r.day,by:r.R.by,out:r.OUT.map(x=>[x[0],key(x)])}));process.exit(0);}
{const r=run(FILE,EV,{seed,fail:FAIL}),find=(re,from)=>r.OUT.filter(x=>re.test(key(x))&&x[0]>=(from||0));
 const once=(re,when,lim,n,msg)=>{const L=find(re,when);assert.equal(L.length,n,msg+': '+L.length+'개');assert(L.every(x=>x[0]-when<=lim*MIN),msg+' 늦음: '+Math.round((L[0][0]-when)/MIN)+'분');};
 once(/신청이 열렸어요/,at(0,14,7),6,12,'신청 열림(낮)');once(/팀이 확정됐어요 · 저녁$|팀이 확정됐어요 · 저녁 \|/,at(0,20,5,20),2.5,12,'팀 확정(저녁)');once(/토토 마감.*저녁/,at(0,20,15,20),2.5,7,'토토 마감(저녁)');
 once(/^음성 \| \d+ \| (b1|r1)/,at(1,20,10),2.5,10,'음성 이동');once(/음성 \| \d+ \| l1/,at(1,15,50),2.5,10,'대기실(낮)');once(/알림.*팀이 확정됐어요 · 낮/,at(1,14,30),2.5,12,'팀 확정(낮, 방이 먼저 생김)');
 once(/알림.*팀이 확정됐어요 · 새벽/,at(1,5,0),6,12,'한도가 풀린 뒤 팀 확정');once(/닉네임 \| 1018/,at(0,15,31),3,1,'승인 뒤 닉네임');once(/닉네임 \| 1000 \| 가0 \[바꾼칭호\]/,at(0,23,0),12,1,'칭호 바꾼 뒤 닉네임');
 once(/글 \| \/channels\/222.*둘째날/,at(1,20,10),2.5,2,'바꾼 채널에 글');assert(!r.OUT.some(x=>x[1]==='닉네임'&&!/\[/.test(x[3]||'')),'칭호가 떨어짐');assert(!find(/지난 \d/).length,'끝난 방 알림');
 console.log('알림 서버 OK · 하루 읽기',r.day.join(', '),JSON.stringify(r.R.by));assert(r.day.every(n=>n<3500),'읽기가 많음');}
/* 공개 저장본만 못 읽는 동안: 닉네임의 칭호를 떼지 않음 */
{const r=run(FILE,[],{seed,hours:14,fail:[[at(0,20,0),at(0,22,30),/pub\/snap/]]});assert(!r.OUT.some(x=>x[1]==='닉네임'&&x[0]>at(0,13,0)),'저장본을 못 읽었는데 닉네임을 바꿈');console.log('저장본을 못 읽을 때 OK');}
/* 인원 부족 알림을 켠 때(기본 꺼짐) */
{const s=a=>{seed(a);a.put('meta/dcbot',{channel:'111',short:1,nick:0});a.put('pub/snap',{su:{ev:'e1',title:'수요 내전',open:true},sl:[]});for(let i=0;i<8;i++)a.put('pubsu/s'+i,{ev:'e1',n:'가'+i,h:'any',l:'탑'});};
 const r=run(FILE,[],{seed:s,hours:24}),L=r.OUT.filter(x=>/부족해요/.test(x[3]));assert.deepEqual(L.map(x=>kst(x[0]).slice(6,8)),['19','20','21','22']);assert(L.every(x=>new Date(x[0]).getUTCMinutes()<=6));assert(r.day[0]<4000,'읽기 '+r.day[0]);console.log('인원 부족 알림 OK · 하루 읽기',r.day[0]);}
