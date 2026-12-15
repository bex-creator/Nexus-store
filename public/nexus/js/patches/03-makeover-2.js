(function(){'use strict';try{
var g=document.querySelector('#grid-container');if(!g)return;
var mode='',view='grid';try{view=localStorage.getItem('nexus_view')||'grid'}catch(e){}
var bar=document.createElement('div');bar.id='nx-tools';
bar.innerHTML='<button type="button" class="nx-chip" data-f="free">Free</button><button type="button" class="nx-chip" data-f="paid">Paid</button><button type="button" class="nx-chip" data-f="verified">Verified</button><span class="nx-grow"></span><button type="button" class="nx-chip" data-v="grid" aria-label="Grid view"><i class="ph-bold ph-squares-four" aria-hidden="true"></i></button><button type="button" class="nx-chip" data-v="list" aria-label="List view"><i class="ph-bold ph-list-bullets" aria-hidden="true"></i></button>';
g.insertAdjacentElement('beforebegin',bar);
var em=document.createElement('p');em.className='nx-empty';em.hidden=true;em.textContent='No apps match this filter. Turn it off to see everything.';g.insertAdjacentElement('afterend',em);
function byId(id){var a=window.apps||[];for(var i=0;i<a.length;i++)if(String(a[i].id)===id)return a[i]}
function ok(a){if(!mode||!a)return true;return mode==='free'?!(a.price>0):mode==='paid'?a.price>0:!!a.isVerified}
function apply(){
 [].forEach.call(g.children,function(c){c.classList.toggle('nx-hide',!ok(byId(c.getAttribute('data-arg2'))))});
 bar.querySelectorAll('[data-f]').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-f')===mode)});
 bar.querySelectorAll('[data-v]').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-v')===view)});
 g.classList.toggle('nx-list',view==='list');
 var n=[].filter.call(g.children,function(x){return x.offsetParent!==null}).length,c=document.querySelector('#grid-title .nx-count');
 if(c&&n&&!g.classList.contains('nx-only-saved'))c.textContent=n+(n===1?' result':' results');
 if(!g.classList.contains('nx-only-saved'))em.hidden=!(mode&&!n&&g.children.length)}
bar.addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
 var f=b.getAttribute('data-f'),v=b.getAttribute('data-v');
 if(f)mode=mode===f?'':f;
 if(v){view=v;try{localStorage.setItem('nexus_view',view)}catch(x){}}
 apply()});
new MutationObserver(function(){requestAnimationFrame(apply)}).observe(g,{childList:true});
var toast=document.createElement('div');toast.id='nx-toast';toast.setAttribute('role','status');document.body.appendChild(toast);
var tm;function say(m){toast.textContent=m;toast.classList.add('on');clearTimeout(tm);tm=setTimeout(function(){toast.classList.remove('on')},2200)}
new MutationObserver(function(ms){ms.forEach(function(m){var h=m.target;
 if(!h.classList||!h.classList.contains('nx-heart')||m.oldValue===null)return;
 var now=h.getAttribute('aria-pressed');if(now===m.oldValue)return;
 var c=h.closest('[data-arg2]'),t=c&&c.querySelector('h3');
 say((now==='true'?'Saved ':'Removed ')+(t?t.textContent.replace(/\s+/g,' ').trim():'app'))})})
 .observe(document.querySelector('#view-home')||document.body,{attributes:true,attributeFilter:['aria-pressed'],attributeOldValue:true,subtree:true});
apply();
}catch(err){console.warn('Nexus makeover 2 skipped:',err)}})();
