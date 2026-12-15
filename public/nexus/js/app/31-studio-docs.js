'use strict';
    // Nexus Docs bridge: project README and implementation notes sync through RTDB only after a typing pause.
    window.fillStudioReadmeTemplate = () => {
      if (!nexusActiveStudio) { showToast('Open a project first', 'Create or select a Studio workspace before drafting its README.', 'ph-files', 'amber'); return; }
      const area = document.getElementById('studio-docs-editor'); if (!area) return;
      const content = String(area.value || '').trim();
      if (content && !confirm('Replace the current documentation with a README starter template?')) return;
      area.value = nexusStudioDefaultDocs(nexusActiveStudio);
      area.dispatchEvent(new Event('input', { bubbles: true }));
    };
    window.saveStudioProjectDocs = async (options = {}) => {
      const area = document.getElementById('studio-docs-editor');
      if (!currentUser || !nexusActiveStudio || !rtdb || !area) { if (!options.silent) showModal('Open a Studio project', 'Choose a shared project before saving its docs.'); return false; }
      if (!window.nexusStudioCanEdit()) { if (!options.silent) showModal('Read-only role', 'Only the owner or a Developer can edit shared project docs.'); return false; }
      const content = String(area.value || '');
      if (new TextEncoder().encode(content).length > 60000) { showModal('Docs are too large', 'Project docs must be under 60 KB. Keep large files in hosted assets.'); return false; }
      if (nexusStudioDocsRemoteContent !== null && !nexusStudioDocsForceOverwrite) { document.getElementById('studio-docs-remote-change')?.classList.remove('hidden'); if (!options.silent) showToast('Resolve doc conflict', 'Load the latest docs or choose Keep mine before saving.', 'ph-warning-circle', 'amber'); return false; }
      if (!nexusStudioDocsDirty && content === nexusStudioDocsLastSaved && !nexusStudioDocsForceOverwrite) return true;
      if (nexusStudioDocsSaveTimer) { clearTimeout(nexusStudioDocsSaveTimer); nexusStudioDocsSaveTimer = null; }
      nexusStudioDocsSaving = true;
      const status = document.getElementById('studio-docs-save-status'); if (status) status.textContent = 'Saving shared docs…';
      const intendedBase = nexusStudioDocsBaseRevision;
      try {
        let localConflict = false;
        const result = await rtdbRunTransaction(nexusStudioDocsRef(nexusActiveStudio.id), (current) => {
          const existing = current && typeof current === 'object' ? current : null;
          const existingRevision = Number(existing?.revision || 0);
          if (existing && existingRevision > intendedBase && existing.updatedBy !== currentUser.uid && !nexusStudioDocsForceOverwrite) { localConflict = true; return; }
          return { content, updatedAt: Date.now(), updatedBy: currentUser.uid, updatedByName: nexusNameForCurrentUser(), revision: existingRevision + 1 };
        }, { applyLocally: false });
        if (!result.committed || localConflict) {
          const current = result.snapshot?.val?.();
          if (current && typeof current.content === 'string') { nexusStudioDocsRemoteContent = current.content; nexusStudioDocsRemoteRevision = Number(current.revision || 0); }
          document.getElementById('studio-docs-remote-change')?.classList.remove('hidden');
          if (status) status.textContent = 'Another teammate saved first. Load latest or choose Keep mine.';
          return false;
        }
        const row = result.snapshot.val() || {};
        nexusStudioDocsLastSaved = content;
        nexusStudioDocsRevision = Number(row.revision || intendedBase + 1);
        nexusStudioDocsBaseRevision = nexusStudioDocsRevision;
        nexusStudioDocsRemoteContent = null;
        nexusStudioDocsRemoteRevision = 0;
        nexusStudioDocsDirty = String(area.value || '') !== content;
        nexusStudioDocsForceOverwrite = false;
        document.getElementById('studio-docs-remote-change')?.classList.add('hidden');
        try { if (nexusStudioDocsDirty) localStorage.setItem(nexusStudioDocsDraftKey(nexusActiveStudio.id), JSON.stringify({ content: area.value, updatedAt: Date.now(), baseRevision: nexusStudioDocsBaseRevision })); else localStorage.removeItem(nexusStudioDocsDraftKey(nexusActiveStudio.id)); } catch (_) {}
        if (status) status.textContent = nexusStudioDocsDirty ? 'Saved snapshot · newer edits are waiting to sync…' : `Saved · revision ${nexusStudioDocsRevision} · ${new Date(Number(row.updatedAt) || Date.now()).toLocaleTimeString()}`;
        if (!options.silent) showToast('Project docs saved', 'README and notes were synced to Realtime Database.', 'ph-check-circle', 'emerald');
        return !nexusStudioDocsDirty;
      } catch (err) {
        console.error('Studio project docs save failed:', err);
        if (status) status.textContent = 'Save failed. Check Realtime Database rules and retry.';
        if (!options.silent) showModal('Could not save docs', err.message || 'Check the nexusStudioRooms/docs Realtime Database rule.');
        return false;
      } finally { nexusStudioDocsSaving = false; }
    };
    window.loadRemoteStudioDocs = () => {
      if (nexusStudioDocsRemoteContent === null) return;
      const area = document.getElementById('studio-docs-editor'); if (area) area.value = nexusStudioDocsRemoteContent;
      nexusStudioDocsLastSaved = nexusStudioDocsRemoteContent;
      nexusStudioDocsBaseRevision = Number(nexusStudioDocsRemoteRevision || nexusStudioDocsRevision || 0);
      nexusStudioDocsRevision = nexusStudioDocsBaseRevision;
      nexusStudioDocsRemoteContent = null; nexusStudioDocsRemoteRevision = 0; nexusStudioDocsDirty = false; nexusStudioDocsForceOverwrite = false;
      document.getElementById('studio-docs-remote-change')?.classList.add('hidden');
      const status = document.getElementById('studio-docs-save-status'); if (status) status.textContent = 'Loaded the latest team documentation.';
      try { localStorage.removeItem(nexusStudioDocsDraftKey(nexusActiveStudio?.id)); } catch (_) {}
    };
    window.keepLocalStudioDocs = async () => {
      if (nexusStudioDocsRemoteContent === null || !window.nexusStudioCanEdit?.()) return;
      if (!confirm('Replace the newer shared documentation with your local draft?')) return;
      nexusStudioDocsForceOverwrite = true; nexusStudioDocsRemoteContent = null;
      document.getElementById('studio-docs-remote-change')?.classList.add('hidden');
      await window.saveStudioProjectDocs();
    };
    window.downloadStudioProjectReadme = () => {
      if (!nexusActiveStudio) { showToast('Open a project first', 'Choose a Studio project before exporting docs.', 'ph-files', 'amber'); return; }
      const content = String(document.getElementById('studio-docs-editor')?.value || '');
      const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = `${String(nexusActiveStudio.projectName || 'nexus-project').replace(/[^A-Za-z0-9_-]+/g,'-').slice(0,60) || 'nexus-project'}-README.md`;
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    };
    window.importNexusDocsInboxToStudio = async () => {
      if (!nexusActiveStudio || !window.nexusStudioCanEdit()) { showModal('Open an editable project', 'Open a shared project as its owner or a Developer before importing from Nexus Docs.'); return; }
      let item = null; try { item = JSON.parse(localStorage.getItem('nexus_connect_studio_inbox_v1') || 'null'); } catch (_) {}
      if (!item || typeof item.content !== 'string') { showToast('No Docs transfer found', 'In Nexus Docs, choose “Send to Nexus Studio” first.', 'ph-file-text', 'amber'); return; }
      if (!confirm(`Import “${String(item.documentName || 'Nexus Docs document').slice(0,100)}” into this project's documentation?`)) return;
      const area = document.getElementById('studio-docs-editor'); if (!area) return;
      area.value = item.content.slice(0, 60000); area.dispatchEvent(new Event('input', { bubbles: true }));
      showToast('Docs imported', 'Review the content, then let autosave sync it to the team.', 'ph-check-circle', 'cyan');
    };
    window.openStudioDocsInNexusDocs = async () => {
      if (!nexusActiveStudio) { showToast('Open a project first', 'Choose a Studio project before sending its documentation.', 'ph-file-text', 'amber'); return; }
      if (nexusStudioDocsDirty) { const ok = await window.saveStudioProjectDocs({ silent: true }); if (!ok && nexusStudioDocsDirty) { showModal('Docs not synced', 'Resolve the docs conflict or save the latest draft before sending it to Nexus Docs.'); return; } }
      const content = String(document.getElementById('studio-docs-editor')?.value || '');
      window.nexusConnectSendToDocs({ documentName: `${nexusActiveStudio.projectName || 'Project'} — README`, content, source: { appId: 'nexus-studio', title: 'Nexus Studio' }, projectName: nexusActiveStudio.projectName || 'Project' });
    };
