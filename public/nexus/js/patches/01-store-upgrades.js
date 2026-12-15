(function(){'use strict';try{
var $=function(s){return document.querySelector(s)};
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var sk=document.createElement('a');sk.className='nx-skip';sk.href='#view-home';sk.textContent='Skip to apps';
sk.addEventListener('click',function(){var v=$('#view-home');if(v){v.setAttribute('tabindex','-1');v.focus()}});
document.body.insertBefore(sk,document.body.firstChild);
var s=$('#search-input');
if(s){if(!s.getAttribute('aria-label'))s.setAttribute('aria-label','Search apps and games');if(s.placeholder&&s.placeholder.indexOf('/')<0)s.placeholder=s.placeholder.replace(/\s+$/,'')+'  (press /)'}
var cb=$('#clear-search-btn');if(cb&&!cb.getAttribute('aria-label'))cb.setAttribute('aria-label','Clear search');
var sf=$('#sort-filter');if(sf&&!sf.getAttribute('aria-label'))sf.setAttribute('aria-label','Sort apps');
var queued=false;
function enhance(){queued=false;
 document.querySelectorAll('[data-click="navigate"][data-arg="details"]:not([data-nx])').forEach(function(c){
  c.setAttribute('data-nx','1');if(/^(BUTTON|A|INPUT)$/.test(c.tagName))return;
  c.setAttribute('role','link');c.tabIndex=0;
  var h=c.querySelector('h3');if(h&&!c.hasAttribute('aria-label'))c.setAttribute('aria-label','Open '+h.textContent.replace(/\s+/g,' ').trim());
 });
 document.querySelectorAll('img:not([alt])').forEach(function(i){i.alt=''});
}
new MutationObserver(function(){if(!queued){queued=true;requestAnimationFrame(enhance)}}).observe(document.body,{childList:true,subtree:true});enhance();
var g=$('#grid-container');
if(g)new MutationObserver(function(){var t=$('#grid-title');if(!t)return;var n=g.children.length,c=t.querySelector('.nx-count');
 if(!c){c=document.createElement('span');c.className='nx-count';t.appendChild(c)}
 c.textContent=n?n+(n===1?' result':' results'):''}).observe(g,{childList:true});
document.addEventListener('keydown',function(e){
 var t=e.target,typing=t&&(/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)||t.isContentEditable);
 if(e.key==='/'&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&s&&s.offsetParent!==null){e.preventDefault();s.focus();s.select()}
 else if((e.key==='Enter'||e.key===' ')&&t&&t.hasAttribute&&t.hasAttribute('data-nx')&&!typing){e.preventDefault();t.click()}
 else if(e.key==='Escape'&&t===s&&s.value&&cb){cb.click()}
});
var up=document.createElement('button');up.type='button';up.className='nx-top';up.setAttribute('aria-label','Back to top');
up.innerHTML='<i class="ph-bold ph-arrow-up" aria-hidden="true"></i>';
up.addEventListener('click',function(){window.scrollTo({top:0,behavior:reduce?'auto':'smooth'})});document.body.appendChild(up);
var tick=false;addEventListener('scroll',function(){if(tick)return;tick=true;requestAnimationFrame(function(){tick=false;up.classList.toggle('on',window.scrollY>900)})},{passive:true});
if(sf){var K='nexus_sort_pref',saved;try{saved=localStorage.getItem(K)}catch(e){}
 sf.addEventListener('change',function(){try{localStorage.setItem(K,sf.value)}catch(e){}});
 if(saved&&saved!=='trending'){var k=0,iv=setInterval(function(){k++;
  if(typeof window.setSort==='function'&&window.apps&&window.apps.length){clearInterval(iv);if(sf.querySelector('option[value="'+saved+'"]')){sf.value=saved;window.setSort(saved)}}
  else if(k>40)clearInterval(iv)},500)}}
}catch(err){console.warn('Nexus upgrades skipped:',err)}})();
