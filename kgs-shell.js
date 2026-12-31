/* 기사단 공통 화면 틀: 숨긴 탭 줄을 읽어 왼쪽 메뉴를 만들고(누르면 그 탭 버튼을 대신 누름), 위 머리글·밝게/어둡게 버튼을 붙임.
 * 넓은 화면(≥1024px)은 메뉴를 왼쪽에 늘 펼쳐 두고 ☰ 로 접기(이 기기에 기억, 내전 화면과 같은 kgs-nav), 좁으면 ☰ 로 열기.
 * 쓰는 법: KGS.shell({site:'솔랭 챌린지', main:요소, tabs:탭 줄 요소, key:b=>b.dataset.tab, sub:{탭:'설명'}, links:[[이름,설명,주소]], right:[요소…]}) */
(function(){
'use strict';
const THEME='kgs-theme',FOLD='kgs-nav',root=document.documentElement,mq=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):null;
const pref=()=>{try{return localStorage.getItem(THEME)||'';}catch(_){return '';}},isDark=()=>{const p=pref();return p?p==='dark':!!(mq&&mq.matches);};
const el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e;};
const SUN='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/></svg>',
  MOON='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>',
  HAM='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg>',X='<svg class="c" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
function theme(bt){const p=pref();if(p)root.dataset.theme=p;else delete root.dataset.theme;
  if(bt){const d=isDark();bt.innerHTML='<span class="k">'+(d?MOON:SUN)+'</span>';bt.classList.toggle('on',d);bt.setAttribute('aria-pressed',String(d));const l=d?'밝은 화면으로 바꾸기':'어두운 화면으로 바꾸기';bt.setAttribute('aria-label',l);bt.title=l;}}
theme();
function shell(o){const main=o.main,tabsEl=o.tabs,key=o.key||(b=>b.dataset.tab),sub=o.sub||{};document.body.classList.add('kgs');main.classList.add('ks-main');tabsEl.setAttribute('data-ks-tabs','');
  const tabs=()=>[...tabsEl.querySelectorAll('button')].filter(b=>!b.hidden),name=b=>(b.dataset.name||b.firstChild&&b.firstChild.textContent||'').trim(),on=b=>b.getAttribute('aria-selected')==='true';
  const badge=b=>{const lv=b.querySelector('.live:not([hidden])');if(lv)return {t:'LIVE',live:1};const c=b.querySelector('small:not([hidden])');return c&&c.textContent.trim()?{t:c.textContent.trim()}:null;};
  /* 머리글 */
  const top=el('header','ks-top'),ham=el('button','ks-ham',HAM),site=el('span','ks-site'),cur=el('span','ks-cur'),rt=el('div','ks-rt'),th=el('button','ks-th');
  ham.type='button';ham.setAttribute('aria-haspopup','dialog');ham.setAttribute('aria-expanded','false');th.type='button';site.textContent=o.site||document.title;
  (o.right||[]).forEach(x=>x&&rt.appendChild(x));rt.appendChild(th);top.append(ham,site,cur,rt);main.prepend(top);
  /* 메뉴 */
  const nv=el('div','ks-nv','<div class="ks-bk"></div><div class="ks-pn" aria-label="메뉴"><div class="ks-hd"><b></b><button type="button" class="ks-x" aria-label="메뉴 닫기">'+X+'<svg class="m" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h16M4 12h16M4 17.5h16"/></svg></button></div><div class="ks-ls"></div></div>');
  document.body.appendChild(nv);nv.querySelector('.ks-hd b').textContent=o.site||'';
  const ls=nv.querySelector('.ks-ls'),pn=nv.querySelector('.ks-pn'),nx=nv.querySelector('.ks-x'),isOpen=()=>nv.classList.contains('op');
  const WD=matchMedia('(min-width:1024px)');let fold=false,sig='';try{fold=localStorage.getItem(FOLD)==='0';}catch(_){}
  const setFold=v=>{fold=v;try{localStorage.setItem(FOLD,v?'0':'1');}catch(_){}sync();(v?ham:nx).focus({preventScroll:true});};
  function list(){const T=tabs(),g=JSON.stringify(T.map(b=>[key(b),name(b),badge(b),on(b)]));if(g===sig)return;sig=g;const f=ls.contains(document.activeElement)?document.activeElement.dataset.ks:'';
    const items=T.map(b=>{const x=el('button'),t=el('span'),n=el('b'),k=key(b),bd=badge(b);x.type='button';x.dataset.ks=k;n.textContent=name(b);t.append(n);
      if(sub[k]){const m=el('small');m.textContent=sub[k];t.append(m);}x.append(t);if(bd){const i=el('i',bd.live?'live':'');i.textContent=bd.t;x.append(i);}if(on(b))x.setAttribute('aria-current','page');return x;});
    const lk=(o.links||[]).map(([n,s,h])=>{const a=el('a');a.href=h;const t=el('span'),b=el('b');b.textContent=n;t.append(b);if(s){const m=el('small');m.textContent=s;t.append(m);}a.append(t);return a;});
    ls.replaceChildren(...items,...(lk.length?[el('div','ks-sep')]:[]),...lk);const g2=f&&ls.querySelector('[data-ks="'+f+'"]');if(g2)g2.focus({preventScroll:true});}
  function sync(){const T=tabs(),c=T.find(on),pin=WD.matches&&!fold;root.classList.toggle('ks-pin',pin);pn.setAttribute('role',pin?'navigation':'dialog');if(pin)pn.removeAttribute('aria-modal');else pn.setAttribute('aria-modal','true');
    nx.setAttribute('aria-label',pin?'메뉴 접기':'메뉴 닫기');ham.setAttribute('aria-label',WD.matches?'메뉴 펼치기':'메뉴 열기');const t=c?name(c):'';if(cur.textContent!==t)cur.textContent=t;
    if(isOpen()&&WD.matches)close();list();}
  function open(){list();nv.classList.add('op');ham.setAttribute('aria-expanded','true');root.classList.add('ks-lock');(ls.querySelector('[aria-current]')||ls.querySelector('button'))?.focus({preventScroll:true});}
  function close(){nv.classList.remove('op');pn.style.transform='';ham.setAttribute('aria-expanded','false');root.classList.remove('ks-lock');ham.focus({preventScroll:true});}
  ham.addEventListener('click',()=>{if(WD.matches)setFold(false);else open();});
  nv.addEventListener('click',e=>{const x=e.target.closest('[data-ks]');if(x){const b=tabs().find(t=>key(t)===x.dataset.ks);if(isOpen())close();if(b)b.click();window.scrollTo({top:0,behavior:'instant'});return;}
    if(e.target.closest('a'))return;if(e.target.closest('.ks-x,.ks-bk')){if(isOpen())close();else setFold(true);}});
  nv.addEventListener('keydown',e=>{if(!isOpen())return;if(e.key==='Escape'){e.preventDefault();close();return;}if(e.key!=='Tab')return;const f=[...nv.querySelectorAll('button,a')],a=f[0],z=f[f.length-1];
    if(e.shiftKey&&document.activeElement===a){e.preventDefault();z.focus();}else if(!e.shiftKey&&document.activeElement===z){e.preventDefault();a.focus();}});
  let X0=null,Y0=0,dx=0;const end=()=>{pn.style.transition='';if(dx<-60)close();else pn.style.transform='';X0=null;dx=0;};
  pn.addEventListener('touchstart',e=>{if(!isOpen())return;X0=e.touches[0].clientX;Y0=e.touches[0].clientY;dx=0;},{passive:true});
  pn.addEventListener('touchmove',e=>{if(X0===null)return;const d=e.touches[0].clientX-X0;if(!dx&&Math.abs(e.touches[0].clientY-Y0)>Math.abs(d)){X0=null;return;}dx=Math.min(0,d);pn.style.transition='none';pn.style.transform='translateX('+dx+'px)';},{passive:true});
  pn.addEventListener('touchend',end);pn.addEventListener('touchcancel',end);
  WD.addEventListener('change',sync);
  new MutationObserver(sync).observe(tabsEl,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-selected','hidden']});
  th.addEventListener('click',()=>{try{localStorage.setItem(THEME,isDark()?'light':'dark');}catch(_){}theme(th);});
  if(mq&&mq.addEventListener)mq.addEventListener('change',()=>{if(!pref())theme(th);});
  theme(th);sync();
  return {sync,setSite:t=>{site.textContent=t;nv.querySelector('.ks-hd b').textContent=t;}};}
window.KGS={shell,theme};
})();
