/* 테스트용 가짜 Firebase compat SDK (메모리 저장소). Playwright 가 gstatic 스크립트 대신 넣는다.
 * window.__SEED = {경로: 문서}, window.__USER = {uid,email,displayName} | null */
(function(){
const store=new Map(Object.entries(window.__SEED||{})),subs=new Set();let seq=0;
window.__STORE=store;
class TS{constructor(ms){this.ms=ms;}toMillis(){return this.ms;}static fromMillis(ms){return new TS(ms);}static now(){return new TS(Date.now());}}
const SV={__sv:1};
const fix=d=>{const o={};Object.keys(d||{}).forEach(k=>{o[k]=d[k]&&d[k].__sv?new TS(Date.now()+(seq++)):d[k];});return o;};
const clone=d=>d==null?d:JSON.parse(JSON.stringify(d,(k,v)=>v instanceof TS?{__ts:v.ms}:v),(k,v)=>v&&v.__ts!==undefined?new TS(v.__ts):v);
const META={fromCache:false,hasPendingWrites:false};const snap=(path)=>{const d=store.get(path);return {metadata:META,exists:d!==undefined,id:path.split('/').pop(),ref:{path},data:()=>d===undefined?undefined:clone(d)};};
const notify=()=>Promise.resolve().then(()=>subs.forEach(f=>f()));
const write=(path,d)=>{if(d===undefined)store.delete(path);else store.set(path,clone(fix(d)));notify();};
function docRef(path){return {id:path.split('/').pop(),path,
  get:async()=>snap(path),set:async d=>write(path,d),update:async d=>{if(!store.has(path))throw {code:'not-found'};write(path,Object.assign({},store.get(path),d));},
  delete:async()=>write(path,undefined),
  onSnapshot(n,e){if(typeof n!=='function'){n=e;e=arguments[2];}let last;const f=()=>{const s=JSON.stringify(store.get(path)===undefined?null:store.get(path));if(s===last)return;last=s;n(snap(path));};subs.add(f);setTimeout(f,0);return ()=>subs.delete(f);}};}
function colRef(name,ord,flt){const list=()=>{let ks=[...store.keys()].filter(k=>k.startsWith(name+'/')&&k.split('/').length===2);
    let docs=ks.map(snap);if(flt){const [f,op,v]=flt,num=x=>x&&x.ms!=null?x.ms:x&&x.__sv?Date.now():x;docs=docs.filter(d=>{const x=num(d.data()[f]),y=num(v);return op==='>'?x>y:op==='>='?x>=y:op==='<'?x<y:op==='=='?x===y:true;});}if(ord)docs.sort((a,b)=>{const x=a.data()[ord],y=b.data()[ord];return (x&&x.ms||0)-(y&&y.ms||0);});
    return {metadata:META,docChanges:()=>[],docs:docs.map(d=>Object.assign(d,{data:o=>d.exists?clone(store.get(name+'/'+d.id)):undefined})),size:docs.length,empty:!docs.length,forEach(f){this.docs.forEach(f);}};};
  return {id:name,doc:id=>docRef(name+'/'+(id||('auto'+Date.now().toString(36)+(seq++)))),get:async()=>list(),
    add:async d=>{const r=docRef(name+'/auto'+Date.now().toString(36)+(seq++));await r.set(d);return r;},orderBy:f=>colRef(name,f,flt),where:(f,op,v)=>colRef(name,ord,[f,op,v]),
    onSnapshot(n,e){if(typeof n!=='function'){n=e;e=arguments[2];}let last,prev={};const f=()=>{const q=list(),s=JSON.stringify(q.docs.map(d=>[d.id,store.get(name+'/'+d.id)]));if(s===last)return;last=s;
      const now={},ch=[];q.docs.forEach(d=>{const v=JSON.stringify(store.get(name+'/'+d.id));now[d.id]=v;if(!(d.id in prev))ch.push({type:'added',doc:d});else if(prev[d.id]!==v)ch.push({type:'modified',doc:d});});Object.keys(prev).forEach(id=>{if(!(id in now))ch.push({type:'removed',doc:{id}});});prev=now;q.docChanges=()=>ch;n(q);};subs.add(f);setTimeout(f,0);return ()=>subs.delete(f);}};}
const FS={enablePersistence:async()=>{},clearPersistence:async()=>{},waitForPendingWrites:async()=>{},terminate:async()=>{},settings(){},doc:docRef,collection:n=>colRef(n),batch(){const ops=[];return {set:(r,d)=>ops.push([r,d]),commit:async()=>ops.forEach(([r,d])=>write(r.path,d))};},
  runTransaction:async fn=>fn({get:async r=>snap(r.path),set:(r,d)=>write(r.path,d)})};
const user=window.__USER?Object.assign({emailVerified:true},window.__USER):null;
if(user){user.getIdToken=async()=>'fake-token';user.getIdTokenResult=async()=>({token:'fake-token',claims:{email:user.email},expirationTime:new Date(Date.now()+36e5).toISOString()});}
const AUTH={currentUser:user,onAuthStateChanged(cb){setTimeout(()=>cb(user),0);return ()=>{};},onIdTokenChanged(cb){setTimeout(()=>cb(user),0);return ()=>{};},setPersistence:async()=>{},signInWithPopup:async()=>({}),signInWithRedirect(){},signOut:async()=>{}};
const apps=[];
window.firebase={apps,appCheck:Object.assign(()=>({activate(){},setTokenAutoRefreshEnabled(){}}),{ReCaptchaV3Provider:function(){},ReCaptchaEnterpriseProvider:function(){}}),initializeApp(c){apps.push({options:c});return apps[0];},auth:Object.assign(()=>AUTH,{GoogleAuthProvider:function(){},Auth:{Persistence:{LOCAL:'local',SESSION:'session',NONE:'none'}}}),
  firestore:Object.assign(()=>FS,{FieldValue:{serverTimestamp:()=>SV},Timestamp:TS})};
})();
