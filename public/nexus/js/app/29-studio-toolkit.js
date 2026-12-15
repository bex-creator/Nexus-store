'use strict';
    // --- NEXUS STUDIO 2.0 TOOLKIT (database-light) ---
    window.nexusStudioCanEdit = () => {
      if (!currentUser || !nexusActiveStudio) return false;
      if (nexusActiveStudio.ownerUid === currentUser.uid) return true;
      const member = (nexusActiveStudio.members || []).find(m => m.uid === currentUser.uid);
      const role = (nexusActiveStudio.memberRoles && nexusActiveStudio.memberRoles[currentUser.uid]) || member?.role || 'developer';
      return role === 'developer';
    };
    const nexusStudioCanReview = () => {
      if (!currentUser || !nexusActiveStudio) return false;
      if (nexusActiveStudio.ownerUid === currentUser.uid) return true;
      const member = (nexusActiveStudio.members || []).find(m => m.uid === currentUser.uid);
      const role = (nexusActiveStudio.memberRoles && nexusActiveStudio.memberRoles[currentUser.uid]) || member?.role || 'developer';
      return role === 'developer' || role === 'tester';
    };
    const nexusLocalVersionsKey = () => `nexus_studio_versions_${currentUser?.uid || 'guest'}`;
    const nexusReadVersions = () => { try { const raw = JSON.parse(localStorage.getItem(nexusLocalVersionsKey()) || '[]'); return Array.isArray(raw) ? raw : []; } catch (_) { return []; } };
    const nexusWriteVersions = (items) => { try { localStorage.setItem(nexusLocalVersionsKey(), JSON.stringify(items.slice(0, 8))); return true; } catch (_) { showToast('Local history full', 'Download a copy of the code and clear some browser storage before saving more checkpoints.', 'ph-warning-circle', 'amber'); return false; } };
    const nexusToolkitId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    const nexusNameForCurrentUser = () => currentUser?.customDisplayName || currentUser?.displayName || currentUser?.email || 'Developer';
    const nexusStudioPatch = async (fields, message = 'Studio updated') => {
      if (!currentUser || !db || !nexusActiveStudio) throw new Error('Open a shared Studio project first.');
      if (!window.nexusStudioCanEdit() && !('reviewRequests' in fields)) throw new Error('Your Studio role does not have permission to make this change.');
      const update = { ...fields, updatedAt: Date.now(), updatedBy: currentUser.uid, updatedByName: nexusNameForCurrentUser() };
      await updateDoc(nexusStudioProjectRef(nexusActiveStudio.id), update);
      Object.assign(nexusActiveStudio, update);
      window.renderStudioToolkit();
      if (message) showToast(message, 'Saved once to the existing Studio workspace.', 'ph-check-circle', 'cyan');
    };

    window.renderStudioToolkit = () => {
      const p = nexusActiveStudio;
      const taskList = document.getElementById('studio-task-list');
      const reviewList = document.getElementById('studio-review-list');
      const assetList = document.getElementById('studio-asset-list');
      const versionsBox = document.getElementById('studio-version-history');
      const stageMeta = document.getElementById('studio-stage-meta');
      if (!p || !currentUser) return;
      const canEdit = window.nexusStudioCanEdit();
      const canReview = nexusStudioCanReview();
      const assignee = document.getElementById('studio-task-assignee');
      if (assignee) {
        const old = assignee.value;
        const members = Array.isArray(p.members) ? p.members : [];
        assignee.innerHTML = '<option value="">Unassigned</option>' + members.map(m => `<option value="${sanitizeHTML(m.uid)}">${sanitizeHTML(m.name || m.email || 'Developer')}</option>`).join('');
        if (members.some(m => m.uid === old)) assignee.value = old;
      }
      if (taskList) {
        const tasks = Array.isArray(p.tasks) ? p.tasks.slice(0, 40) : [];
        taskList.innerHTML = tasks.length ? tasks.map(t => `<article class="rounded-xl border border-slate-700 bg-slate-900/60 p-3 flex items-start gap-2"><button ${canEdit ? '' : 'disabled'} data-click="cycleStudioTask" data-arg="${sanitizeHTML(t.id)}" class="shrink-0 rounded-lg border ${t.status === 'done' ? 'border-emerald-500/30 text-emerald-300' : t.status === 'doing' ? 'border-amber-500/30 text-amber-300' : 'border-slate-700 text-slate-400'} px-2 py-1 text-[10px] font-black">${t.status === 'done' ? 'DONE' : t.status === 'doing' ? 'DOING' : 'TODO'}</button><div class="min-w-0 flex-1"><p class="text-xs font-bold ${t.status === 'done' ? 'line-through text-slate-500' : 'text-slate-200'} break-words">${sanitizeHTML(t.title || 'Task')}</p><p class="text-[10px] text-slate-500 mt-1">${sanitizeHTML(t.assigneeName || 'Unassigned')} · ${sanitizeHTML(t.createdByName || 'Team')}</p></div>${canEdit ? `<button data-click="deleteStudioTask" data-arg="${sanitizeHTML(t.id)}" class="text-slate-500 hover:text-rose-300 px-1" title="Delete task"><i class="ph-bold ph-trash"></i></button>` : ''}</article>`).join('') : '<p class="text-xs text-slate-500 border border-dashed border-slate-700 rounded-xl p-3">No tasks yet. Add the first task above.</p>';
      }
      if (reviewList) {
        const reviews = Array.isArray(p.reviewRequests) ? p.reviewRequests.slice(0, 20) : [];
        reviewList.innerHTML = reviews.length ? reviews.slice().sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).map(r => `<article class="rounded-xl border ${r.status === 'reviewed' ? 'border-emerald-500/25' : 'border-violet-500/25'} bg-slate-900/60 p-3"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><p class="text-xs font-bold text-slate-200">${sanitizeHTML(r.summary || 'Review requested')}</p><p class="text-[10px] text-slate-500 mt-1">${sanitizeHTML(r.createdByName || 'Developer')} · ${new Date(r.createdAt || Date.now()).toLocaleDateString()} · ${r.status === 'reviewed' ? 'Reviewed' : 'Needs review'}</p></div>${canEdit && r.status !== 'reviewed' ? `<button data-click="completeStudioReview" data-arg="${sanitizeHTML(r.id)}" class="rounded-lg border border-emerald-500/30 px-2 py-1 text-[10px] font-bold text-emerald-300">Mark reviewed</button>` : ''}</div>${Array.isArray(r.comments) && r.comments.length ? `<div class="mt-2 space-y-1">${r.comments.slice(-3).map(c=>`<p class="text-[10px] text-slate-400"><b>${sanitizeHTML(c.by||'Team')}:</b> ${sanitizeHTML(c.text||'')}</p>`).join('')}</div>` : ''}<button data-click="commentStudioReview" data-arg="${sanitizeHTML(r.id)}" class="mt-2 text-[10px] text-violet-300 font-bold">Add feedback</button></article>`).join('') : '<p class="text-xs text-slate-500 border border-dashed border-slate-700 rounded-xl p-3">No review requests yet.</p>';
      }
      if (assetList) {
        const assets = Array.isArray(p.assetLinks) ? p.assetLinks.slice(0, 20) : [];
        assetList.innerHTML = assets.length ? assets.map((a,i)=>`<article class="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/60 p-2.5"><i class="ph-fill ph-file-link text-amber-300"></i><a class="min-w-0 flex-1 text-xs font-bold text-cyan-200 hover:underline truncate" href="${sanitizeHTML(a.url)}" target="_blank" rel="noopener noreferrer">${sanitizeHTML(a.label || 'Asset')}</a>${canEdit ? `<button data-click="removeStudioAsset" data-arg="${i}" class="text-slate-500 hover:text-rose-300" title="Remove"><i class="ph-bold ph-x"></i></button>` : ''}</article>`).join('') : '<p class="text-xs text-slate-500 border border-dashed border-slate-700 rounded-xl p-3">No assets linked yet.</p>';
      }
      if (stageMeta) stageMeta.textContent = p.stagingCode ? `Saved by ${p.stagingUpdatedByName || 'a team member'}${p.stagingUpdatedAt ? ` · ${new Date(p.stagingUpdatedAt).toLocaleString()}` : ''} · ${Math.ceil(new TextEncoder().encode(String(p.stagingCode)).length/1024)} KB` : 'No staging build saved.';
      const role = p.ownerUid === currentUser.uid ? 'owner' : ((p.memberRoles && p.memberRoles[currentUser.uid]) || (p.members || []).find(m=>m.uid===currentUser.uid)?.role || 'developer');
      const featureSelect = document.getElementById('studio-feature-app-select');
      if (featureSelect) {
        const selected = featureSelect.value;
        const owned = (window.apps || []).filter(a => a.__storeDoc && a.authorId === currentUser.uid && a.visibility !== 'private').sort((a,b)=>String(a.title).localeCompare(String(b.title)));
        featureSelect.innerHTML = '<option value="">Choose one of your published public apps…</option>' + owned.map(a=>`<option value="${sanitizeHTML(a.id)}">${sanitizeHTML(a.title)}</option>`).join('');
        if (owned.some(a=>String(a.id)===selected)) featureSelect.value = selected;
        const selectedApp = owned.find(a=>String(a.id)===String(featureSelect.value));
        const demoInput = document.getElementById('studio-demo-url'); if (demoInput && document.activeElement !== demoInput) demoInput.value = selectedApp?.demoUrl || '';
        const statsToggle = document.getElementById('studio-public-stats-enabled'); if (statsToggle && document.activeElement !== statsToggle) statsToggle.checked = !!selectedApp?.publicStatsEnabled;
      }
      if (versionsBox && !versionsBox.classList.contains('hidden')) window.renderStudioVersions();
      const reviewBtn = document.querySelector('[data-click="requestStudioReview"]'); if (reviewBtn) reviewBtn.disabled = !canReview;
      const publishBtn = document.querySelector('[data-click="prepareStudioPublish"]'); if (publishBtn) publishBtn.disabled = !canEdit;
      const stageBtn = document.querySelector('[data-click="saveStudioStage"]'); if (stageBtn) stageBtn.disabled = !canEdit;
    };

    window.saveStudioVersionCheckpoint = () => {
      if (!currentUser || !nexusActiveStudio) { showToast('Open a project', 'Select a Studio project first.', 'ph-code', 'amber'); return; }
      const code = String(document.getElementById('studio-code-editor')?.value || '');
      if (!code) { showToast('No code to snapshot', 'Add some code before saving a checkpoint.', 'ph-info', 'amber'); return; }
      if (new TextEncoder().encode(code).length > 260000) { showModal('Checkpoint too large', 'Local checkpoints are limited to 260 KB each. Export the HTML file for larger projects.'); return; }
      const all = nexusReadVersions();
      const entry = { projectId: nexusActiveStudio.id, projectName: nexusActiveStudio.projectName || 'Project', code, label: `Checkpoint ${new Date().toLocaleString()}`, createdAt: Date.now(), createdBy: nexusNameForCurrentUser() };
      const filtered = [entry, ...all.filter(v => v.projectId !== entry.projectId || v.code !== code)].slice(0, 8);
      if (nexusWriteVersions(filtered)) { window.renderStudioVersions(); showToast('Checkpoint saved locally', 'This browser keeps up to 8 checkpoints across your projects; no database write was used.', 'ph-git-commit', 'cyan'); }
    };
    window.renderStudioVersions = () => {
      const box = document.getElementById('studio-version-history');
      if (!box || !nexusActiveStudio || !currentUser) return;
      const versions = nexusReadVersions().filter(v => v.projectId === nexusActiveStudio.id).slice(0, 8);
      box.innerHTML = `<div class="flex items-center justify-between gap-3"><h4 class="font-black text-sm">Local version checkpoints</h4><span class="text-[10px] text-slate-500">${versions.length}/8 total saved</span></div>` + (versions.length ? versions.map(v=>{const all=nexusReadVersions();const idx=all.findIndex(x=>x.projectId===v.projectId&&x.createdAt===v.createdAt);return `<article class="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-700 p-3"><div><p class="text-xs font-bold text-slate-200">${sanitizeHTML(v.label || 'Checkpoint')}</p><p class="text-[10px] text-slate-500 mt-1">${sanitizeHTML(v.createdBy || 'Developer')} · ${Math.ceil(new TextEncoder().encode(String(v.code||'')).length/1024)} KB</p></div><button data-click="restoreStudioVersion" data-arg="${idx}" class="rounded-lg border border-cyan-500/30 px-3 py-1.5 text-[10px] font-black text-cyan-200">Restore</button></article>`}).join('') : '<p class="text-xs text-slate-500">No checkpoints for this project yet.</p>');
    };
    window.toggleStudioVersions = () => { const box=document.getElementById('studio-version-history'); if(!box) return; box.classList.toggle('hidden'); if(!box.classList.contains('hidden')) window.renderStudioVersions(); };
    window.restoreStudioVersion = async (index) => {
      const all = nexusReadVersions(); const v = all[index];
      if (!v || v.projectId !== nexusActiveStudio?.id) { showModal('Version unavailable', 'This checkpoint may have been cleared from this browser.'); return; }
      if (!window.nexusStudioCanEdit()) { showModal('Read-Only Role', 'Ask the project owner for Developer access to restore code.'); return; }
      if (!confirm(`Restore “${v.label}”? Your current editor content will be replaced. A local recovery copy will be made first.`)) return;
      const editor = document.getElementById('studio-code-editor');
      window.nexusStudioStoreSafetySnapshot(String(editor?.value || ''), 'Before checkpoint restore');
      if (nexusStudioRemoteCode !== null) {
        window.nexusStudioStoreSafetySnapshot(String(nexusStudioRemoteCode || ''), `Remote version before restore r${nexusStudioRemoteRevision}`);
        nexusStudioLastSavedCode = String(nexusStudioRemoteCode || '');
        nexusStudioLocalBaseRevision = Number(nexusStudioRemoteRevision || nexusStudioRevision || 0);
        nexusStudioRevision = nexusStudioLocalBaseRevision;
        nexusStudioRemoteCode = null;
        nexusStudioRemoteRevision = 0;
        document.getElementById('studio-remote-change')?.classList.add('hidden');
      }
      if (editor) editor.value = v.code;
      nexusStudioLocalDirty = true;
      window.runStudioPreview();
      await window.saveStudioCodeNow();
    };
    window.cycleStudioRole = async (uid) => {
      if (!currentUser || !nexusActiveStudio || nexusActiveStudio.ownerUid !== currentUser.uid || uid === currentUser.uid) { showModal('Owner only', 'Only the Studio owner can change team roles.'); return; }
      const roles=['developer','tester','viewer']; const members=[...(nexusActiveStudio.members||[])]; const member=members.find(m=>m.uid===uid); if(!member) return;
      const current=(nexusActiveStudio.memberRoles && nexusActiveStudio.memberRoles[uid])||member.role||'developer'; const next=roles[(roles.indexOf(current)+1)%roles.length];
      member.role=next; const memberRoles={...(nexusActiveStudio.memberRoles||{}),[uid]:next};
      try { await updateDoc(nexusStudioProjectRef(nexusActiveStudio.id),{members,memberRoles,updatedAt:Date.now(),updatedBy:currentUser.uid,updatedByName:nexusNameForCurrentUser()}); Object.assign(nexusActiveStudio,{members,memberRoles}); nexusRenderActiveStudio(); showToast('Role changed',`${member.name||member.email||'Member'} is now ${next}.`,'ph-shield-check','violet'); }
      catch(err){ console.error(err); showModal('Role update failed','Check the owner write rule for studio_workspaces.'); }
    };
    window.createStudioTask = async (e) => {
      e.preventDefault(); if(!window.nexusStudioCanEdit()){showModal('Developer role required','Only an owner or Developer can add tasks.');return;}
      const input=document.getElementById('studio-task-title'); const title=String(input?.value||'').trim().slice(0,120); if(!title) return;
      const tasks=Array.isArray(nexusActiveStudio?.tasks)?[...nexusActiveStudio.tasks]:[]; if(tasks.length>=40){showModal('Task limit reached','This lightweight board supports up to 40 tasks. Finish or remove older tasks before adding more.');return;}
      const assigneeUid=document.getElementById('studio-task-assignee')?.value||''; const member=(nexusActiveStudio.members||[]).find(m=>m.uid===assigneeUid);
      tasks.unshift({id:nexusToolkitId(),title,status:'todo',assigneeUid,assigneeName:member?.name||member?.email||'Unassigned',createdAt:Date.now(),createdBy:currentUser.uid,createdByName:nexusNameForCurrentUser()});
      try{await nexusStudioPatch({tasks},'Task added');input.value='';}catch(err){showModal('Could not add task',err.message||'Check Studio workspace rules.');}
    };
    window.cycleStudioTask = async (id) => { if(!window.nexusStudioCanEdit()) return; const tasks=(nexusActiveStudio?.tasks||[]).map(t=>t.id!==id?t:{...t,status:t.status==='todo'?'doing':t.status==='doing'?'done':'todo'}); try{await nexusStudioPatch({tasks},'Task status updated');}catch(err){showModal('Task update failed',err.message||'Check Studio workspace rules.');} };
    window.deleteStudioTask = async (id) => { if(!window.nexusStudioCanEdit()||!confirm('Delete this task?')) return; const tasks=(nexusActiveStudio?.tasks||[]).filter(t=>t.id!==id); try{await nexusStudioPatch({tasks},'Task deleted');}catch(err){showModal('Task delete failed',err.message||'Check Studio workspace rules.');} };
    window.requestStudioReview = async () => {
      if(!nexusStudioCanReview()){showModal('Review role required','Ask the owner to make you a Tester or Developer.');return;}
      const editor=String(document.getElementById('studio-code-editor')?.value||''); const saved=String(nexusActiveStudio?.code||''); const diffLines=editor.split('\n').filter((line,i)=>line!==saved.split('\n')[i]).length; const note=String(document.getElementById('studio-review-note')?.value||'').trim().slice(0,180);
      const reviews=Array.isArray(nexusActiveStudio?.reviewRequests)?[...nexusActiveStudio.reviewRequests]:[]; if(reviews.length>=20){showModal('Review limit reached','This lightweight queue keeps the latest 20 requests. Ask the team to close or archive older requests.');return;}
      reviews.unshift({id:nexusToolkitId(),summary:note||`Please review the latest edits (${Math.min(diffLines,999)} changed line positions).`,status:'open',createdAt:Date.now(),createdBy:currentUser.uid,createdByName:nexusNameForCurrentUser(),comments:[]});
      try{await nexusStudioPatch({reviewRequests:reviews},'Review requested');const i=document.getElementById('studio-review-note');if(i)i.value='';}catch(err){showModal('Review request failed',err.message||'Check Studio workspace rules.');}
    };
    window.completeStudioReview = async (id) => { if(!window.nexusStudioCanEdit()) return; const reviewRequests=(nexusActiveStudio?.reviewRequests||[]).map(r=>r.id===id?{...r,status:'reviewed',reviewedAt:Date.now(),reviewedBy:nexusNameForCurrentUser()}:r); try{await nexusStudioPatch({reviewRequests},'Review marked complete');}catch(err){showModal('Review update failed',err.message||'Check Studio workspace rules.');} };
    window.commentStudioReview = async (id) => { if(!nexusStudioCanReview()) return; const text=String(prompt('Feedback for this code review (max 500 characters):')||'').trim().slice(0,500); if(!text)return; const reviewRequests=(nexusActiveStudio?.reviewRequests||[]).map(r=>r.id!==id?r:{...r,comments:[...(Array.isArray(r.comments)?r.comments:[]),{by:nexusNameForCurrentUser(),uid:currentUser.uid,text,at:Date.now()}].slice(-10)}); try{await nexusStudioPatch({reviewRequests},'Feedback added');}catch(err){showModal('Feedback failed',err.message||'Check Studio workspace rules.');} };
    window.addStudioAsset = async (e) => { e.preventDefault(); if(!window.nexusStudioCanEdit()){showModal('Developer role required','Only Developers can edit shared assets.');return;} const label=String(document.getElementById('studio-asset-label')?.value||'').trim().slice(0,60); const url=normalizeHttpUrl(document.getElementById('studio-asset-url')?.value||''); if(!label||!url){showModal('Invalid asset link','Enter an asset name and valid HTTP/HTTPS URL.');return;} const assets=Array.isArray(nexusActiveStudio?.assetLinks)?[...nexusActiveStudio.assetLinks]:[]; if(assets.some(a=>a.url===url)){showToast('Already linked','This asset URL is already listed.','ph-link','slate');return;} if(assets.length>=20){showModal('Asset limit reached','This project supports up to 20 hosted asset links to keep workspace documents small.');return;} assets.push({label,url,addedAt:Date.now(),addedBy:currentUser.uid}); try{await nexusStudioPatch({assetLinks:assets},'Asset link added');document.getElementById('studio-asset-label').value='';document.getElementById('studio-asset-url').value='';}catch(err){showModal('Could not add asset',err.message||'Check Studio workspace rules.');} };
    window.removeStudioAsset = async (index) => { if(!window.nexusStudioCanEdit()||!confirm('Remove this asset link?')) return; const assetLinks=[...(nexusActiveStudio?.assetLinks||[])]; assetLinks.splice(index,1); try{await nexusStudioPatch({assetLinks},'Asset link removed');}catch(err){showModal('Could not remove asset',err.message||'Check Studio workspace rules.');} };
    window.saveStudioStage = async () => {
      if(!window.nexusStudioCanEdit()){showModal('Developer role required','Only Owners and Developers can save staging builds.');return;}
      const code=String(document.getElementById('studio-code-editor')?.value||''); if(!code){showModal('No code','Put code in the editor first.');return;}
      const stageBytes=new TextEncoder().encode(code).length; const mainBytes=new TextEncoder().encode(String(nexusActiveStudio.code||'')).length;
      if(stageBytes>150000||stageBytes+mainBytes>650000){showModal('Staging build too large','To keep the shared Firestore document lightweight, the staging code limit is 150 KB and combined code must stay below 650 KB. Host large media separately.');return;}
      if(!confirm('Save this source as the shared private staging build? It will replace the previous staging build for this project.'))return;
      try{await nexusStudioPatch({stagingCode:code,stagingUpdatedAt:Date.now(),stagingUpdatedByName:nexusNameForCurrentUser()},'Staging build saved');}catch(err){showModal('Could not save staging build',err.message||'Check Studio workspace rules.');}
    };
    window.previewStudioStage = () => { if(!nexusActiveStudio?.stagingCode){showToast('No staging build','Save a staging build first.','ph-flask','amber');return;} const frame=document.getElementById('studio-live-preview'); if(frame) frame.srcdoc=String(nexusActiveStudio.stagingCode); showToast('Staging preview loaded','This preview uses the last saved staging code, not your current edits.','ph-play-circle','violet'); };
    window.prepareStudioPublish = () => {
      if(!nexusActiveStudio||!window.nexusStudioCanEdit()){showModal('Developer role required','Only Owners and Developers can prepare a release.');return;}
      const p=nexusActiveStudio; const code=String(document.getElementById('studio-code-editor')?.value||''); if(!code.trim()){showModal('No source code','Add code to the project before preparing a release.');return;}
      const existing=(window.apps||[]).find(a=>a.__storeDoc&&a.authorId===currentUser.uid&&String(a.title||'').trim().toLowerCase()===String(p.projectName||'').trim().toLowerCase()&&a.payloadType==='code');
      window.navigate('upload', existing?.id);
      setTimeout(()=>{
        const put=(id,val)=>{const el=document.getElementById(id);if(el)el.value=val;};
        put('app-title',p.projectName||'Nexus Studio Project'); put('app-developer',currentUser.customDisplayName||currentUser.displayName||p.ownerName||'Nexus Developer'); put('app-description',existing?.description||`A web app built in Nexus Studio: ${p.projectName||'Nexus Studio Project'}.`); put('app-code',code); put('app-changelog',existing?`Studio update · ${new Date().toLocaleDateString()}`:'Initial Studio release');
        if(existing){const parts=String(existing.version||'1.0.0').split('.').map(x=>parseInt(x,10));if(parts.length>=3&&parts.every(Number.isFinite))put('app-version',`${parts[0]}.${parts[1]}.${parts[2]+1}`);}
        payloadType='code'; updatePayloadToggleUI(); const preview=document.getElementById('ide-preview-frame'); if(preview)preview.srcdoc=code;
        showToast('Release prepared','Review the listing and add the required icon and screenshot before publishing. Nothing has been published yet.','ph-rocket-launch','emerald');
      },80);
    };
    window.saveStudioDemoUrl = async () => {
      const id=String(document.getElementById('studio-feature-app-select')?.value||''); const app=(window.apps||[]).find(a=>String(a.id)===id);
      if(!app||!app.__storeDoc||app.authorId!==currentUser?.uid){showModal('Choose your published app','The demo link can only be changed on your own published public apps.');return;}
      const raw=String(document.getElementById('studio-demo-url')?.value||'').trim(); const url=raw?normalizeHttpUrl(raw):''; if(raw&&!url){showModal('Invalid demo URL','Use a valid http:// or https:// demo address.');return;}
      try{await updateDoc(doc(db,'artifacts',appId,'public','data','uploaded_apps',String(app.id)),{demoUrl:url, demoUpdatedAt:Date.now()}); app.demoUrl=url; renderDetailsIfSelectedSafe(app.id); showToast(url?'Interactive demo saved':'Demo link removed',url?'The Store listing can now open this demo in a sandboxed preview.':'The interactive demo link was removed.','ph-game-controller','emerald');}
      catch(err){console.error(err);showModal('Could not save demo link','Check the existing uploaded_apps owner-update rule.');}
    };
    window.saveStudioPublicStats = async () => {
      const id=String(document.getElementById('studio-feature-app-select')?.value||''); const app=(window.apps||[]).find(a=>String(a.id)===id);
      if(!app||!app.__storeDoc||app.authorId!==currentUser?.uid){showModal('Choose your published app','Public statistics can only be changed on your own published public apps.');return;}
      const enabled=!!document.getElementById('studio-public-stats-enabled')?.checked;
      try{await updateDoc(doc(db,'artifacts',appId,'public','data','uploaded_apps',String(app.id)),{publicStatsEnabled:enabled}); app.publicStatsEnabled=enabled; renderDetailsIfSelectedSafe(app.id); showToast(enabled?'Public stats enabled':'Public stats hidden',enabled?'The listing will show recorded downloads, ratings and public release count.':'The public statistics panel is now hidden.','ph-chart-bar','cyan');}
      catch(err){console.error(err);showModal('Could not save statistics setting','Check the existing uploaded_apps owner-update rule.');}
    };
