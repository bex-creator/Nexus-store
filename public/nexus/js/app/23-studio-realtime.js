'use strict';
    // NEXUS CREATOR STUDIO IDE LOGIC
    let previewTimeout;
    document.getElementById('app-code').addEventListener('input', (e) => {
        clearTimeout(previewTimeout);
        
        const frame = document.getElementById('ide-preview-frame');
        const placeholder = document.getElementById('ide-preview-placeholder');
        
        if(e.target.value.trim() === '') {
            frame.srcdoc = '';
            placeholder.classList.remove('hidden');
            placeholder.classList.add('flex');
            placeholder.innerHTML = '<i class="ph-fill ph-code mb-2 text-4xl opacity-50"></i>Live Preview<span class="text-xs font-normal opacity-70 mt-1">Start typing code to render your app!</span>';
            return;
        }

        // Refresh the preview shortly after typing pauses, without recompiling on every keystroke.
        previewTimeout = setTimeout(() => {
            placeholder.classList.add('hidden');
            placeholder.classList.remove('flex');
            frame.srcdoc = e.target.value;
        }, 250);
    });


    // --- MY NEXUS HUB: LIBRARY, APP GIFTS, SHARED CODE STUDIO, BETA HUB, BACKUPS ---
    let nexusHubTab = 'library';
    let nexusLibraryFilter = 'all';
    let nexusStudioProjects = [];
    let nexusActiveStudio = null;
    let nexusStudioUnsubscribe = null;
    let nexusStudioSaveTimer = null;
    let nexusStudioRemoteCode = null;
    let nexusStudioLastSavedCode = '';
    let nexusStudioSaving = false;
    let nexusStudioCodeUnsubscribe = null;
    let nexusStudioPresenceUnsubscribe = null;
    let nexusStudioConnectedUnsubscribe = null;
    let nexusStudioDocsUnsubscribe = null;
    let nexusStudioDocsSaveTimer = null;
    let nexusStudioDocsDirty = false;
    let nexusStudioDocsSaving = false;
    let nexusStudioDocsLastSaved = '';
    let nexusStudioDocsRevision = 0;
    let nexusStudioDocsBaseRevision = 0;
    let nexusStudioDocsRemoteContent = null;
    let nexusStudioDocsRemoteRevision = 0;
    let nexusStudioDocsForceOverwrite = false;
    let nexusStudioConnectionRef = null;
    let nexusStudioRealtimeReady = false;
    let nexusStudioLocalDirty = false;
    let nexusStudioRevision = 0; // Latest server revision observed.
    let nexusStudioLocalBaseRevision = 0; // Revision this editor buffer is based on.
    let nexusStudioRemoteRevision = 0; // Newer remote snapshot awaiting resolution.
    let nexusStudioSaveRequested = false;
    let nexusStudioSavingCode = null;
    let nexusStudioPreviewTimer = null;
    let nexusStudioPresenceClientId = (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
    let nexusStudioDrawerHomes = null;
    let nexusStudioDrawerState = '';
    let nexusStudioTypingTimer = null;
    let nexusStudioForceOverwrite = false;
    let nexusStudioCursorPublishTimer = null;
    let nexusStudioTypingIdleTimer = null;
    let nexusStudioCursorWriteBusy = false;
    let nexusStudioCursorWriteQueued = false;
    let nexusStudioLastCursorWriteAt = 0;
    let nexusStudioLastPublishedCursorSignature = '';
    let nexusStudioTypingUntil = 0;
    let nexusStudioSessionBase = null;
    let nexusStudioPresenceValue = {};
    let nexusStudioLocalCursor = { line: 1, column: 1, typing: false, updatedAt: 0 };

    const nexusPrivateCollection = (name) => collection(db, 'artifacts', appId, 'private', 'data', name);
    const nexusStudioProjectsCollection = () => nexusPrivateCollection('studio_workspaces');
    const nexusStudioProjectRef = (id) => doc(db, 'artifacts', appId, 'private', 'data', 'studio_workspaces', String(id));
    const nexusStudioSafePathKey = (value) => String(value || 'default-app-id').replace(/[.#$\[\]\/]/g, '_');
    const nexusStudioRoomPath = (projectId, child = '') => `nexusStudioRooms/${nexusStudioSafePathKey(appId)}/${nexusStudioSafePathKey(projectId)}${child ? '/' + child : ''}`;
    const nexusStudioRtdbMeta = (project) => {
      const roles = { ...(project.memberRoles || {}) };
      const members = {};
      (Array.isArray(project.memberUids) ? project.memberUids : [project.ownerUid]).forEach(uid => { members[uid] = true; });
      (Array.isArray(project.members) ? project.members : []).forEach(m => { if (m && m.uid) roles[m.uid] = m.uid === project.ownerUid ? 'owner' : (roles[m.uid] || m.role || 'developer'); });
      roles[project.ownerUid] = 'owner'; members[project.ownerUid] = true;
      return { ownerUid: project.ownerUid, memberUids: members, memberRoles: roles, projectName: String(project.projectName || 'Untitled project').slice(0,70), updatedAt: Date.now() };
    };
    const nexusStudioCodeRef = (projectId) => rtdbRef(rtdb, nexusStudioRoomPath(projectId, 'code'));
    const nexusStudioDocsRef = (projectId) => rtdbRef(rtdb, nexusStudioRoomPath(projectId, 'docs'));
    const nexusStudioMetaRef = (projectId) => rtdbRef(rtdb, nexusStudioRoomPath(projectId, 'meta'));
    const nexusStudioDefaultDocs = (project) => `# ${String(project?.projectName || 'Nexus Studio Project').replace(/[\r\n#]/g, ' ').slice(0, 70)}\n\n## Overview\nDescribe what this app does and who it is for.\n\n## Run / Preview\nOpen the project in Nexus Studio and choose Preview.\n\n## Implementation notes\n- Add architecture decisions and important details here.\n\n## TODO\n- [ ] Add setup steps\n- [ ] Document important features\n`; 
    const nexusStudioDocsDraftKey = (projectId) => `nexus_studio_docs_draft_v1_${currentUser?.uid || 'guest'}_${String(projectId || '').replace(/[^A-Za-z0-9_-]/g,'_')}`;
    async function nexusStudioSyncRealtimeMeta(project) {
      if (!rtdb || !currentUser) throw new Error('Realtime Database is not initialized. Check databaseURL and enable Realtime Database in Firebase Console.');
      if (project.ownerUid !== currentUser.uid) throw new Error('Only the project owner can sync Studio permissions.');
      await rtdbSet(nexusStudioMetaRef(project.id), nexusStudioRtdbMeta(project));
    }
    async function nexusStudioEnsureRealtimeRoom(project) {
      if (!rtdb) throw new Error('Realtime Database is unavailable. Check the exact databaseURL in Firebase Console.');
      if (project.ownerUid === currentUser.uid) {
        await nexusStudioSyncRealtimeMeta(project);
        const codeSnapshot = await rtdbGet(nexusStudioCodeRef(project.id));
        if (!codeSnapshot.exists()) await rtdbSet(nexusStudioCodeRef(project.id), { content: String(project.code || nexusDefaultCode(project.projectName)), updatedAt: Date.now(), updatedBy: currentUser.uid, updatedByName: nexusNameForCurrentUser(), revision: 1 });
        const docsSnapshot = await rtdbGet(nexusStudioDocsRef(project.id));
        if (!docsSnapshot.exists()) await rtdbSet(nexusStudioDocsRef(project.id), { content: nexusStudioDefaultDocs(project), updatedAt: Date.now(), updatedBy: currentUser.uid, updatedByName: nexusNameForCurrentUser(), revision: 1 });
      } else {
        const codeSnapshot = await rtdbGet(nexusStudioCodeRef(project.id));
        const docsSnapshot = await rtdbGet(nexusStudioDocsRef(project.id));
        if (!codeSnapshot.exists() || !docsSnapshot.exists()) throw new Error('The project owner needs to open this workspace once to initialize real-time collaboration and project docs.');
      }
    }
    function nexusStudioStopRealtimeListeners() {
      [nexusStudioCodeUnsubscribe, nexusStudioPresenceUnsubscribe, nexusStudioConnectedUnsubscribe, nexusStudioDocsUnsubscribe].forEach(fn => { try { fn && fn(); } catch (_) {} });
      nexusStudioCodeUnsubscribe = nexusStudioPresenceUnsubscribe = nexusStudioConnectedUnsubscribe = nexusStudioDocsUnsubscribe = null;
      if (nexusStudioDocsSaveTimer) { clearTimeout(nexusStudioDocsSaveTimer); nexusStudioDocsSaveTimer = null; }
      if (nexusStudioCursorPublishTimer) { clearTimeout(nexusStudioCursorPublishTimer); nexusStudioCursorPublishTimer = null; }
      if (nexusStudioTypingIdleTimer) { clearTimeout(nexusStudioTypingIdleTimer); nexusStudioTypingIdleTimer = null; }
      if (nexusStudioConnectionRef) { try { void rtdbRemove(nexusStudioConnectionRef); } catch (_) {} nexusStudioConnectionRef = null; }
      nexusStudioSessionBase = null; nexusStudioPresenceValue = {}; nexusStudioCursorWriteQueued = false;
      nexusStudioLastPublishedCursorSignature = '';
      nexusStudioRemoteCode = null; nexusStudioRemoteRevision = 0; nexusStudioLocalBaseRevision = 0; nexusStudioSaveRequested = false;
      nexusStudioDocsRemoteContent = null; nexusStudioDocsRemoteRevision = 0; nexusStudioDocsDirty = false; nexusStudioDocsRevision = 0; nexusStudioDocsBaseRevision = 0; nexusStudioDocsSaving = false; nexusStudioDocsForceOverwrite = false;
      const activity = document.getElementById('studio-collaborator-activity'); if (activity) activity.innerHTML = '<span class="studio-collab-muted">Open a shared project to see your team here.</span>';
      const cursorLayer = document.getElementById('studio-remote-cursors'); if (cursorLayer) cursorLayer.replaceChildren();
      nexusStudioRealtimeReady = false;
    }
    function nexusStudioCursorColor(uid) {
      const palette = ['#22d3ee', '#a78bfa', '#fb7185', '#fbbf24', '#34d399', '#60a5fa', '#f472b6'];
      let hash = 0; for (const ch of String(uid || 'x')) hash = ((hash * 31) + ch.charCodeAt(0)) | 0;
      return palette[Math.abs(hash) % palette.length];
    }
    function nexusStudioCursorFromEditor() {
      const editor = document.getElementById('studio-code-editor');
      if (!editor) return { line: 1, column: 1, selectionStart: 0 };
      const pos = Number(editor.selectionStart || 0);
      const before = String(editor.value || '').slice(0, pos);
      const line = (before.match(/\n/g) || []).length + 1;
      const lastBreak = before.lastIndexOf('\n');
      const column = before.length - lastBreak;
      return { line, column, selectionStart: pos };
    }
    // Local recovery snapshots are kept in this browser only; these do not create database writes.
    // The version list is intentionally bounded by the existing nexusWriteVersions() helper.
    window.nexusStudioStoreSafetySnapshot = (codeValue, reason = 'Safety snapshot') => {
      try {
        if (!nexusActiveStudio || !currentUser) return false;
        const code = String(codeValue ?? '');
        if (!code || new TextEncoder().encode(code).length > 260000) return false;
        const all = nexusReadVersions();
        const duplicate = all.find(v => v.projectId === nexusActiveStudio.id && v.code === code);
        if (duplicate) return true;
        const now = Date.now();
        const entry = {
          projectId: nexusActiveStudio.id,
          projectName: String(nexusActiveStudio.projectName || 'Project'),
          code,
          label: `${String(reason).slice(0, 48)} · ${new Date(now).toLocaleString()}`,
          createdAt: now,
          createdBy: nexusNameForCurrentUser()
        };
        return nexusWriteVersions([entry, ...all].slice(0, 8));
      } catch (err) {
        console.warn('Studio recovery snapshot could not be saved locally:', err);
        return false;
      }
    };

    // Calculate a single contiguous edit from a common base. This stays linear-time even for large files.
    function nexusStudioDiffHunk(baseValue, changedValue) {
      const base = String(baseValue ?? '');
      const changed = String(changedValue ?? '');
      let start = 0;
      const maxPrefix = Math.min(base.length, changed.length);
      while (start < maxPrefix && base.charCodeAt(start) === changed.charCodeAt(start)) start++;
      let suffix = 0;
      while (suffix < base.length - start && suffix < changed.length - start &&
        base.charCodeAt(base.length - 1 - suffix) === changed.charCodeAt(changed.length - 1 - suffix)) suffix++;
      return { start, end: base.length - suffix, replacement: changed.slice(start, changed.length - suffix) };
    }

    // Merge two independent, single-range edits. If their changed ranges overlap, return null
    // and keep the existing explicit conflict flow rather than guessing and risking source loss.
    function nexusStudioTryMergeIndependentEdits(baseValue, localValue, remoteValue) {
      const base = String(baseValue ?? '');
      const local = String(localValue ?? '');
      const remote = String(remoteValue ?? '');
      if (local === remote) return local;
      if (local === base) return remote;
      if (remote === base) return local;
      const localEdit = nexusStudioDiffHunk(base, local);
      const remoteEdit = nexusStudioDiffHunk(base, remote);
      const localInsert = localEdit.start === localEdit.end;
      const remoteInsert = remoteEdit.start === remoteEdit.end;
      let overlaps = false;
      if (localInsert && remoteInsert) overlaps = localEdit.start === remoteEdit.start;
      else if (localInsert) overlaps = localEdit.start >= remoteEdit.start && localEdit.start <= remoteEdit.end;
      else if (remoteInsert) overlaps = remoteEdit.start >= localEdit.start && remoteEdit.start <= localEdit.end;
      else overlaps = Math.max(localEdit.start, remoteEdit.start) < Math.min(localEdit.end, remoteEdit.end);
      if (overlaps) return null;
      let merged = base;
      for (const edit of [localEdit, remoteEdit].sort((a, b) => b.start - a.start)) {
        merged = merged.slice(0, edit.start) + edit.replacement + merged.slice(edit.end);
      }
      return merged;
    }
    function nexusStudioRenderRemoteCursors(value = nexusStudioPresenceValue) {
      const layer = document.getElementById('studio-remote-cursors');
      const editor = document.getElementById('studio-code-editor');
      if (!layer || !editor) return;
      layer.replaceChildren();
      const sessions = [];
      if (value && typeof value === 'object') Object.entries(value).forEach(([uid, sessionMap]) => {
        if (!sessionMap || typeof sessionMap !== 'object') return;
        Object.entries(sessionMap).forEach(([clientId, session]) => {
          if (!session || clientId === nexusStudioPresenceClientId) return;
          if (!Number.isFinite(Number(session.line)) || !Number.isFinite(Number(session.column))) return;
          sessions.push({ uid, clientId, ...session });
        });
      });
      const style = getComputedStyle(editor);
      const lineHeight = parseFloat(style.lineHeight) || (parseFloat(style.fontSize) || 13) * 1.65;
      const fontSize = parseFloat(style.fontSize) || 13;
      const charWidth = fontSize * 0.61; // approximate monospace cell width
      const padTop = parseFloat(style.paddingTop) || 16;
      const padLeft = parseFloat(style.paddingLeft) || 16;
      const now = Date.now();
      sessions.filter(s => now - (Number(s.updatedAt) || Number(s.connectedAt) || now) < 10 * 60 * 1000).slice(0, 12).forEach(session => {
        const line = Math.max(1, Number(session.line) || 1);
        const column = Math.max(1, Number(session.column) || 1);
        const y = padTop + (line - 1) * lineHeight - editor.scrollTop;
        const x = padLeft + (column - 1) * charWidth - editor.scrollLeft;
        if (y < -lineHeight || y > editor.clientHeight || x < padLeft - 4 || x > editor.clientWidth - 4) return;
        const color = nexusStudioCursorColor(session.uid);
        const caret = document.createElement('div');
        caret.className = 'studio-remote-caret';
        caret.style.setProperty('--collab-color', color);
        caret.style.left = `${Math.max(padLeft, x)}px`;
        caret.style.top = `${Math.max(0, y)}px`;
        caret.style.height = `${Math.max(16, lineHeight)}px`;
        const label = document.createElement('span');
        label.className = 'studio-remote-caret-label';
        const typing = session.typing === true && now - (Number(session.updatedAt) || 0) < 1800;
        label.textContent = `${String(session.name || 'Teammate').slice(0, 28)} · ${typing ? 'typing' : `L${line}:C${column}`}`;
        caret.appendChild(label); layer.appendChild(caret);
      });
    }
    function nexusStudioRenderPresence(value) {
      nexusStudioPresenceValue = value && typeof value === 'object' ? value : {};
      const el = document.getElementById('studio-live-presence');
      const activity = document.getElementById('studio-collaborator-activity');
      const people = new Map();
      const allSessions = [];
      Object.entries(nexusStudioPresenceValue).forEach(([uid, sessions]) => {
        if (!sessions || typeof sessions !== 'object') return;
        Object.entries(sessions).forEach(([clientId, raw]) => {
          if (!raw) return;
          const session = { uid, clientId, ...raw };
          allSessions.push(session);
          const old = people.get(uid);
          if (!old || (Number(session.updatedAt || session.connectedAt) > Number(old.updatedAt || old.connectedAt))) people.set(uid, session);
        });
      });
      const names = [...people.values()].map(s => String(s.name || (s.uid === currentUser?.uid ? nexusNameForCurrentUser() : 'Teammate')));
      if (el) {
        el.innerHTML = `<span class="w-1.5 h-1.5 rounded-full bg-emerald-300"></span>${names.length ? `${names.length} online · ${sanitizeHTML(names.slice(0,3).join(', '))}${names.length > 3 ? ' +' + (names.length-3) : ''}` : 'Only you online'}`;
        el.classList.remove('hidden');
      }
      if (activity) {
        const remote = allSessions.filter(s => s.clientId !== nexusStudioPresenceClientId)
          .sort((a,b) => Number(b.updatedAt || b.connectedAt || 0) - Number(a.updatedAt || a.connectedAt || 0)).slice(0, 10);
        activity.innerHTML = remote.length ? remote.map(s => {
          const color = nexusStudioCursorColor(s.uid);
          const line = Math.max(1, Number(s.line) || 1), column = Math.max(1, Number(s.column) || 1);
          const typing = s.typing === true && Date.now() - (Number(s.updatedAt) || 0) < 1800;
          return `<span class="studio-collab-person" style="--collab-color:${color}" title="${sanitizeHTML(s.name || 'Teammate')} at line ${line}, column ${column}"><span class="studio-collab-dot"></span><span class="truncate max-w-[105px]">${sanitizeHTML(String(s.name || 'Teammate').slice(0,28))}</span><span class="studio-collab-detail">L${line}:C${column}</span>${typing ? '<span class="studio-collab-typing">typing…</span>' : ''}</span>`;
        }).join('') : '<span class="studio-collab-muted">No other collaborators connected yet. Open this project in another account to collaborate.</span>';
      }
      nexusStudioRenderRemoteCursors(nexusStudioPresenceValue);
    }
    function nexusStudioPublishCursorState() {
      if (!nexusActiveStudio || !currentUser || !rtdb || !nexusStudioConnectionRef || !nexusStudioSessionBase) return;
      const position = nexusStudioCursorFromEditor();
      nexusStudioLocalCursor = { ...position, typing: Date.now() < nexusStudioTypingUntil, updatedAt: Date.now() };
      const now = Date.now();
      const payload = { ...nexusStudioSessionBase, ...nexusStudioLocalCursor, updatedAt: now };
      const signature = `${payload.line || 1}:${payload.column || 1}:${payload.typing ? 1 : 0}`;
      // Do not write identical cursor positions repeatedly. A slow heartbeat is enough to keep presence fresh.
      if (signature === nexusStudioLastPublishedCursorSignature && now - nexusStudioLastCursorWriteAt < 5000) return;
      if (nexusStudioCursorWriteBusy) { nexusStudioCursorWriteQueued = true; return; }
      nexusStudioCursorWriteBusy = true;
      void rtdbSet(nexusStudioConnectionRef, payload).then(() => {
        nexusStudioLastPublishedCursorSignature = signature;
      }).catch(err => {
        // Cursor hints are best-effort; code saving remains independent.
        console.warn('Studio cursor presence update failed:', err?.code || err?.message || err);
      }).finally(() => {
        nexusStudioLastCursorWriteAt = Date.now();
        nexusStudioCursorWriteBusy = false;
        if (nexusStudioCursorWriteQueued) {
          nexusStudioCursorWriteQueued = false;
          nexusStudioScheduleCursorPublish(false, true);
        }
      });
    }
    function nexusStudioScheduleCursorPublish(isTyping = false, immediate = false) {
      if (isTyping) {
        nexusStudioTypingUntil = Date.now() + 1400;
        if (nexusStudioTypingIdleTimer) clearTimeout(nexusStudioTypingIdleTimer);
        nexusStudioTypingIdleTimer = setTimeout(() => {
          nexusStudioTypingUntil = 0;
          nexusStudioScheduleCursorPublish(false, true);
        }, 1450);
      }
      const position = nexusStudioCursorFromEditor();
      nexusStudioLocalCursor = { ...position, typing: Date.now() < nexusStudioTypingUntil, updatedAt: Date.now() };
      nexusStudioRenderRemoteCursors(nexusStudioPresenceValue);
      if (nexusStudioCursorPublishTimer) clearTimeout(nexusStudioCursorPublishTimer);
      const elapsed = Date.now() - nexusStudioLastCursorWriteAt;
      const delay = immediate ? 0 : Math.max(35, 170 - elapsed);
      nexusStudioCursorPublishTimer = setTimeout(() => {
        nexusStudioCursorPublishTimer = null;
        nexusStudioPublishCursorState();
      }, delay);
    }
    function nexusStudioAttachRealtimeListeners(project) {
      nexusStudioStopRealtimeListeners();
      if (!rtdb || !currentUser || !project) return;
      nexusStudioRealtimeReady = true;
      const codeRef = nexusStudioCodeRef(project.id);
      nexusStudioCodeUnsubscribe = rtdbOnValue(codeRef, (snapshot) => {
        if (!nexusActiveStudio || nexusActiveStudio.id !== project.id || !snapshot.exists()) return;
        const row = snapshot.val() || {};
        const incomingCode = String(row.content || '');
        const incomingRevision = Number(row.revision || 0);
        nexusStudioRevision = Math.max(nexusStudioRevision, incomingRevision);
        const editor = document.getElementById('studio-code-editor');
        if (!editor) return;
        const conflict = document.getElementById('studio-remote-change');
        const status = document.getElementById('studio-save-status');
        const topStatus = document.getElementById('studio-fullscreen-sync-state');
        const label = row.updatedByName || 'Studio teammate';
        const time = new Date(Number(row.updatedAt || Date.now())).toLocaleTimeString();

        // A snapshot emitted by this client's pending save is not a collaborator conflict.
        // Continue preserving any new keystrokes typed after that save started.
        const isOwnPendingSnapshot = row.updatedBy === currentUser?.uid && incomingCode === nexusStudioSavingCode;
        const isOwnSavedSnapshot = row.updatedBy === currentUser?.uid && incomingCode === nexusStudioLastSavedCode;
        if (isOwnPendingSnapshot || isOwnSavedSnapshot || incomingCode === String(editor.value || '')) {
          nexusStudioLastSavedCode = incomingCode;
          nexusStudioLocalBaseRevision = incomingRevision;
          nexusStudioRemoteRevision = 0;
          nexusStudioRemoteCode = null;
          nexusStudioLocalDirty = String(editor.value || '') !== incomingCode;
          if (!nexusStudioLocalDirty) {
            if (nexusActiveStudio && nexusActiveStudio.id === project.id) nexusActiveStudio.code = incomingCode;
          }
          conflict?.classList.add('hidden');
        } else if (!nexusStudioLocalDirty) {
          // Safe to apply a clean remote snapshot. Programmatic updates never set the
          // editor's selection or inject cursor data into source code.
          editor.value = incomingCode;
          nexusStudioLastSavedCode = incomingCode;
          nexusStudioLocalBaseRevision = incomingRevision;
          nexusStudioRemoteRevision = 0;
          nexusStudioRemoteCode = null;
          if (nexusActiveStudio && nexusActiveStudio.id === project.id) nexusActiveStudio.code = incomingCode;
          conflict?.classList.add('hidden');
          window.runStudioPreview();
        } else if (incomingRevision !== nexusStudioLocalBaseRevision) {
          // First attempt a safe merge for clearly separate edits. If the edits overlap, preserve
          // the local text and let the user resolve the conflict explicitly.
          const localCode = String(editor.value || '');
          const commonBase = String(nexusStudioLastSavedCode || '');
          const mergedCode = nexusStudioTryMergeIndependentEdits(commonBase, localCode, incomingCode);
          if (mergedCode !== null) {
            window.nexusStudioStoreSafetySnapshot(localCode, 'Before automatic merge');
            window.nexusStudioStoreSafetySnapshot(incomingCode, `Remote revision ${incomingRevision}`);
            const selectionStart = Number(editor.selectionStart || 0);
            const selectionEnd = Number(editor.selectionEnd || selectionStart);
            editor.value = mergedCode;
            try { editor.setSelectionRange(Math.min(selectionStart, mergedCode.length), Math.min(selectionEnd, mergedCode.length)); } catch (_) {}
            nexusStudioLastSavedCode = incomingCode;
            nexusStudioLocalBaseRevision = incomingRevision;
            nexusStudioRevision = incomingRevision;
            nexusStudioRemoteRevision = 0;
            nexusStudioRemoteCode = null;
            nexusStudioLocalDirty = mergedCode !== incomingCode;
            if (nexusActiveStudio && nexusActiveStudio.id === project.id) nexusActiveStudio.code = mergedCode;
            conflict?.classList.add('hidden');
            window.runStudioPreview();
            if (nexusStudioLocalDirty) {
              if (status) status.textContent = 'Independent edits merged safely · syncing combined changes…';
              if (nexusStudioSaveTimer) clearTimeout(nexusStudioSaveTimer);
              nexusStudioSaveTimer = setTimeout(() => {
                nexusStudioSaveTimer = null;
                if (nexusActiveStudio?.id === project.id && nexusStudioLocalDirty && nexusStudioRemoteCode === null) void window.saveStudioCodeNow();
              }, 220);
            } else if (status) {
              status.textContent = `Synced live · revision ${incomingRevision}`;
            }
          } else {
            // Never replace locally edited text when changes overlap; save a local recovery copy first.
            window.nexusStudioStoreSafetySnapshot(localCode, `Conflict local revision ${nexusStudioLocalBaseRevision}`);
            window.nexusStudioStoreSafetySnapshot(incomingCode, `Conflict remote revision ${incomingRevision}`);
            nexusStudioRemoteCode = incomingCode;
            nexusStudioRemoteRevision = incomingRevision;
            if (conflict) conflict.classList.remove('hidden');
          }
        }

        if (status && !nexusStudioSaving) {
          status.textContent = nexusStudioRemoteCode === null
            ? (nexusStudioLocalDirty ? 'New edits waiting to sync…' : `Realtime sync · ${label} · ${time}`)
            : 'Conflict detected: a newer shared version arrived while you were editing. Load latest or choose Keep mine.';
        }
        if (topStatus) topStatus.textContent = nexusStudioRealtimeReady
          ? `Realtime Database · revision ${incomingRevision} · updated ${time}`
          : 'Connecting to realtime sync…';
      }, (err) => {
        console.error('Realtime Studio code subscription denied:', err);
        const status = document.getElementById('studio-save-status');
        const topStatus = document.getElementById('studio-fullscreen-sync-state');
        if (status) status.textContent = 'Realtime code sync failed. Check Realtime Database rules and databaseURL.';
        if (topStatus) topStatus.textContent = 'Realtime sync unavailable · check setup';
      });
      const docsRef = nexusStudioDocsRef(project.id);
      let firstDocsSnapshot = true;
      let recoveredDocsDraft = null;
      try { recoveredDocsDraft = JSON.parse(localStorage.getItem(nexusStudioDocsDraftKey(project.id)) || 'null'); } catch (_) {}
      nexusStudioDocsUnsubscribe = rtdbOnValue(docsRef, (snapshot) => {
        if (!nexusActiveStudio || nexusActiveStudio.id !== project.id) return;
        const row = snapshot.val() || {};
        const incoming = typeof row.content === 'string' ? row.content : nexusStudioDefaultDocs(project);
        const revision = Number(row.revision || 0);
        nexusStudioDocsRevision = Math.max(nexusStudioDocsRevision, revision);
        const area = document.getElementById('studio-docs-editor');
        const status = document.getElementById('studio-docs-save-status');
        const badge = document.getElementById('studio-docs-sync-state');
        const conflict = document.getElementById('studio-docs-remote-change');
        if (!area) return;
        if (firstDocsSnapshot) {
          firstDocsSnapshot = false;
          if (recoveredDocsDraft && typeof recoveredDocsDraft.content === 'string') {
            const recovered = recoveredDocsDraft.content.slice(0, 60000);
            const draftBaseRevision = Number(recoveredDocsDraft.baseRevision || 0);
            area.value = recovered;
            nexusStudioDocsLastSaved = incoming;
            nexusStudioDocsDirty = recovered !== incoming;
            if (nexusStudioDocsDirty && revision > draftBaseRevision && incoming !== recovered) {
              nexusStudioDocsBaseRevision = draftBaseRevision;
              nexusStudioDocsRemoteContent = incoming;
              nexusStudioDocsRemoteRevision = revision;
              conflict?.classList.remove('hidden');
            } else {
              nexusStudioDocsBaseRevision = revision;
              nexusStudioDocsRemoteContent = null;
              nexusStudioDocsRemoteRevision = 0;
              conflict?.classList.add('hidden');
              if (nexusStudioDocsDirty) {
                if (nexusStudioDocsSaveTimer) clearTimeout(nexusStudioDocsSaveTimer);
                nexusStudioDocsSaveTimer = setTimeout(() => window.saveStudioProjectDocs({ silent: true }), 900);
              } else {
                try { localStorage.removeItem(nexusStudioDocsDraftKey(project.id)); } catch (_) {}
              }
            }
            if (status) status.textContent = nexusStudioDocsRemoteContent !== null ? 'Recovered local draft · teammate changes also exist. Resolve the conflict before saving.' : nexusStudioDocsDirty ? 'Recovered local draft · syncing after a short pause…' : `Live docs · revision ${revision}`;
            if (badge) { badge.textContent = nexusStudioDocsRemoteContent !== null ? 'Conflict' : nexusStudioDocsDirty ? 'Draft recovery' : 'Live sync'; badge.className = `rounded-full border px-2.5 py-1 text-[10px] ${nexusStudioDocsRemoteContent !== null ? 'border-amber-400/25 text-amber-200' : 'border-emerald-400/20 text-emerald-200'}`; }
            recoveredDocsDraft = null;
            return;
          }
        }
        if (row.updatedBy === currentUser?.uid || incoming === String(area.value || '')) {
          nexusStudioDocsLastSaved = incoming;
          nexusStudioDocsBaseRevision = revision;
          nexusStudioDocsRemoteContent = null;
          nexusStudioDocsRemoteRevision = 0;
          nexusStudioDocsDirty = String(area.value || '') !== incoming;
          conflict?.classList.add('hidden');
          if (!nexusStudioDocsDirty) { try { localStorage.removeItem(nexusStudioDocsDraftKey(project.id)); } catch (_) {} }
        } else if (!nexusStudioDocsDirty) {
          area.value = incoming;
          nexusStudioDocsLastSaved = incoming;
          nexusStudioDocsBaseRevision = revision;
          nexusStudioDocsRemoteContent = null;
          nexusStudioDocsRemoteRevision = 0;
          conflict?.classList.add('hidden');
          try { localStorage.removeItem(nexusStudioDocsDraftKey(project.id)); } catch (_) {}
        } else if (revision !== nexusStudioDocsBaseRevision) {
          nexusStudioDocsRemoteContent = incoming;
          nexusStudioDocsRemoteRevision = revision;
          conflict?.classList.remove('hidden');
        }
        if (status && !nexusStudioDocsSaving) status.textContent = nexusStudioDocsRemoteContent !== null ? 'A teammate updated docs. Load latest or keep your draft.' : nexusStudioDocsDirty ? 'Unsaved docs · syncing after a short pause…' : `Live docs · revision ${revision}${row.updatedByName ? ` · ${row.updatedByName}` : ''}`;
        if (badge) { badge.textContent = nexusStudioDocsRemoteContent !== null ? 'Conflict' : 'Live sync'; badge.className = `rounded-full border px-2.5 py-1 text-[10px] ${nexusStudioDocsRemoteContent !== null ? 'border-amber-400/25 text-amber-200' : 'border-emerald-400/20 text-emerald-200'}`; }
      }, (err) => {
        console.warn('Studio docs subscription unavailable:', err);
        const status = document.getElementById('studio-docs-save-status');
        const badge = document.getElementById('studio-docs-sync-state');
        if (status) status.textContent = 'Live docs unavailable. Check the nexusStudioRooms Realtime Database rules.';
        if (badge) { badge.textContent = 'Not connected'; badge.className = 'rounded-full border border-rose-400/25 px-2.5 py-1 text-[10px] text-rose-200'; }
      });
      const presenceRef = rtdbRef(rtdb, nexusStudioRoomPath(project.id, 'presence'));
      nexusStudioPresenceUnsubscribe = rtdbOnValue(presenceRef, snap => nexusStudioRenderPresence(snap.val()), err => console.warn('Studio presence listener unavailable:', err));
      const connectedRef = rtdbRef(rtdb, '.info/connected');
      nexusStudioConnectedUnsubscribe = rtdbOnValue(connectedRef, async snap => {
        if (snap.val() !== true || !nexusActiveStudio || nexusActiveStudio.id !== project.id) return;
        try {
          const sessionRef = rtdbRef(rtdb, nexusStudioRoomPath(project.id, `presence/${currentUser.uid}/${nexusStudioPresenceClientId}`));
          nexusStudioConnectionRef = sessionRef;
          nexusStudioSessionBase = { uid: currentUser.uid, clientId: nexusStudioPresenceClientId, name: nexusNameForCurrentUser(), role: window.nexusStudioRoleForCurrentUser?.() || 'member', connectedAt: Date.now(), line: 1, column: 1, selectionStart: 0, typing: false, updatedAt: Date.now() };
          await rtdbOnDisconnect(sessionRef).remove();
          await rtdbSet(sessionRef, nexusStudioSessionBase);
          nexusStudioScheduleCursorPublish(false, true);
          const topStatus = document.getElementById('studio-fullscreen-sync-state');
          if (topStatus) topStatus.textContent = 'Realtime Database · connected';
        } catch (err) { console.warn('Studio presence could not be published:', err); }
      }, err => console.warn('Realtime Database connection status unavailable:', err));
      nexusStudioRealtimeReady = true;
    }
