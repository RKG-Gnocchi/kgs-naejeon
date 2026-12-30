(function(){
const LS='fakefs';let ST={};try{ST=JSON.parse(localStorage.getItem(LS)||'{}');}catch(_){}
const save=()=>{try{localStorage.setItem(LS,JSON.stringify(ST));}catch(_){}};
const L=new Set();const notify=()=>{save();setTimeout(()=>L.forEach(f=>f()),0);};
let seq=0;const rid=()=>'id'+Date.now().toString(36)+(seq++);
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
const SVT={__sv:1},MD={fromCache:false,hasPendingWrites:false},cb=(a,b)=>typeof a==='function'?a:b;/* onSnapshot(옵션, 함수) 도 받음 */
const fix=d=>{const o={};Object.keys(d).forEach(k=>{o[k]=d[k]&&d[k].__sv?Date.now():d[k];});return o;};
/* 기기 저장 흉내: enablePersistence 를 부르면 localStorage 'fakecache'(낡은 값)를 구독에 먼저 넘김(fromCache:true). window.__HOLD=true 면 서버가 답하지 않음(__FSgo() 로 풂) */
let PC=null;const MC={fromCache:true,hasPendingWrites:false},CALLS=window.__FSC=[];
function dsnap(p,S=ST,md=MD){const ex=p in S;return {exists:ex,id:p.split('/').pop(),metadata:md,ref:docR(p),data:()=>ex?clone(S[p]):undefined};}
function docR(p){return {id:p.split('/').pop(),path:p,get:async()=>dsnap(p),set:async d=>{ST[p]=fix(d);notify();},update:async d=>{ST[p]=Object.assign({},ST[p],fix(d));notify();},delete:async()=>{delete ST[p];notify();},
  onSnapshot:(a,b)=>{const n=cb(a,b);let last={},w=!!PC;if(w)setTimeout(()=>{n(dsnap(p,PC,MC));w=false;f();},0);const f=()=>{if(window.__HOLD||w)return;const s=JSON.stringify(ST[p]);if(s===last)return;last=s;n(dsnap(p));};L.add(f);setTimeout(f,0);return ()=>L.delete(f);}};}
function colR(c){const q={id:c,doc:id=>docR(c+'/'+(id||rid())),add:async d=>{const r=docR(c+'/'+rid());await r.set(d);return r;},orderBy:k=>{const o=Object.assign({},q);o._ord=k;return o;},
  get:async()=>qs(c),onSnapshot:(a,b)=>{const n=cb(a,b);let last,w=!!PC;if(w)setTimeout(()=>{n(qs(c,PC,MC));w=false;f();},0);const f=()=>{if(window.__HOLD||w)return;const s=JSON.stringify(Object.keys(ST).filter(k=>k.startsWith(c+'/')).map(k=>[k,ST[k]]));if(s===last)return;last=s;n(qs(c));};L.add(f);setTimeout(f,0);return ()=>L.delete(f);}};return q;}
function qs(c,S=ST,md=MD){const ks=Object.keys(S).filter(k=>k.startsWith(c+'/')&&k.split('/').length===2).sort((a,b)=>((S[a].t||0)-(S[b].t||0))||(a<b?-1:1));const docs=ks.map(k=>dsnap(k,S,md));return {docs,metadata:md,docChanges:()=>docs.length?docs:[1],size:docs.length,empty:!docs.length,forEach:f=>docs.forEach(f)};}
const fsI={enablePersistence:async()=>{CALLS.push('on');if(window.__FAIL)throw Object.assign(new Error('x'),{code:'failed-precondition'});if(window.__HANG)await new Promise(()=>{});PC=JSON.parse(localStorage.getItem('fakecache')||'{}');},clearPersistence:async()=>{CALLS.push('clear');localStorage.removeItem('fakecache');},terminate:async()=>{},waitForPendingWrites:async()=>{CALLS.push('wait');},doc:docR,collection:colR,runTransaction:async fn=>fn({get:r=>r.get(),set:(r,d)=>r.set(d),update:(r,d)=>r.update(d),delete:r=>r.delete()}),batch:()=>{const ops=[];return {set:(r,d)=>ops.push(()=>r.set(d)),delete:r=>ops.push(()=>r.delete()),commit:async()=>{for(const o of ops)await o();}};}};
let U=window.__FAKEUSER||null;
const fsF=()=>fsI;fsF.FieldValue={serverTimestamp:()=>SVT,delete:()=>({__delete__:true})};fsF.Timestamp={fromMillis:m=>m,now:()=>Date.now()};
const auth=()=>({get currentUser(){return U;},onAuthStateChanged:cb=>{setTimeout(()=>cb(U),window.__AUTHWAIT||0);/* 로그인 확인이 늦는 상황 흉내 */return ()=>{};},signOut:async()=>{},signInAnonymously:async()=>{U={uid:'anon-'+Math.random().toString(36).slice(2,8),isAnonymous:true};return {user:U};}});auth.GoogleAuthProvider=function(){};
window.firebase={initializeApp:()=>({}),auth,firestore:fsF,apps:[]};
window.__FSgo=()=>{window.__HOLD=false;notify();};window.__FS=ST;window.__FSdump=()=>ST;
})();
