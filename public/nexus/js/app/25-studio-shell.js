'use strict';
    // Nexus Studio fullscreen shell and slide-out panels.
    function nexusStudioMovePanel(el, slotId) {
      if (!el) return;
      if (!el.dataset.nexusHomePlaceholder) {
        const marker = document.createComment('nexus studio panel home');
        el.parentNode?.insertBefore(marker, el);
        el.__nexusHomeMarker = marker;
        el.dataset.nexusHomePlaceholder = 'true';
      }
      const slot = document.getElementById(slotId);
      if (slot) slot.appendChild(el);
    }
    function nexusStudioRestorePanels() {
      document.querySelectorAll('[data-nexus-home-placeholder]').forEach(el => {
        const marker = el.__nexusHomeMarker;
        if (marker?.parentNode) { marker.parentNode.insertBefore(el, marker); marker.remove(); }
        delete el.__nexusHomeMarker;
        delete el.dataset.nexusHomePlaceholder;
      });
      nexusStudioDrawerHomes = null;
    }
    function nexusStudioRelocatePanels() {
      if (nexusStudioDrawerHomes) return;
      const aside = document.querySelector('#nexus-hub-panel-studio .nexus-studio-layout > aside');
      const team = document.getElementById('studio-team-panel');
      const tools = document.getElementById('studio-toolkit');
      if (!aside || !team || !tools) return;
      nexusStudioDrawerHomes = true;
      nexusStudioMovePanel(aside, 'studio-drawer-projects-slot');
      nexusStudioMovePanel(team, 'studio-drawer-team-slot');
      nexusStudioMovePanel(tools, 'studio-drawer-tools-slot');
    }
    let nexusStudioPanelHomeMarker = null;
    window.enterNexusStudio = async () => {
      const panel = document.getElementById('nexus-hub-panel-studio');
      if (!panel || !currentUser) { showModal('Sign In Required', 'Sign in to enter Nexus Studio and collaborate on projects.'); return; }

      // Move the full-screen Studio out of the animated Hub view. The Hub uses
      // an animation transform, which otherwise makes position:fixed drawers
      // relative to a clipped ancestor instead of the browser viewport.
      if (panel.parentNode !== document.body) {
        if (!nexusStudioPanelHomeMarker && panel.parentNode) {
          nexusStudioPanelHomeMarker = document.createComment('nexus-studio-original-position');
          panel.parentNode.insertBefore(nexusStudioPanelHomeMarker, panel);
        }
        document.body.appendChild(panel);
      }

      panel.classList.remove('hidden');
      panel.classList.add('nexus-studio-fullscreen-active');
      document.getElementById('studio-entry-screen')?.classList.add('hidden');
      document.getElementById('studio-workbench-content')?.classList.remove('hidden');
      document.body.classList.add('nexus-studio-body-lock');
      nexusStudioRelocatePanels();
      window.nexusStudioCloseDrawer();
      window.refreshStudioWorkspaceList?.();
      nexusPopulateStudioImportApps?.();
      if (nexusActiveStudio?.id) await window.openStudioProject(nexusActiveStudio.id);
    };
    window.exitNexusStudio = async () => {
      if (nexusStudioDocsDirty && nexusActiveStudio) {
        const choiceDocs = confirm('Your project documentation has unsaved edits. Press OK to save before leaving, or Cancel to stay in Studio.');
        if (!choiceDocs) return;
        const docsSaved = await window.saveStudioProjectDocs({ silent: true });
        if (!docsSaved && nexusStudioDocsDirty) return;
      }
      if (nexusStudioLocalDirty && nexusActiveStudio) {
        const choice = confirm('You have unsaved Studio edits. Press OK to save before leaving, or Cancel to stay in Studio.');
        if (!choice) return;
        await window.saveStudioCodeNow();
        if (nexusStudioLocalDirty) return;
      }
      if (nexusStudioSaveTimer) { clearTimeout(nexusStudioSaveTimer); nexusStudioSaveTimer = null; }
      if (nexusStudioUnsubscribe) { try { nexusStudioUnsubscribe(); } catch (_) {} nexusStudioUnsubscribe = null; }
      nexusStudioStopRealtimeListeners();
      nexusStudioRestorePanels();
      const panel = document.getElementById('nexus-hub-panel-studio');
      panel?.classList.remove('nexus-studio-fullscreen-active','studio-preview-focus');
      document.getElementById('studio-workbench-content')?.classList.add('hidden');
      document.getElementById('studio-entry-screen')?.classList.remove('hidden');
      document.body.classList.remove('nexus-studio-body-lock');
      window.nexusStudioCloseDrawer();

      // Restore Studio to the Hub after closing, preserving its exact original slot.
      const homeMarker = nexusStudioPanelHomeMarker;
      if (homeMarker?.parentNode && panel) {
        homeMarker.parentNode.insertBefore(panel, homeMarker);
        homeMarker.remove();
      }
      nexusStudioPanelHomeMarker = null;

      const entryStatus = document.getElementById('studio-entry-status');
      if (entryStatus) entryStatus.textContent = nexusActiveStudio?.projectName ? `Last opened: ${nexusActiveStudio.projectName}. Enter Studio to continue.` : 'Your projects load after entering the workspace.';
    };
    window.nexusStudioShowDrawer = (which) => {
      const left = document.getElementById('studio-left-drawer');
      const right = document.getElementById('studio-right-drawer');
      const backdrop = document.getElementById('studio-drawer-backdrop');
      const want = ['projects','team','tools'].includes(which) ? which : '';
      if (!want) return window.nexusStudioCloseDrawer();
      if (nexusStudioDrawerState === want) return window.nexusStudioCloseDrawer();
      nexusStudioDrawerState = want;
      left?.classList.toggle('studio-drawer-open', want === 'projects');
      right?.classList.toggle('studio-drawer-open', want === 'team' || want === 'tools');
      backdrop?.classList.remove('hidden');
      document.getElementById('studio-drawer-team-slot')?.classList.toggle('hidden', want !== 'team');
      document.getElementById('studio-drawer-tools-slot')?.classList.toggle('hidden', want !== 'tools');
      document.getElementById('studio-drawer-tab-team')?.classList.toggle('active', want === 'team');
      document.getElementById('studio-drawer-tab-tools')?.classList.toggle('active', want === 'tools');
      return;
    };
    window.nexusStudioCloseDrawer = () => {
      nexusStudioDrawerState = '';
      document.getElementById('studio-left-drawer')?.classList.remove('studio-drawer-open');
      document.getElementById('studio-right-drawer')?.classList.remove('studio-drawer-open');
      document.getElementById('studio-drawer-backdrop')?.classList.add('hidden');
    };
    window.toggleNexusStudioPreviewFocus = () => {
      const panel = document.getElementById('nexus-hub-panel-studio');
      if (!panel) return;
      const enabled = panel.classList.toggle('studio-preview-focus');
      showToast(enabled ? 'Preview focus' : 'Editor restored', enabled ? 'The preview now fills the Studio work area.' : 'The code editor and preview are both visible again.', 'ph-browser', 'cyan');
    };
    window.nexusStudioRoleForCurrentUser = () => {
      const p = nexusActiveStudio;
      if (!p || !currentUser) return 'viewer';
      if (p.ownerUid === currentUser.uid) return 'owner';
      return p.memberRoles?.[currentUser.uid] || (p.members || []).find(m => m.uid === currentUser.uid)?.role || 'developer';
    };
