'use strict';
    // Debounced shared editor saves: one Realtime Database write per pause in typing, not per key.
    const studioEditor = document.getElementById('studio-code-editor');
    if (studioEditor) studioEditor.addEventListener('input', () => {
      nexusStudioLocalDirty = true;
      const status = document.getElementById('studio-save-status');
      if (!nexusActiveStudio) { if (status) status.textContent = 'Open a shared project to enable cloud autosave.'; return; }
      if (studioEditor.value.length > 250000) { if (status) status.textContent = 'Source is over the 250 KB workspace limit.'; return; }
      if (nexusStudioPreviewTimer) clearTimeout(nexusStudioPreviewTimer);
      nexusStudioPreviewTimer = setTimeout(() => window.runStudioPreview(), 140);
      if (nexusStudioRemoteCode !== null) {
        if (status) status.textContent = 'Conflict pending. Load latest or use Keep mine to explicitly overwrite the newer version.';
        if (nexusStudioSaveTimer) clearTimeout(nexusStudioSaveTimer);
        return;
      }
      if (status) status.textContent = nexusStudioRealtimeReady ? 'Unsaved edits · syncing after a short pause…' : 'Unsaved edits · waiting to save…';
      if (nexusStudioSaveTimer) clearTimeout(nexusStudioSaveTimer);
      // Send one source snapshot after a brief typing pause. Presence and code listeners are only active in an open Studio.
      nexusStudioSaveTimer = setTimeout(() => window.saveStudioCodeNow(), 350);
    });
    // Cursor/typing is presence-only and coalesced; identical positions do not cause repeated writes.
    // Shared source still saves after the typing pause above; cursor movement never changes code.
    studioEditor?.addEventListener('input', () => nexusStudioScheduleCursorPublish(true));
    studioEditor?.addEventListener('keyup', () => nexusStudioScheduleCursorPublish(false));
    studioEditor?.addEventListener('click', () => nexusStudioScheduleCursorPublish(false));
    studioEditor?.addEventListener('select', () => nexusStudioScheduleCursorPublish(false));
    studioEditor?.addEventListener('pointerup', () => nexusStudioScheduleCursorPublish(false));
    studioEditor?.addEventListener('scroll', () => nexusStudioRenderRemoteCursors(nexusStudioPresenceValue), { passive: true });
    const studioDocsEditor = document.getElementById('studio-docs-editor');
    studioDocsEditor?.addEventListener('input', () => {
      nexusStudioDocsDirty = true;
      const status = document.getElementById('studio-docs-save-status');
      if (!nexusActiveStudio || !rtdb) { if (status) status.textContent = 'Local draft only · open a connected Studio project to sync with teammates.'; return; }
      if (nexusStudioDocsRemoteContent !== null) { if (status) status.textContent = 'Conflict pending. Load latest or use Keep mine before saving.'; if (nexusStudioDocsSaveTimer) clearTimeout(nexusStudioDocsSaveTimer); return; }
      try { localStorage.setItem(nexusStudioDocsDraftKey(nexusActiveStudio.id), JSON.stringify({ content: studioDocsEditor.value, updatedAt: Date.now(), baseRevision: nexusStudioDocsBaseRevision })); } catch (_) {}
      if (status) status.textContent = 'Unsaved documentation · syncing after a short pause…';
      if (nexusStudioDocsSaveTimer) clearTimeout(nexusStudioDocsSaveTimer);
      nexusStudioDocsSaveTimer = setTimeout(() => window.saveStudioProjectDocs({ silent: true }), 400);
    });
    studioEditor?.addEventListener('blur', () => {
      nexusStudioTypingUntil = 0;
      nexusStudioScheduleCursorPublish(false, true);
      if (nexusStudioRemoteCode !== null) {
        const status = document.getElementById('studio-save-status');
        if (status) status.textContent = 'A teammate has newer code. Use “Load latest” if you want their version.';
      }
    });

    document.addEventListener('keydown', (event) => {
      const shell = document.getElementById('nexus-hub-panel-studio');
      if (!shell?.classList.contains('nexus-studio-fullscreen-active')) return;
      if (event.key === 'Escape') {
        if (nexusStudioDrawerState) { event.preventDefault(); window.nexusStudioCloseDrawer(); }
        else if (shell.classList.contains('studio-preview-focus')) { event.preventDefault(); shell.classList.remove('studio-preview-focus'); }
        else { event.preventDefault(); window.exitNexusStudio(); }
        return;
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
        event.preventDefault(); window.saveStudioCodeNow();
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'b') {
        event.preventDefault(); window.nexusStudioShowDrawer('projects');
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'j') {
        event.preventDefault(); window.nexusStudioShowDrawer('tools');
      }
    });

    document.addEventListener('change', async (e) => {
      const el = e.target;
      if (el?.id === 'nexus-offline-enabled') { await nexusSetOfflineCacheEnabled(el.checked); nexusUpdateOfflineBanner(); }
      if (el?.id === 'studio-feature-app-select') { window.renderStudioToolkit?.(); }
      if (el?.id === 'nexus-app-backup-file' && el.files?.[0]) {
        const file = el.files[0];
        try {
          if (file.size > 500000) throw new Error('Files must be 500 KB or smaller.');
          const text = await file.text(); JSON.parse(text);
          document.getElementById('nexus-backup-json').value = text;
          if (!document.getElementById('nexus-backup-name').value.trim()) document.getElementById('nexus-backup-name').value = file.name.replace(/\.json$/i,'').slice(0,80);
          showToast('JSON loaded', 'Review the data and save it as a private backup.', 'ph-file-json', 'cyan');
        } catch (err) { showModal('Could Not Read JSON', err.message || 'Choose a valid JSON file.'); el.value = ''; }
      } else if (el?.id === 'nexus-library-restore-file' && el.files?.[0]) {
        await window.restoreStoreLibraryBackup(el.files[0]); el.value = '';
      }
    });

    // If the user opens a paid app's existing Gift button, preselect that app in the Hub.
    // Populate the gift app picker after the Store catalogue changes.
    window.addEventListener('nexus-apps-updated', () => {
      nexusPopulateGiftApps(); nexusPopulateStudioImportApps(); nexusPopulateBackupApps();
      window.nexusOsRenderInstalledShortcuts?.();
      window.nexusOsRenderTopUsedDockApps?.();
      if (document.getElementById('nexus-os-window-store')) window.nexusOsRenderStoreList?.();
    });

    // Apply saved theme on boot and keep tabs for this origin in sync.
    window.applyTheme();
    window.addEventListener('storage', (event) => {
      if (event.key === NEXUS_THEME_PREF_KEY || event.key === 'nexus_mode') {
        const latest = nexusReadThemePreferences();
        if (NEXUS_THEME_MODES.has(String(latest.mode || localStorage.getItem('nexus_mode') || ''))) {
          currentMode = String(latest.mode || localStorage.getItem('nexus_mode'));
          if (['cyan','rose','emerald','amber','indigo'].includes(String(latest.accent || ''))) currentAccent = String(latest.accent);
          window.applyTheme();
          const modal = document.getElementById('theme-modal');
          if (modal && !modal.classList.contains('hidden')) window.showThemeModal?.();
        }
      }
    });
    window.setInterval(() => {
      if (currentUser && db && navigator.onLine) void nexusSyncAllReviews(false);
    }, 5 * 60 * 1000);

    // Keep seasonal cards and active holiday styling in sync if the page stays open across a holiday boundary.
    window.setInterval(() => {
      window.nexusSyncSeasonalThemes();
      if (seasonalThemeWindows[currentMode] && !isSeasonalThemeAvailable(currentMode)) {
        currentMode = 'dark';
        localStorage.setItem('nexus_mode', 'dark');
        window.applyTheme();
        window.showToast('Seasonal theme ended', 'Your theme has returned to Cyberpunk.', 'ph-calendar-check', 'cyan');
      }
    }, 60000);

    // Export renderHome globally to be called by worker
    window.renderHome = renderHome;
