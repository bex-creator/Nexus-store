'use strict';
    window.refreshStudioWorkspaceList = async () => {
      const list = document.getElementById('studio-workspace-list');
      if (!list) return;
      if (!currentUser || !db) { list.innerHTML = '<p class="text-xs text-slate-500">Sign in to create and access studio projects.</p>'; return; }
      list.innerHTML = '<p class="text-xs text-slate-500">Loading workspaces…</p>';
      try {
        const col = nexusStudioProjectsCollection();
        const [ownedSnap, memberSnap] = await Promise.all([
          getDocs(query(col, where('ownerUid', '==', currentUser.uid))),
          getDocs(query(col, where('memberUids', 'array-contains', currentUser.uid)))
        ]);
        const items = new Map();
        [...ownedSnap.docs, ...memberSnap.docs].forEach(d => items.set(d.id, { id: d.id, ...d.data() }));
        nexusStudioProjects = [...items.values()].sort((a,b)=>(b.updatedAt||b.createdAt||0)-(a.updatedAt||a.createdAt||0));
        if (!nexusStudioProjects.length) {
          list.innerHTML = '<p class="text-xs text-slate-500 rounded-xl border border-dashed border-slate-700 p-3">No studio projects yet. Create one above.</p>';
        } else {
          list.innerHTML = nexusStudioProjects.map(p => {
            const active = nexusActiveStudio?.id === p.id;
            const owner = p.ownerUid === currentUser.uid;
            const members = Array.isArray(p.memberUids) ? p.memberUids.length : 1;
            return `<button data-click="openStudioProject" data-arg="${sanitizeHTML(p.id)}" class="w-full text-left rounded-xl border ${active ? 'border-cyan-400 bg-cyan-500/10' : 'border-slate-700 bg-slate-950/50 hover:border-slate-500'} p-3"><span class="block font-bold text-sm text-white truncate">${sanitizeHTML(p.projectName || 'Untitled project')}</span><span class="block text-[10px] text-slate-500 mt-1">${owner ? 'Owner' : 'Collaborator'} · ${members} member${members===1?'':'s'} · ${p.updatedAt ? new Date(p.updatedAt).toLocaleDateString() : 'Not saved yet'}</span></button>`;
          }).join('');
        }
        nexusPopulateStudioImportApps();
      } catch (err) {
        console.error('Studio workspace list failed:', err);
        list.innerHTML = '<p class="rounded-xl border border-rose-500/20 p-3 text-xs text-rose-200">Could not load shared projects. Add the studio_workspaces Firestore rules from the accompanying rules file.</p>';
      }
    };

    const nexusRenderActiveStudio = () => {
      const shell = document.getElementById('studio-editor-shell');
      const empty = document.getElementById('studio-editor-empty');
      const editor = document.getElementById('studio-code-editor');
      const p = nexusActiveStudio;
      if (!p) { shell?.classList.add('hidden'); empty?.classList.remove('hidden'); return; }
      empty?.classList.add('hidden'); shell?.classList.remove('hidden');
      const title = document.getElementById('studio-active-title');
      const meta = document.getElementById('studio-active-meta');
      const status = document.getElementById('studio-save-status');
      const owner = p.ownerUid === currentUser?.uid;
      const activeMember = (Array.isArray(p.members) ? p.members : []).find(m => m.uid === currentUser?.uid);
      const role = owner ? 'owner' : ((p.memberRoles && p.memberRoles[currentUser?.uid]) || activeMember?.role || 'developer');
      const canEdit = owner || role === 'developer';
      const canReview = canEdit || role === 'tester';
      if (title) title.textContent = p.projectName || 'Untitled project';
      const toolbarName = document.getElementById('studio-fullscreen-project-name'); if (toolbarName) toolbarName.textContent = p.projectName || 'Nexus Studio';
      if (meta) meta.textContent = `${owner ? 'Project owner' : 'Shared with you'} · Last update ${p.updatedAt ? new Date(p.updatedAt).toLocaleString() : 'not saved yet'}`;
      const invite = document.getElementById('studio-invite-email');
      if (invite) invite.disabled = !owner;
      const roleSelect = document.getElementById('studio-invite-role'); if (roleSelect) roleSelect.disabled = !owner;
      const inviteBtn = invite?.form?.querySelector('button[type="submit"]');
      if (inviteBtn) inviteBtn.disabled = !owner;
      const ownerBadge = document.getElementById('studio-owner-badge');
      if (ownerBadge) ownerBadge.textContent = owner ? 'Owner · full access' : `${role.charAt(0).toUpperCase() + role.slice(1)} · ${canEdit ? 'can edit' : canReview ? 'preview/review' : 'read only'}`;
      const roleStatus = document.getElementById('studio-role-status'); if (roleStatus) roleStatus.textContent = `${role.toUpperCase()}${canEdit ? ' · edit enabled' : ' · view only'}`;
      if (editor && !editor.matches(':focus')) editor.value = String(p.code || '');
      if (editor) editor.disabled = !canEdit;
      document.querySelectorAll('[data-submit="createStudioTask"], [data-submit="addStudioAsset"]').forEach(form => form.querySelectorAll('input,select,button').forEach(el => el.disabled = !canEdit));
      const reviewBtn = document.querySelector('[data-click="requestStudioReview"]'); if (reviewBtn) reviewBtn.disabled = !canReview;
      const stagingBtn = document.querySelector('[data-click="saveStudioStage"]'); if (stagingBtn) stagingBtn.disabled = !canEdit;
      const publishBtn = document.querySelector('[data-click="prepareStudioPublish"]'); if (publishBtn) publishBtn.disabled = !owner && role !== 'developer';
      const members = document.getElementById('studio-team-members');
      const memberData = Array.isArray(p.members) ? p.members : [];
      if (members) members.innerHTML = memberData.map(m => { const roleName = m.uid === p.ownerUid ? 'owner' : ((p.memberRoles && p.memberRoles[m.uid]) || m.role || 'developer'); const safeUid = sanitizeHTML(m.uid || ''); return `<span class="inline-flex items-center gap-2 rounded-full border border-slate-700 bg-slate-950/70 px-3 py-2 text-xs text-slate-200">${sanitizeHTML(m.name || m.email || 'Developer')} · ${sanitizeHTML(roleName)}${owner && m.uid !== p.ownerUid ? ` <button data-click="cycleStudioRole" data-arg="${safeUid}" title="Cycle role: Developer → Tester → Viewer" class="text-cyan-300 underline">Change role</button><button data-click="removeStudioDeveloper" data-arg="${safeUid}" title="Remove developer" class="text-rose-300"><i class="ph-bold ph-x"></i></button>` : ''}</span>`; }).join('') || '<span class="text-xs text-slate-500">No team details available.</span>';
      if (status && !nexusStudioSaving) status.textContent = `Saved · ${p.updatedAt ? new Date(p.updatedAt).toLocaleTimeString() : 'new project'}${p.updatedByName ? ` · ${p.updatedByName}` : ''}`;
      const remote = document.getElementById('studio-remote-change');
      if (remote) remote.classList.toggle('hidden', nexusStudioRemoteCode === null);
      document.getElementById('studio-workspace-list')?.querySelectorAll('button[data-click="openStudioProject"]').forEach(b => b.classList.toggle('border-cyan-400', b.dataset.arg === p.id));
      window.renderStudioToolkit?.();
      window.runStudioPreview();
    };

    window.createStudioWorkspace = async (e) => {
      e.preventDefault();
      if (!currentUser || !db || currentUserStatus !== 'active') { showModal('Account Required', 'Sign in with an active account to create a Studio workspace.'); return; }
      const input = document.getElementById('studio-new-project-name');
      const projectName = String(input?.value || '').trim().slice(0,70);
      if (!projectName) return;
      try {
        const me = systemUsers.find(u => u.uid === currentUser.uid) || {};
        const member = { uid: currentUser.uid, email: String(currentUser.email || ''), name: currentUser.customDisplayName || me.username || me.displayName || 'Studio Owner' };
        const newProject = { projectName, ownerUid: currentUser.uid, ownerEmail: String(currentUser.email || '').toLowerCase(), ownerName: member.name, memberUids: [currentUser.uid], members: [{ ...member, role: 'owner' }], memberRoles: { [currentUser.uid]: 'owner' }, code: nexusDefaultCode(projectName), tasks: [], reviewRequests: [], assetLinks: [], createdAt: Date.now(), updatedAt: Date.now(), updatedBy: currentUser.uid, updatedByName: member.name };
        const ref = await addDoc(nexusStudioProjectsCollection(), newProject);
        input.value = '';
        try {
          await nexusStudioSyncRealtimeMeta({ id: ref.id, ...newProject });
          await rtdbSet(nexusStudioCodeRef(ref.id), { content: newProject.code, updatedAt: Date.now(), updatedBy: currentUser.uid, updatedByName: member.name, revision: 1 });
        } catch (rtErr) { console.warn('Realtime DB room seeding failed:', rtErr); showToast('Workspace created · realtime setup needed', 'The project exists, but check that Realtime Database is enabled and its rules file is installed.', 'ph-warning-circle', 'amber'); }
        await window.refreshStudioWorkspaceList();
        await window.openStudioProject(ref.id);
        showToast('Workspace created', 'Your shared code project is ready.', 'ph-code', 'cyan');
      } catch (err) {
        console.error('Studio project create failed:', err);
        showModal('Could Not Create Workspace', 'Firestore denied creation. Add the studio_workspaces rules from the accompanying rules file.');
      }
    };

    window.openStudioProject = async (projectId) => {
      if (!currentUser || !db) return;
      try {
        if (nexusActiveStudio && nexusStudioDocsDirty) {
          const docsSaved = await window.saveStudioProjectDocs({ silent: true });
          if (!docsSaved && nexusStudioDocsDirty) throw new Error('Save or resolve the project-doc conflict before switching projects.');
        }
        const ref = nexusStudioProjectRef(projectId);
        const snap = await getDoc(ref);
        if (!snap.exists()) throw new Error('This project was deleted or is no longer available.');
        const data = snap.data();
        if (data.ownerUid !== currentUser.uid && !(Array.isArray(data.memberUids) && data.memberUids.includes(currentUser.uid))) throw new Error('You are not a member of this studio project.');
        if (nexusStudioUnsubscribe) { nexusStudioUnsubscribe(); nexusStudioUnsubscribe = null; }
        nexusStudioStopRealtimeListeners();
        nexusStudioLocalDirty = false;
        nexusActiveStudio = { id: snap.id, ...data, tasks: Array.isArray(data.tasks) ? data.tasks : [], reviewRequests: Array.isArray(data.reviewRequests) ? data.reviewRequests : [], assetLinks: Array.isArray(data.assetLinks) ? data.assetLinks : [] };
        if (!nexusActiveStudio.memberRoles) { nexusActiveStudio.memberRoles = {}; (nexusActiveStudio.members || []).forEach(m => { nexusActiveStudio.memberRoles[m.uid] = m.uid === nexusActiveStudio.ownerUid ? 'owner' : (m.role || 'developer'); }); }
        nexusStudioLastSavedCode = String(data.code || '');
        nexusStudioRemoteCode = null;
        nexusStudioLocalDirty = false;
        nexusStudioRevision = 0;
        nexusStudioLocalBaseRevision = 0;
        nexusStudioRemoteRevision = 0;
        nexusStudioSavingCode = null;
        nexusStudioSaveRequested = false;
        nexusRenderActiveStudio();
        await window.refreshStudioWorkspaceList();
        nexusRenderActiveStudio();
        nexusStudioUnsubscribe = onSnapshot(ref, (latest) => {
          if (!latest.exists()) { nexusActiveStudio = null; nexusRenderActiveStudio(); return; }
          const next = { id: latest.id, ...latest.data() };
          if (!next.memberRoles) { next.memberRoles = {}; (next.members || []).forEach(m => { next.memberRoles[m.uid] = m.uid === next.ownerUid ? 'owner' : (m.role || 'developer'); }); }
          if (next.ownerUid !== currentUser?.uid && !(Array.isArray(next.memberUids) && next.memberUids.includes(currentUser?.uid))) {
            if (nexusStudioUnsubscribe) nexusStudioUnsubscribe();
            nexusStudioUnsubscribe = null; nexusActiveStudio = null; nexusRenderActiveStudio();
            showToast('Studio access removed', 'You are no longer a member of that workspace.', 'ph-lock-key', 'amber'); return;
          }
          nexusActiveStudio = next;
          // Firestore carries membership, tasks, reviews, and project metadata.
          // Shared source code itself is synchronized from Firebase Realtime Database.
          if (!nexusStudioRealtimeReady) {
            const editor = document.getElementById('studio-code-editor');
            const latestCode = String(next.code || '');
            if (editor && !nexusStudioLocalDirty && !editor.matches(':focus') && !nexusStudioSaving) {
              editor.value = latestCode; nexusStudioLastSavedCode = latestCode; nexusStudioRemoteCode = null; window.runStudioPreview();
            } else if (editor && latestCode !== editor.value && next.updatedBy !== currentUser.uid) {
              nexusStudioRemoteCode = latestCode;
            }
          }
          nexusRenderActiveStudio();
          const remote = document.getElementById('studio-remote-change');
          if (remote) remote.classList.toggle('hidden', nexusStudioRemoteCode === null);
          const saveStatus = document.getElementById('studio-save-status');
          if (saveStatus && !nexusStudioSaving && !nexusStudioRealtimeReady) saveStatus.textContent = nexusStudioRemoteCode === null ? `Firestore fallback · ${next.updatedByName || 'team member'}` : 'A teammate saved newer code. Load latest to resolve the conflict.';
          const topProjectName = document.getElementById('studio-fullscreen-project-name');
          if (topProjectName) topProjectName.textContent = next.projectName || 'Nexus Studio';
        }, (err) => {
          console.error('Studio workspace metadata listener failed:', err);
          const status = document.getElementById('studio-save-status');
          if (status) status.textContent = 'Workspace metadata sync unavailable. Check Firestore workspace read rules.';
        });
        try {
          await nexusStudioEnsureRealtimeRoom(nexusActiveStudio);
          nexusStudioAttachRealtimeListeners(nexusActiveStudio);
          const topStatus = document.getElementById('studio-fullscreen-sync-state');
          if (topStatus) topStatus.textContent = 'Realtime Database · connecting…';
        } catch (rtErr) {
          console.warn('Studio Realtime Database setup failed:', rtErr);
          nexusStudioRealtimeReady = false;
          const status = document.getElementById('studio-save-status');
          const topStatus = document.getElementById('studio-fullscreen-sync-state');
          if (status) status.textContent = 'Realtime sync not ready. Legacy Firestore sync remains available; check the RTDB URL/rules to enable live collaboration.';
          if (topStatus) topStatus.textContent = 'Realtime Database setup needed';
          showToast('Realtime sync setup needed', rtErr.message || 'Enable Realtime Database and add the supplied rules.', 'ph-warning-circle', 'amber');
        }
      } catch (err) {
        console.error('Opening Studio project failed:', err);
        showModal('Could Not Open Project', err.message || 'Check the studio_workspaces Firestore read rules.');
      }
    };

    window.inviteStudioDeveloper = async (e) => {
      e.preventDefault();
      if (!currentUser || !nexusActiveStudio || nexusActiveStudio.ownerUid !== currentUser.uid) { showModal('Owner Permission Required', 'Only the owner of this studio project can invite developers.'); return; }
      const input = document.getElementById('studio-invite-email');
      const email = String(input?.value || '').trim().toLowerCase();
      if (!email || email === String(currentUser.email || '').toLowerCase()) { showModal('Invalid Developer', 'Enter the exact email of another existing Nexus Store account.'); return; }
      const roleInput = document.getElementById('studio-invite-role');
      const requestedRole = ['developer', 'tester', 'viewer'].includes(roleInput?.value) ? roleInput.value : 'developer';
      const user = await nexusFindUserByEmail(email);
      if (!user) { showModal('Developer Not Found', 'That email does not match an existing non-guest Nexus Store account. Ask them to sign up and verify the email first.'); return; }
      if ((nexusActiveStudio.memberUids || []).includes(user.uid)) { showToast('Already on the team', 'That developer already has access to this project.', 'ph-users-three', 'slate'); return; }
      try {
        const members = Array.isArray(nexusActiveStudio.members) ? [...nexusActiveStudio.members] : [];
        members.push({ uid: user.uid, email, name: user.customDisplayName || user.username || user.displayName || email, role: requestedRole });
        const uids = [...new Set([...(nexusActiveStudio.memberUids || [nexusActiveStudio.ownerUid]), user.uid])];
        const memberRoles = { ...(nexusActiveStudio.memberRoles || {}), [nexusActiveStudio.ownerUid]: 'owner', [user.uid]: requestedRole };
        await updateDoc(nexusStudioProjectRef(nexusActiveStudio.id), { memberUids: uids, members, memberRoles, updatedAt: Date.now(), updatedBy: currentUser.uid, updatedByName: currentUser.customDisplayName || currentUser.displayName || 'Owner' });
        try { await nexusStudioSyncRealtimeMeta({ ...nexusActiveStudio, memberUids: uids, members, memberRoles }); } catch (rtErr) { console.warn('Could not sync member permissions to RTDB:', rtErr); }
        input.value = '';
        Object.assign(nexusActiveStudio, { memberUids: uids, members, memberRoles });
        nexusRenderActiveStudio();
        await window.refreshStudioWorkspaceList();
        try { await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'user_messages'), { recipientId: user.uid, text: `${currentUser.customDisplayName || currentUser.displayName || 'A developer'} added you to Studio project “${nexusActiveStudio.projectName}”. Open My Hub → Studio Code to collaborate.`, timestamp: Date.now(), read: false, sender: 'Nexus Studio', senderId: currentUser.uid }); } catch (_) {}
        showToast('Developer added', `${user.customDisplayName || user.username || email} can now open and edit this project's code.`, 'ph-users-three', 'violet');
      } catch (err) {
        console.error('Studio invite failed:', err);
        showModal('Could Not Add Developer', 'Firestore denied the member update. Add the studio_workspaces owner/member rules from the accompanying rules file.');
      }
    };

    window.removeStudioDeveloper = async (uid) => {
      if (!currentUser || !nexusActiveStudio || nexusActiveStudio.ownerUid !== currentUser.uid || uid === currentUser.uid) { showModal('Owner Permission Required', 'Only the owner can remove another developer.'); return; }
      const member = (nexusActiveStudio.members || []).find(m => m.uid === uid);
      if (!member) return;
      if (!confirm(`Remove ${member.name || member.email || 'this developer'} from this project?`)) return;
      try {
        const members = (nexusActiveStudio.members || []).filter(m => m.uid !== uid);
        const memberUids = (nexusActiveStudio.memberUids || []).filter(id => id !== uid);
        const memberRoles = { ...(nexusActiveStudio.memberRoles || {}) }; delete memberRoles[uid];
        await updateDoc(nexusStudioProjectRef(nexusActiveStudio.id), { members, memberUids, memberRoles, updatedAt: Date.now(), updatedBy: currentUser.uid, updatedByName: currentUser.customDisplayName || currentUser.displayName || 'Owner' });
        try { await nexusStudioSyncRealtimeMeta({ ...nexusActiveStudio, members, memberUids, memberRoles }); } catch (rtErr) { console.warn('Could not update RTDB membership after removal:', rtErr); }
        Object.assign(nexusActiveStudio, { members, memberUids, memberRoles }); nexusRenderActiveStudio(); await window.refreshStudioWorkspaceList();
        showToast('Developer removed', 'Their access to this workspace has been revoked.', 'ph-user-minus', 'slate');
      } catch (err) { console.error(err); showModal('Could Not Remove Developer', 'Check the owner write rules for studio_workspaces.'); }
    };

    window.runStudioPreview = () => {
      const editor = document.getElementById('studio-code-editor');
      const frame = document.getElementById('studio-live-preview');
      if (editor && frame && nexusActiveStudio) frame.srcdoc = editor.value || '<!doctype html><html><body style="font:16px system-ui;padding:24px">Empty project</body></html>';
    };
    window.saveStudioCodeNow = async () => {
      if (!currentUser || !nexusActiveStudio || !db) return;
      if (!window.nexusStudioCanEdit?.()) { showModal('Read-Only Studio Role', 'Your current Studio role cannot edit the source code. Ask the owner to grant Developer access.'); return; }
      if (nexusStudioSaving) { nexusStudioSaveRequested = true; return; }
      const projectId = nexusActiveStudio.id;
      const editor = document.getElementById('studio-code-editor');
      const status = document.getElementById('studio-save-status');
      const code = String(editor?.value || '');
      if (code.length > 250000) { if (status) status.textContent = 'Source is over the 250 KB workspace limit.'; return; }
      if (code === nexusStudioLastSavedCode) { nexusStudioLocalDirty = false; if (status) status.textContent = 'All changes saved.'; return; }
      if (nexusStudioRealtimeReady && nexusStudioRemoteCode !== null && !nexusStudioForceOverwrite) { if (status) status.textContent = 'A teammate version is newer. Choose Load latest or Keep mine before saving.'; return; }
      if (nexusStudioSaveTimer) { clearTimeout(nexusStudioSaveTimer); nexusStudioSaveTimer = null; }
      if (status) status.textContent = 'Saving shared code…';
      nexusStudioSaving = true;
      nexusStudioSavingCode = code;
      let completedWithoutError = false;
      try {
        const updatedAt = Date.now();
        const updatedByName = currentUser.customDisplayName || currentUser.displayName || 'Developer';
        if (nexusStudioRealtimeReady && rtdb) {
          const baseRevision = Math.max(0, Number(nexusStudioLocalBaseRevision || 0));
          const result = await rtdbRunTransaction(nexusStudioCodeRef(projectId), current => {
            const currentRevision = Number(current?.revision || 0);
            const currentContent = String(current?.content || '');
            // Accept identical content without another write. If a teammate advanced the
            // revision after this buffer's base revision, abort rather than overwrite it.
            if (!nexusStudioForceOverwrite && current && currentRevision !== baseRevision) {
              if (currentContent === code) return current;
              return;
            }
            return { content: code, updatedAt, updatedBy: currentUser.uid, updatedByName, revision: currentRevision + 1 };
          }, { applyLocally: false });
          if (!result.committed) {
            const latest = result.snapshot.val() || {};
            nexusStudioRevision = Number(latest.revision || baseRevision);
            nexusStudioRemoteCode = String(latest.content || '');
            nexusStudioRemoteRevision = Number(latest.revision || baseRevision);
            document.getElementById('studio-remote-change')?.classList.remove('hidden');
            if (status) status.textContent = 'Conflict detected: a teammate saved first. Load latest or confirm Keep mine.';
            return;
          }
          nexusStudioRevision = Number(result.snapshot.val()?.revision || baseRevision + 1);
          nexusStudioLocalBaseRevision = nexusStudioRevision;
          nexusStudioRemoteRevision = 0;
        } else {
          // Compatibility mode for projects where Realtime Database has not yet been enabled.
          await updateDoc(nexusStudioProjectRef(projectId), { code, updatedAt, updatedBy: currentUser.uid, updatedByName });
        }
        nexusStudioLastSavedCode = code;
        // Do not mark the buffer clean if the user typed again while the network write
        // was pending. This was the primary path for losing/interleaving fast edits.
        const latestBuffer = String(document.getElementById('studio-code-editor')?.value || '');
        nexusStudioLocalDirty = latestBuffer !== code;
        if (nexusActiveStudio && nexusActiveStudio.id === projectId) {
          Object.assign(nexusActiveStudio, { code, updatedAt, updatedBy: currentUser.uid, updatedByName });
        }
        if (status) status.textContent = nexusStudioRealtimeReady
          ? (nexusStudioLocalDirty ? `Saved revision ${nexusStudioRevision} · syncing newer edits…` : `Synced live · revision ${nexusStudioRevision}`)
          : (nexusStudioLocalDirty ? 'Saved snapshot · syncing newer edits…' : 'Saved to the shared workspace (Firestore fallback).');
        nexusStudioRemoteCode = null;
        nexusStudioRemoteRevision = 0;
        document.getElementById('studio-remote-change')?.classList.add('hidden');
        completedWithoutError = true;
      } catch (err) {
        console.error('Studio code save failed:', err);
        if (status) status.textContent = 'Save failed. Your edits remain local; check Realtime Database rules and connection.';
        showToast('Save failed', 'Your code remains in this editor. Copy or export it before leaving.', 'ph-warning-circle', 'rose');
      } finally {
        nexusStudioSaving = false;
        if (nexusStudioSavingCode === code) nexusStudioSavingCode = null;
        const queued = nexusStudioSaveRequested;
        nexusStudioSaveRequested = false;
        const latestBuffer = String(document.getElementById('studio-code-editor')?.value || '');
        const needsAnotherSave = completedWithoutError && nexusActiveStudio?.id === projectId &&
          (queued || (nexusStudioLocalDirty && latestBuffer !== nexusStudioLastSavedCode && nexusStudioRemoteCode === null));
        if (needsAnotherSave) {
          if (nexusStudioSaveTimer) clearTimeout(nexusStudioSaveTimer);
          nexusStudioSaveTimer = setTimeout(() => {
            nexusStudioSaveTimer = null;
            if (nexusActiveStudio?.id === projectId) void window.saveStudioCodeNow();
          }, 180);
        }
      }
    };
    window.keepLocalStudioCode = async () => {
      if (nexusStudioRemoteCode === null || !nexusStudioActiveEditorCanEdit()) return;
      if (!confirm('Overwrite the newer version saved by your teammate with your local code? A local recovery copy of both versions will be kept first.')) return;
      window.nexusStudioStoreSafetySnapshot(String(document.getElementById('studio-code-editor')?.value || ''), 'Local copy before Keep mine');
      window.nexusStudioStoreSafetySnapshot(String(nexusStudioRemoteCode || ''), `Remote copy before Keep mine r${nexusStudioRemoteRevision}`);
      nexusStudioForceOverwrite = true;
      nexusStudioRemoteCode = null;
      document.getElementById('studio-remote-change')?.classList.add('hidden');
      try { await window.saveStudioCodeNow(); } finally { nexusStudioForceOverwrite = false; }
    };
    function nexusStudioActiveEditorCanEdit() { return !!nexusActiveStudio && !!currentUser && !!window.nexusStudioCanEdit?.(); }
    window.loadRemoteStudioCode = () => {
      if (nexusStudioRemoteCode === null) return;
      const localEditor = document.getElementById('studio-code-editor');
      window.nexusStudioStoreSafetySnapshot(String(localEditor?.value || ''), 'Local copy before Load latest');
      const editor = document.getElementById('studio-code-editor');
      if (editor) editor.value = nexusStudioRemoteCode;
      nexusStudioLastSavedCode = String(nexusStudioRemoteCode);
      nexusStudioLocalDirty = false;
      nexusStudioLocalBaseRevision = Number(nexusStudioRemoteRevision || nexusStudioRevision || 0);
      nexusStudioRevision = nexusStudioLocalBaseRevision;
      nexusStudioRemoteRevision = 0;
      nexusStudioRemoteCode = null;
      document.getElementById('studio-remote-change')?.classList.add('hidden');
      const status = document.getElementById('studio-save-status');
      if (status) status.textContent = 'Loaded latest teammate version. Continue editing and save.';
      window.runStudioPreview();
    };
    window.downloadStudioCode = () => {
      const code = String(document.getElementById('studio-code-editor')?.value || '');
      if (!nexusActiveStudio || !code) { showModal('No Project Open', 'Open a Studio project before exporting HTML.'); return; }
      const blob = new Blob([code], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = `${String(nexusActiveStudio.projectName || 'nexus-project').replace(/[^A-Za-z0-9_-]+/g,'-').slice(0,60) || 'nexus-project'}.html`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    };
    window.importAppToStudio = async () => {
      const appSelect = document.getElementById('studio-import-app');
      const app = (window.apps || []).find(a => String(a.id) === String(appSelect?.value || ''));
      if (!app || app.authorId !== currentUser?.uid || app.payloadType !== 'code' || typeof app.code !== 'string') { showModal('Cannot Import App', 'Choose one of your own published HTML apps. URL-only apps cannot be imported as source code.'); return; }
      if (!nexusActiveStudio) {
        document.getElementById('studio-new-project-name').value = `${app.title} Editor`;
        showModal('Create a Studio Project', 'Create a project first, then choose this app again to load its source code.');
        return;
      }
      const editor = document.getElementById('studio-code-editor');
      if (editor) editor.value = app.code;
      await window.saveStudioCodeNow();
      window.runStudioPreview();
      showToast('Source loaded', `${app.title} source is now in this project's editor. Your published listing is unchanged until you publish a new version.`, 'ph-code', 'cyan');
    };
