(function(){
const LS='fakefs';let ST={};try{ST=JSON.parse(localStorage.getItem(LS)||'{}');}catch(_){}
const save=()=>{try{localStorage.setItem(LS,JSON.stringify(ST));}catch(_){}};
const L=new Set();const notify=()=>{save();setTimeout(()=>L.forEach(f=>f()),0);};
let seq=0;const rid=()=>'id'+Date.now().toString(36)+(seq++);
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
const SVT={__sv:1};
const fix=d=>{const o={};Object.keys(d).forEach(k=>{o[k]=d[k]&&d[k].__sv?Date.now():d[k];});return o;};
function dsnap(p){const ex=p in ST;return {exists:ex,id:p.split('/').pop(),ref:docR(p),data:()=>ex?clone(ST[p]):undefined};}
function docR(p){return {id:p.split('/').pop(),path:p,get:async()=>dsnap(p),set:async d=>{ST[p]=fix(d);notify();},update:async d=>{ST[p]=Object.assign({},ST[p],fix(d));notify();},delete:async()=>{delete ST[p];notify();},
  onSnapshot:(n)=>{let last={};const f=()=>{const s=JSON.stringify(ST[p]);if(s===last)return;last=s;n(dsnap(p));};L.add(f);setTimeout(f,0);return ()=>L.delete(f);}};}
function colR(c){const q={id:c,doc:id=>docR(c+'/'+(id||rid())),add:async d=>{const r=docR(c+'/'+rid());await r.set(d);return r;},orderBy:k=>{const o=Object.assign({},q);o._ord=k;return o;},
  get:async()=>qs(c),onSnapshot:(n)=>{let last;const f=()=>{const s=JSON.stringify(Object.keys(ST).filter(k=>k.startsWith(c+'/')).map(k=>[k,ST[k]]));if(s===last)return;last=s;n(qs(c));};L.add(f);setTimeout(f,0);return ()=>L.delete(f);}};return q;}
function qs(c){const ks=Object.keys(ST).filter(k=>k.startsWith(c+'/')&&k.split('/').length===2).sort((a,b)=>((ST[a].t||0)-(ST[b].t||0))||(a<b?-1:1));const docs=ks.map(dsnap);return {docs,size:docs.length,empty:!docs.length,forEach:f=>docs.forEach(f)};}
const fsI={doc:docR,collection:colR,runTransaction:async fn=>fn({get:r=>r.get(),set:(r,d)=>r.set(d),update:(r,d)=>r.update(d),delete:r=>r.delete()}),batch:()=>{const ops=[];return {set:(r,d)=>ops.push(()=>r.set(d)),delete:r=>ops.push(()=>r.delete()),commit:async()=>{for(const o of ops)await o();}};}};
let U=window.__FAKEUSER||null;
const fsF=()=>fsI;fsF.FieldValue={serverTimestamp:()=>SVT,delete:()=>({__delete__:true})};fsF.Timestamp={fromMillis:m=>m,now:()=>Date.now()};
const auth=()=>({get currentUser(){return U;},onAuthStateChanged:cb=>{setTimeout(()=>cb(U),0);return ()=>{};},signOut:async()=>{},signInAnonymously:async()=>{U={uid:'anon-'+Math.random().toString(36).slice(2,8),isAnonymous:true};return {user:U};}});auth.GoogleAuthProvider=function(){};
window.firebase={initializeApp:()=>({}),auth,firestore:fsF,apps:[]};
window.__FS=ST;window.__FSdump=()=>ST;
})();
