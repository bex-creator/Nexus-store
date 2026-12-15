(function(){'use strict';try{
var $=function(s){return document.querySelector(s)};
var hd=$('header'),g=$('#grid-container'),home=$('#view-home');
var calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
if(g){var sk=document.createElement('div');sk.id='nx-skel';sk.setAttribute('aria-hidden','true');sk.innerHTML=new Array(13).join('<i></i>');
 g.insertAdjacentElement('beforebegin',sk);
 var n=0,chk=function(){n++;sk.hidden=(window.apps||[]).length>0||g.children.length>0||n>30};
 new MutationObserver(chk).observe(g,{childList:true});var iv=setInterval(function(){chk();if(sk.hidden)clearInterval(iv)},400);chk()}
var bar=$('#nx-tools');
if(bar&&!bar.querySelector('[data-v="compact"]')){var cb=document.createElement('button');cb.type='button';cb.className='nx-chip';
 cb.setAttribute('data-v','compact');cb.setAttribute('aria-label','Compact view');cb.innerHTML='<i class="ph-bold ph-dots-nine" aria-hidden="true"></i>';
 bar.insertBefore(cb,bar.querySelector('[data-v="list"]'))}
if(home&&!$('.nx-foot')){var f=document.createElement('footer');f.className='nx-foot';
 f.innerHTML='<div class="nx-foot-brand">NexusStore</div><p>Discover, play and publish apps and games. Press <kbd>/</kbd> anywhere to jump to search.</p><div class="nx-foot-links"></div>';
 var L=f.querySelector('.nx-foot-links');
 document.querySelectorAll('header .nav-tab-btn').forEach(function(tb){var d=tb.getAttribute('data-click');if(!d)return;
  var b=document.createElement('button');b.type='button';b.className='nx-chip';b.setAttribute('data-click',d);
  ['data-arg','data-arg2'].forEach(function(k){if(tb.hasAttribute(k))b.setAttribute(k,tb.getAttribute(k))});
  b.textContent=tb.textContent.replace(/\s+/g,' ').trim();L.appendChild(b)});
 var up=document.createElement('button');up.type='button';up.className='nx-chip';up.textContent='Back to top';
 up.addEventListener('click',function(){scrollTo({top:0,behavior:calm?'auto':'smooth'})});L.appendChild(up);
 home.appendChild(f)}
}catch(err){console.warn('Nexus makeover 3 skipped:',err)}})();
