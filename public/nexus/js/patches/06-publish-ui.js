(function(){'use strict';try{
var view=document.getElementById('upload-view')||document.getElementById('view-upload'),form=document.getElementById('upload-form');
if(!view||!form)return;
var F=function(id){return document.getElementById(id)},calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
function val(id){var e=F(id);return e?String(e.value||'').trim():''}
function urlMode(){var c=F('payload-code-container');return !!c&&c.classList.contains('hidden')}
function shown(id){var e=F(id);return !!e&&!e.classList.contains('hidden')}
var steps=[['Name','app-title',function(){return val('app-title').length>1}],
 ['Developer','app-developer',function(){return val('app-developer').length>0}],
 ['Description (20+ characters)','app-description',function(){return val('app-description').length>=20}],
 ['Icon','app-icon-input',function(){return shown('icon-preview')}],
 ['Screenshots (optional)','app-screenshots-input',function(){return shown('screenshots-preview')}],
 ['Code or URL',null,function(){return urlMode()?val('app-url').length>3:val('app-code').length>20}]];
var pub=document.createElement('section');pub.className='nx-pub';pub.setAttribute('aria-label','Publish checklist and store preview');
pub.innerHTML='<div class="nx-pub-card"><div class="t"></div><b></b><small></small><small></small></div><div><div class="nx-pub-h"></div><div class="nx-bar"><i></i></div><div class="nx-steps"></div></div>';
form.insertAdjacentElement('afterbegin',pub);
var tile=pub.querySelector('.t'),nm=pub.querySelector('b'),sm=pub.querySelectorAll('small'),hd=pub.querySelector('.nx-pub-h'),bar=pub.querySelector('.nx-bar i'),box=pub.querySelector('.nx-steps');
steps.forEach(function(s,i){var b=document.createElement('button');b.type='button';b.setAttribute('data-i',i);b.innerHTML='<i class="ph-bold ph-circle" aria-hidden="true"></i><span></span>';b.lastChild.textContent=s[0];box.appendChild(b)});
function paint(){
 var done=0,next='';
 steps.forEach(function(s,i){var ok=false;try{ok=!!s[2]()}catch(e){}var b=box.children[i];
  b.setAttribute('data-done',ok?'1':'0');b.firstChild.className='ph-bold '+(ok?'ph-check-circle':'ph-circle');
  if(i!==4){if(ok)done++;else if(!next)next=s[0]}});
 bar.style.width=Math.round(done/5*100)+'%';
 hd.textContent=done===5?'All set. Hit Publish when you are ready.':done+' of 5 steps done. Next: '+next;
 nm.textContent=val('app-title')||'Your app name';sm[0].textContent=val('app-developer')||'Your name';
 var pr=parseInt(val('app-price'),10)||0;sm[1].textContent=(pr>0?pr+' coins':'Free')+', 0.0 stars';
 var ic=F('icon-preview'),src=ic&&shown('icon-preview')?ic.getAttribute('src'):'';
 if(tile.getAttribute('data-src')!==String(src)||!src){tile.setAttribute('data-src',String(src));tile.textContent='';
  if(src){var im=new Image();im.alt='';im.src=src;tile.appendChild(im)}else tile.textContent=(val('app-title')||'?').charAt(0).toUpperCase()}}
box.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
 var s=steps[+b.getAttribute('data-i')],el=F(s[1]||(urlMode()?'app-url':'app-code'));if(!el)return;
 (el.closest('div')||el).scrollIntoView({behavior:calm?'auto':'smooth',block:'center'});
 if(el.type!=='file')setTimeout(function(){el.focus({preventScroll:true})},350)});
['input','change'].forEach(function(ev){form.addEventListener(ev,function(){requestAnimationFrame(paint)})});
var mo=new MutationObserver(function(){requestAnimationFrame(paint)});
['icon-preview','screenshots-preview','payload-code-container','payload-url-container'].forEach(function(id){var e=F(id);if(e)mo.observe(e,{attributes:true,attributeFilter:['class','src']})});
setInterval(paint,1500);paint();

var T={'Clicker game':'<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>Clicker</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#1a1033;color:#fff;font-family:system-ui;text-align:center}button{font:800 2rem system-ui;padding:1rem 2.5rem;border:0;border-radius:1rem;background:#ff5fa8;cursor:pointer}</style><div><h1 id=s>0</h1><button id=b>Tap!</button></div><script>let n=0;b.onclick=()=>s.textContent=++n<\/script>',
 'To-do list':'<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><title>To-do</title><style>body{font-family:system-ui;background:#1a1033;color:#fff;max-width:420px;margin:2rem auto;padding:0 1rem}input{width:70%;padding:.7rem;border-radius:.7rem;border:0}button{padding:.7rem 1rem;border:0;border-radius:.7rem;background:#ff5fa8;font-weight:800}li{padding:.5rem 0;cursor:pointer}</style><h1>To-do</h1><input id=i placeholder="Add a task"><button id=a>Add</button><ul id=l></ul><script>a.onclick=()=>{if(!i.value.trim())return;const x=document.createElement("li");x.textContent=i.value;x.onclick=()=>x.remove();l.append(x);i.value=""}<\/script>'};
var cc=F('payload-code-container'),code=F('app-code');
if(cc&&code){var row=document.createElement('div');row.className='nx-tpl';row.innerHTML='<span>Start from a template:</span>';
 Object.keys(T).forEach(function(k){var b=document.createElement('button');b.type='button';b.textContent=k;row.appendChild(b)});
 row.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
  if(code.value.trim()&&!confirm('Replace the code in the editor with this template?'))return;
  code.value=T[b.textContent];code.dispatchEvent(new Event('input',{bubbles:true}))});
 cc.insertAdjacentElement('afterbegin',row)}

var K='nexus_publish_draft',ids=['app-title','app-developer','app-category','app-visibility','app-price','app-version','app-changelog','app-description','app-privacy-policy-url','app-url','app-code'];
function isNew(){var h=document.getElementById('upload-title');return !h||/publish/i.test(h.textContent)}
function read(){try{return JSON.parse(localStorage.getItem(K)||'null')}catch(x){return null}}
var tm;function save(){clearTimeout(tm);tm=setTimeout(function(){if(!isNew())return;var v={},has=false;
 ids.forEach(function(id){var e=F(id);if(!e)return;v[id]=e.value;if(/title|code|description/.test(id)&&e.value.trim())has=true});
 try{if(has)localStorage.setItem(K,JSON.stringify({t:Date.now(),v:v}));else localStorage.removeItem(K)}catch(x){}},700)}
form.addEventListener('input',save);form.addEventListener('change',save);
form.addEventListener('reset',function(){try{localStorage.removeItem(K)}catch(x){}});
var banner=document.createElement('div');banner.className='nx-draft';banner.hidden=true;
banner.innerHTML='<span></span><button type="button" data-a="r">Restore</button><button type="button" data-a="d">Discard</button>';
pub.insertAdjacentElement('afterend',banner);
function checkDraft(){banner.hidden=true;if(view.classList.contains('hidden')||!isNew())return;
 var d=read();if(!d||!d.v||val('app-title')||val('app-code'))return;
 var m=Math.max(1,Math.round((Date.now()-d.t)/60000));
 banner.firstChild.textContent='You have an unsaved draft from '+(m<60?m+' min':Math.round(m/60)+' h')+' ago.';banner.hidden=false}
banner.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;var d=read();
 if(b.getAttribute('data-a')==='r'&&d&&d.v){ids.forEach(function(id){var el=F(id);if(el&&d.v[id]!=null){el.value=d.v[id];
  el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}))}})}
 else{try{localStorage.removeItem(K)}catch(x){}}
 banner.hidden=true;paint()});
new MutationObserver(checkDraft).observe(view,{attributes:true,attributeFilter:['class']});checkDraft();
}catch(err){console.warn('Nexus publish UI skipped:',err)}})();
