'use strict';
    function renderDetailsIfSelectedSafe(appIdValue){ if(currentView==='details'&&String(selectedAppId)===String(appIdValue)) renderDetails(appIdValue); }
    window.openInteractiveDemo = (appIdValue) => {
      const app=(window.apps||[]).find(a=>String(a.id)===String(appIdValue)); const url=normalizeHttpUrl(app?.demoUrl||''); if(!app||!url){showModal('Demo unavailable','This app has no valid interactive demo link.');return;}
      const modalId=`interactive-demo-${Date.now()}`; document.body.insertAdjacentHTML('beforeend',`<div id="${modalId}" class="fixed inset-0 z-[260] flex items-center justify-center bg-slate-950/90 backdrop-blur-sm p-2 sm:p-5"><div class="w-full h-full max-w-6xl max-h-[95vh] rounded-2xl border border-emerald-500/30 bg-slate-900 flex flex-col overflow-hidden"><header class="flex items-center justify-between gap-3 p-3 border-b border-slate-700"><div class="min-w-0"><h3 class="font-black text-white truncate">${sanitizeHTML(app.title)} · Interactive Demo</h3><p class="text-[10px] text-slate-500">Untrusted external preview · sandboxed</p></div><div class="flex gap-2"><a href="${sanitizeHTML(url)}" rel="noopener noreferrer" target="_blank" class="rounded-lg border border-slate-700 px-3 py-2 text-xs font-bold text-slate-200">Open tab</a><button data-click="closeModal" data-arg="${modalId}" class="rounded-lg bg-rose-500/15 text-rose-300 px-3 py-2"><i class="ph-bold ph-x"></i></button></div></header><iframe title="${sanitizeHTML(app.title)} interactive demo" src="${sanitizeHTML(url)}" sandbox="allow-scripts allow-forms allow-pointer-lock" referrerpolicy="no-referrer" class="w-full flex-1 bg-white border-0"></iframe></div></div>`);
    };

    const nexusNotifyKey = () => `nexus_app_watch_${currentUser?.uid || 'guest'}`;
    const nexusReadAppWatches = () => { try { const val=JSON.parse(localStorage.getItem(nexusNotifyKey())||'{}'); return val&&typeof val==='object'?val:{}; } catch(_){ return {}; } };
    const nexusWriteAppWatches = (w) => { try{localStorage.setItem(nexusNotifyKey(),JSON.stringify(w));return true;}catch(_){return false;} };
    window.toggleWatchedApp = (id) => {
      const app=(window.apps||[]).find(a=>String(a.id)===String(id)); if(!app||app.visibility==='private')return;
      const watches=nexusReadAppWatches();
      if(watches[id]) delete watches[id];
      else watches[id]={updates:true,status:true,version:String(app.version||'1.0.0'),statusState:String(app.statusPageState||'operational'),updatedAt:Number(app.updatedAt||app.createdAt||0),followedAt:Date.now()};
      nexusWriteAppWatches(watches); window.renderHubNotifications();
      showToast(watches[id]?'App followed':'App unfollowed',watches[id]?'This browser will check for release/status changes when you open App Notifications.':'The app was removed from your local watch list.','ph-bell-ringing','cyan');
    };
    window.setAppWatchOption = (id, option, checked) => { const watches=nexusReadAppWatches(); if(!watches[id])return; if(!['updates','status'].includes(option))return; watches[id][option]=!!checked; nexusWriteAppWatches(watches); };
    window.renderHubNotifications = () => {
      const list=document.getElementById('nexus-hub-notifications-list'); if(!list)return;
      if(!currentUser){list.innerHTML='<p class="text-sm text-slate-500">Sign in to configure app notifications.</p>';return;}
      const apps=(window.apps||[]).filter(a=>a.visibility!=='private'&&a.releaseStatus!=='betaOnly').slice().sort((a,b)=>String(a.title).localeCompare(String(b.title))).slice(0,80);
      const watches=nexusReadAppWatches(); let changed=false;
      list.innerHTML=apps.map(app=>{
        const id=String(app.id); const w=watches[id];
        if(w){const version=String(app.version||'1.0.0');const status=String(app.statusPageState||'operational');if(w.version && version!==w.version && w.updates!==false){showToast('App update',`${app.title} is now on version ${version}.`,'ph-bell-ringing','cyan');}else if(w.statusState && status!==w.statusState && w.status!==false){showToast('App status changed',`${app.title}: ${status}.`,'ph-heartbeat','amber');}w.version=version;w.statusState=status;w.updatedAt=Number(app.updatedAt||app.createdAt||0);changed=true;}
        return `<article class="rounded-2xl border border-slate-700 bg-slate-900/60 p-4"><div class="flex items-start gap-3"><div class="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center shrink-0">${app.icon?`<img src="${sanitizeHTML(app.icon)}" alt="" class="w-full h-full object-cover rounded-xl">`:`<i class="${sanitizeHTML(app.iconClass||'ph-app-window')} text-xl text-cyan-300"></i>`}</div><div class="flex-1 min-w-0"><h3 class="font-black text-sm text-white">${sanitizeHTML(app.title)}</h3><p class="text-[10px] text-slate-500 mt-1">Version ${sanitizeHTML(String(app.version||'1.0.0'))} · ${sanitizeHTML(String(app.statusPageState||'operational'))}</p>${w?`<div class="flex flex-wrap gap-x-4 gap-y-2 mt-3"><label class="flex items-center gap-1.5 text-[11px] text-slate-300"><input type="checkbox" ${w.updates!==false?'checked':''} onchange="window.setAppWatchOption('${sanitizeHTML(id)}','updates',this.checked)" class="accent-cyan-400"> Release updates</label><label class="flex items-center gap-1.5 text-[11px] text-slate-300"><input type="checkbox" ${w.status!==false?'checked':''} onchange="window.setAppWatchOption('${sanitizeHTML(id)}','status',this.checked)" class="accent-cyan-400"> Status changes</label></div>`:''}</div><button data-click="toggleWatchedApp" data-arg="${sanitizeHTML(id)}" class="rounded-xl px-3 py-2 text-xs font-black ${w?'border border-rose-500/30 text-rose-300':'bg-cyan-300 text-slate-950'}">${w?'Following':'Follow'}</button></div></article>`;
      }).join('') || '<p class="text-sm text-slate-500">No public apps are available.</p>';
      if(changed) nexusWriteAppWatches(watches);
    };
