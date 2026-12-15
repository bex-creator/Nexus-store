(function(){'use strict';try{
var $=function(s){return document.querySelector(s)};
var home=$('#view-home'),g=$('#grid-container'),s=$('#search-input'),sf=$('#sort-filter');
if(!home||!g)return;
function A(){return (window.apps||[]).filter(function(a){return a&&a.id&&a.title&&a.visibility!=='private'&&a.releaseStatus!=='comingSoon'&&!a.isBroken})}
function rate(a){return parseFloat(a.rating)||0}
var saved=[];try{saved=JSON.parse(localStorage.getItem('nexus_saved')||'[]')}catch(e){}
function persist(){try{localStorage.setItem('nexus_saved',JSON.stringify(saved))}catch(e){}}
var hero=document.createElement('section');hero.className='nx-hero';hero.hidden=true;hero.setAttribute('aria-label','Featured app');
hero.innerHTML='<div><h2 class="nx-hero-title"></h2><p class="nx-hero-meta"></p><p class="nx-hero-desc"></p><div class="nx-hero-actions"><button type="button" class="nx-btn nx-btn-main" id="nx-open" data-click="navigate" data-arg="details" data-arg2="">Open app</button><button type="button" class="nx-btn" id="nx-next">Next pick</button><button type="button" class="nx-btn" id="nx-surprise" data-click="navigate" data-arg="details" data-arg2="">Surprise me</button></div></div><div class="nx-hero-art"><div class="nx-tile"></div><span class="nx-price"></span></div>';
home.insertBefore(hero,home.firstChild);
var idx=0;
function renderHero(){
 var act=$('#category-filters .bg-indigo-600,#category-filters .bg-pink-500'),cat=act?act.textContent.trim():'All';
 var pool=A().sort(function(a,b){return rate(b)-rate(a)}).slice(0,8);
 if(!pool.length||(s&&s.value.trim())||cat!=='All'){hero.hidden=true;return}
 var a=pool[idx%pool.length];hero.hidden=false;
 if(hero.dataset.id===String(a.id))return;hero.dataset.id=String(a.id);
 hero.querySelector('.nx-hero-title').textContent=a.title;
 hero.querySelector('.nx-hero-meta').textContent=(a.category||'App')+' by '+(a.developer||'an indie dev')+(rate(a)?', rated '+rate(a).toFixed(1):'');
 hero.querySelector('.nx-hero-desc').textContent=a.description||'';
 hero.querySelector('#nx-open').setAttribute('data-arg2',a.id);
 var t=hero.querySelector('.nx-tile');t.textContent='';
 if(a.icon){var im=new Image();im.alt='';im.src=a.icon;t.appendChild(im)}else t.textContent=String(a.title).charAt(0).toUpperCase();
 hero.querySelector('.nx-price').textContent=a.price>0?a.price+' coins':'Free';
}
var tg=document.createElement('button');tg.type='button';tg.id='nx-saved-toggle';tg.setAttribute('aria-pressed','false');
if(sf&&sf.parentElement)sf.parentElement.insertAdjacentElement('beforebegin',tg);
var em=document.createElement('p');em.className='nx-empty';em.hidden=true;em.textContent='Nothing saved yet. Tap the heart on any app to keep it here.';g.insertAdjacentElement('afterend',em);
function decorate(){document.querySelectorAll('#grid-container>[data-arg2],#recent-container>[data-arg2]').forEach(function(c){
 var id=c.getAttribute('data-arg2'),box=c.firstElementChild;if(!box)return;
 var h=c.querySelector('.nx-heart');if(!h){h=document.createElement('button');h.type='button';h.className='nx-heart';h.setAttribute('data-id',id);box.appendChild(h)}
 var on=saved.indexOf(id)>-1;c.classList.toggle('nx-is-saved',on);h.setAttribute('aria-pressed',on);
 h.setAttribute('aria-label',on?'Remove from saved':'Save for later');h.innerHTML='<i class="ph'+(on?'-fill':'')+' ph-heart" aria-hidden="true"></i>'})}
function sync(){decorate();var only=g.classList.contains('nx-only-saved');
 var vis=[].filter.call(g.children,function(c){return c.offsetParent!==null}).length;
 tg.textContent='Saved ('+saved.length+')';var c=$('#grid-title .nx-count');if(c)c.textContent=vis?vis+(only?' saved':vis===1?' result':' results'):'';
 em.hidden=!(only&&!vis)}
document.addEventListener('click',function(e){
 var el=e.target.closest?e.target.closest('.nx-heart,#nx-saved-toggle,#nx-next,#nx-surprise'):null;if(!el)return;
 if(el.id==='nx-surprise'){var p=A();if(p.length)el.setAttribute('data-arg2',p[Math.floor(Math.random()*p.length)].id);return}
 e.preventDefault();e.stopImmediatePropagation();
 if(el.id==='nx-next'){idx++;hero.dataset.id='';renderHero()}
 else if(el.id==='nx-saved-toggle'){g.classList.toggle('nx-only-saved');el.setAttribute('aria-pressed',g.classList.contains('nx-only-saved'));sync()}
 else{var id=el.getAttribute('data-id'),i=saved.indexOf(id);if(i<0)saved.push(id);else saved.splice(i,1);persist();sync()}
},true);
new MutationObserver(function(){requestAnimationFrame(function(){renderHero();sync()})}).observe(g,{childList:true});
var r=$('#recent-container');if(r)new MutationObserver(function(){requestAnimationFrame(decorate)}).observe(r,{childList:true});
if(s)s.addEventListener('input',renderHero);
var n=0,iv=setInterval(function(){renderHero();sync();if(++n>60||(A().length&&n>4))clearInterval(iv)},500);
}catch(err){console.warn('Nexus makeover skipped:',err)}})();
