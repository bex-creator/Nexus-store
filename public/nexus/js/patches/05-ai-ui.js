(function(){'use strict';try{
var modal=document.getElementById('ai-modal'),hist=document.getElementById('ai-chat-history'),input=document.getElementById('ai-chat-input');
if(!modal||!hist||!input)return;
var form=input.closest('form'),panel=modal.firstElementChild;
if(panel){panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','AI Assistant')}
hist.setAttribute('aria-live','polite');
var chips=document.createElement('div');chips.className='nx-ai-chips';
[['What can you do?','what can you do'],['Open my hub','open my hub'],['Show my wallet','show my wallet'],['Find me a free game','recommend a good free game']].forEach(function(c){
 var b=document.createElement('button');b.type='button';b.textContent=c[0];b.setAttribute('data-q',c[1]);chips.appendChild(b)});
form.insertAdjacentElement('beforebegin',chips);
function sync(){[].forEach.call(chips.children,function(b){b.disabled=input.disabled})}
chips.addEventListener('click',function(e){var b=e.target.closest('button');if(!b||input.disabled||window.currentTypingBubble)return;
 input.value=b.getAttribute('data-q');
 if(form.requestSubmit)form.requestSubmit();else form.dispatchEvent(new Event('submit',{cancelable:true,bubbles:true}))});
function flash(c,cls){var i=c.firstChild;if(!i)return;i.className='ph-bold '+cls;setTimeout(function(){i.className='ph-bold ph-copy'},1200)}
function decorate(){
 [].forEach.call(hist.querySelectorAll(':scope>.self-start'),function(b){
  if(b===window.currentTypingBubble||b.querySelector('.nx-ai-copy'))return;
  var c=document.createElement('button');c.type='button';c.className='nx-ai-copy';c.setAttribute('aria-label','Copy reply');
  c.innerHTML='<i class="ph-bold ph-copy" aria-hidden="true"></i>';b.appendChild(c)});
 chips.hidden=hist.children.length>2}
hist.addEventListener('click',function(e){var c=e.target.closest('.nx-ai-copy');if(!c)return;
 var clone=c.parentElement.cloneNode(true);
 clone.querySelectorAll('.nx-ai-copy').forEach(function(x){x.remove()});
 clone.querySelectorAll('br').forEach(function(br){br.replaceWith('\n')});
 var txt=(clone.textContent||'').trim();
 (navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(function(){flash(c,'ph-check')},function(){flash(c,'ph-x')})});
new MutationObserver(function(){requestAnimationFrame(decorate)}).observe(hist,{childList:true});
setInterval(decorate,1500);
new MutationObserver(function(){sync();if(!input.disabled&&!modal.classList.contains('hidden'))input.focus()}).observe(input,{attributes:true,attributeFilter:['disabled']});
new MutationObserver(function(){if(!modal.classList.contains('hidden'))setTimeout(function(){if(!input.disabled)input.focus()},60)}).observe(modal,{attributes:true,attributeFilter:['class']});
document.addEventListener('keydown',function(e){if(e.key!=='Escape'||modal.classList.contains('hidden'))return;
 var x=modal.querySelector('[data-click="closeModal"]');if(x)x.click()});
sync();decorate();
}catch(err){console.warn('Nexus AI UI skipped:',err)}})();
