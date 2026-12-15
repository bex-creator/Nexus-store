(function(){'use strict';
try{ /* smooth hide-on-scroll header: follows your scroll, then eases to open or closed */
var hd=document.querySelector('header');
if(hd){var H=hd.offsetHeight+2,off=0,last=window.scrollY,tick=false,idle;
 hd.style.willChange='transform';
 var set=function(v,snap){off=Math.max(0,Math.min(H,v));hd.classList.toggle('nx-snap',!!snap);hd.style.transform=off?'translate3d(0,'+(-off)+'px,0)':''};
 addEventListener('resize',function(){H=hd.offsetHeight+2});
 addEventListener('scroll',function(){if(tick)return;tick=true;requestAnimationFrame(function(){tick=false;
  var y=Math.max(0,window.scrollY),dy=y-last;last=y;
  if(y<8){set(0,true);return}
  set(off+dy,false);clearTimeout(idle);idle=setTimeout(function(){set(off>H*.5?H:0,true)},140)})},{passive:true});
 hd.addEventListener('focusin',function(){set(0,true)})}
}catch(e){console.warn('header scroll skipped',e)}
try{ /* code editors: Tab indents, Esc then Tab leaves, status line, Ctrl/Cmd+S saves in Studio */
var wire=function(id,onSave){var ta=document.getElementById(id);if(!ta)return;
 var bar=document.createElement('div');bar.className='nx-ed-status';(ta.closest('.nexus-studio-editor-area')||ta).insertAdjacentElement('afterend',bar);
 var free=false;
 var upd=function(){var v=ta.value,p=ta.selectionStart||0,ln=v.slice(0,p).split('\n').length,col=p-v.lastIndexOf('\n',p-1);
  bar.textContent='Ln '+ln+', Col '+col+'   |   '+v.split('\n').length+' lines, '+v.length+' characters'+(onSave?'   |   Ctrl+S saves':'')};
 ['input','click','keyup','focus'].forEach(function(ev){ta.addEventListener(ev,upd)});
 ta.addEventListener('keydown',function(e){
  if(e.key==='Escape'){free=true;return}
  if(e.key==='Tab'&&!free&&!e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!ta.disabled){e.preventDefault();
   if(!(document.execCommand&&document.execCommand('insertText',false,'  '))){var s=ta.selectionStart,n=ta.selectionEnd;
    ta.value=ta.value.slice(0,s)+'  '+ta.value.slice(n);ta.selectionStart=ta.selectionEnd=s+2;ta.dispatchEvent(new Event('input',{bubbles:true}))}
   return}
  if(e.key!=='Tab')free=false;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'&&onSave){e.preventDefault();onSave()}});
 upd()};
 wire('studio-code-editor',function(){var b=document.querySelector('[data-click="saveStudioCodeNow"]');if(b)b.click()});
 wire('app-code');
}catch(e){console.warn('editor helpers skipped',e)}
try{ /* publish screen: Publish button stays in view with live progress text */
var sb=document.getElementById('btn-submit');
if(sb&&!sb.parentElement.classList.contains('nx-sticky-bar')){var w=document.createElement('div');w.className='nx-sticky-bar';
 var msg=document.createElement('span');msg.className='nx-sticky-msg';
 sb.replaceWith(w);w.appendChild(msg);w.appendChild(sb);
 var sync=function(){var h=document.querySelector('.nx-pub-h');msg.textContent=h?h.textContent:''};sync();setInterval(sync,600)}
}catch(e){console.warn('sticky publish bar skipped',e)}
})();
