(function(){'use strict';
function wirePreview(box,pv,cls,key,hideHost,showHost,float){
 if(!box||!pv||!hideHost||!showHost)return null;
 var hidden=false;try{hidden=localStorage.getItem(key)==='1'}catch(e){}
 var mk=function(label,icon,c){var b=document.createElement('button');b.type='button';b.className='nx-pv-toggle '+c+(float?' nx-pv-float':'');
  b.title=label+' (Ctrl+\\)';b.setAttribute('aria-label',label);b.innerHTML='<i class="ph-bold '+icon+'" aria-hidden="true"></i><span>'+label+'</span>';return b};
 var hide=mk('Hide preview','ph-eye-slash','nx-pv-hide'),show=mk('Show preview','ph-eye','nx-pv-show');
 hideHost.appendChild(hide);showHost.appendChild(show);
 var apply=function(){box.classList.toggle(cls,hidden);hide.hidden=hidden;show.hidden=!hidden;try{localStorage.setItem(key,hidden?'1':'0')}catch(e){}};
 var toggle=function(){hidden=!hidden;apply()};
 hide.addEventListener('click',toggle);show.addEventListener('click',toggle);apply();
 return {box:box,toggle:toggle}}
var wired=[];
try{var g=document.querySelector('.nexus-studio-editor-preview-grid');
 if(g){var cp=g.querySelector('.nexus-studio-code-panel'),pp=g.lastElementChild;
  wired.push(wirePreview(g,pp,'nx-preview-off','nexus_studio_preview_hidden',pp&&pp.firstElementChild,cp&&cp.firstElementChild,false))}}catch(e){console.warn('studio preview toggle skipped',e)}
try{var fr=document.getElementById('ide-preview-frame');
 if(fr){var ph=fr.parentElement,row=ph.parentElement;
  wired.push(wirePreview(row,ph,'nx-pv-off','nexus_publish_preview_hidden',ph,row.firstElementChild,true))}}catch(e){console.warn('publish preview toggle skipped',e)}
document.addEventListener('keydown',function(e){
 if(!(e.ctrlKey||e.metaKey)||e.key!=='\\')return;
 for(var i=0;i<wired.length;i++){var w=wired[i];if(w&&w.box.offsetParent!==null){e.preventDefault();w.toggle();return}}});
})();
