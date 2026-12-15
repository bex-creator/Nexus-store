'use strict';
    // --- DEVELOPER BETA TESTER MANAGER ---
    window.openBetaTesterManager = async () => {
      if (!currentUser) { showModal('Sign In Required', 'Sign in as the developer who published the beta releases.'); return; }
      if (window._nexusBetaManagerModalId) document.getElementById(window._nexusBetaManagerModalId)?.remove();
      const modalId = `beta-manager-${Date.now()}`;
      window._nexusBetaManagerModalId = modalId;
      document.body.insertAdjacentHTML('beforeend', `<div id="${modalId}" class="fixed inset-0 z-[235] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-6"><div class="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-violet-500/30 bg-slate-900 shadow-2xl flex flex-col"><div class="p-5 sm:p-6 border-b border-slate-800 flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-violet-300">Developer tools</p><h3 class="text-2xl font-black text-white">Beta Tester Manager</h3><p class="text-sm text-slate-400 mt-1">Remove an invite to revoke one tester, or revoke a whole beta release.</p></div><button data-click="closeModal" data-arg="${modalId}" class="p-2 text-slate-400 hover:text-white"><i class="ph-bold ph-x text-xl"></i></button></div><div id="${modalId}-body" class="p-4 sm:p-6 overflow-y-auto space-y-4"><div class="text-slate-400 text-sm">Loading your beta releases…</div></div></div></div>`);
      const body = document.getElementById(`${modalId}-body`);
      try {
        const [releaseSnap, inviteSnap] = await Promise.all([
          getDocs(query(betaReleaseCollection(), where('authorId', '==', currentUser.uid))),
          getDocs(query(betaInviteCollection(), where('authorId', '==', currentUser.uid)))
        ]);
        if (!body || !document.getElementById(modalId)) return;
        const releases = releaseSnap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0));
        const invites = inviteSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        if (!releases.length) {
          body.innerHTML = `<div class="rounded-2xl border border-slate-700 bg-slate-950/60 p-6 text-center"><i class="ph ph-flask text-3xl text-violet-300"></i><h4 class="font-black text-white mt-2">No beta releases yet</h4><p class="text-sm text-slate-400 mt-1">Publish a private beta and enter the testers' email addresses to manage invitations here.</p></div>`;
          return;
        }
        body.innerHTML = releases.map(r => {
          const releInvites = invites.filter(i => i.releaseId === r.id).sort((a,b) => String(a.email || '').localeCompare(String(b.email || '')));
          const revoked = r.status !== 'active';
          return `<article class="rounded-2xl border ${revoked ? 'border-rose-500/25' : 'border-violet-500/25'} bg-slate-950/60 p-4 sm:p-5"><div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3"><div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><h4 class="font-black text-white">${sanitizeHTML(r.targetAppTitle || 'Untitled app')} · v${sanitizeHTML(r.version || 'Beta')}</h4><span class="rounded-full px-2 py-1 text-[10px] font-black uppercase ${revoked ? 'bg-rose-500/10 text-rose-300' : 'bg-emerald-500/10 text-emerald-300'}">${revoked ? 'Revoked' : 'Active'}</span></div><p class="text-xs text-slate-500 mt-1">Created ${r.createdAt ? new Date(r.createdAt).toLocaleString() : 'date not recorded'} · ${releInvites.length} invite(s)</p><p class="text-sm text-slate-400 mt-2">${sanitizeHTML(r.changelog || 'No release notes provided.')}</p></div>${!revoked ? `<button data-click="revokeBetaRelease" data-arg="${sanitizeHTML(r.id)}" class="shrink-0 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-black text-rose-300 hover:bg-rose-500/20">Revoke release</button>` : ''}</div><div class="mt-4 border-t border-slate-800 pt-3"><p class="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-2">Invited emails</p>${releInvites.length ? `<div class="space-y-2">${releInvites.map(i => `<div class="flex items-center justify-between gap-3 rounded-xl bg-slate-900/80 px-3 py-2"><div class="min-w-0"><p class="text-sm text-slate-200 break-all">${sanitizeHTML(i.email || 'Unknown email')}</p><p class="text-[10px] text-slate-500">${sanitizeHTML(i.status || 'active')}</p></div>${!revoked && i.status === 'active' ? `<button data-click="removeBetaTester" data-arg="${sanitizeHTML(i.id)}" data-arg2="${sanitizeHTML(r.id)}" class="rounded-full px-3 py-1.5 border border-rose-500/20 text-rose-300 text-xs font-bold hover:bg-rose-500/10">Remove</button>` : ''}</div>`).join('')}</div>` : `<p class="text-sm text-slate-500">No active invitation documents were found for this release.</p>`}</div></article>`;
        }).join('');
      } catch (err) {
        console.error('Beta tester manager failed:', err);
        if (body) body.innerHTML = `<div class="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-4 text-sm text-rose-200">Could not load the beta invitation list. Check that the private_beta_releases and private_beta_invites rules allow the release owner to list their own documents.</div>`;
      }
    };

    window.removeBetaTester = async (inviteId, releaseId) => {
      if (!currentUser || !inviteId || !releaseId) return;
      if (!confirm('Remove this tester from the private beta? They will lose access to this release.')) return;
      try {
        const inviteRef = doc(db, 'artifacts', appId, 'private', 'data', 'private_beta_invites', String(inviteId));
        const inviteSnap = await getDoc(inviteRef);
        if (!inviteSnap.exists() || inviteSnap.data().authorId !== currentUser.uid || inviteSnap.data().releaseId !== String(releaseId)) throw new Error('You do not own this invitation.');
        await deleteDoc(inviteRef);
        showToast('Tester Removed', 'The invite was removed from this beta release.', 'ph-user-minus', 'emerald');
        await window.openBetaTesterManager();
      } catch (err) {
        console.error('Remove beta tester failed:', err);
        showModal('Could Not Remove Tester', err.message || 'Check the Firestore invitation rules and try again.');
      }
    };

    window.revokeBetaRelease = async (releaseId) => {
      if (!currentUser || !releaseId) return;
      if (!confirm('Revoke this entire beta release? All testers will immediately lose access. This cannot be undone from the manager.')) return;
      try {
        const releaseRef = doc(db, 'artifacts', appId, 'private', 'data', 'private_beta_releases', String(releaseId));
        const releaseSnap = await getDoc(releaseRef);
        if (!releaseSnap.exists() || releaseSnap.data().authorId !== currentUser.uid) throw new Error('You do not own this beta release.');
        if (releaseSnap.data().status === 'active') await updateDoc(releaseRef, { status: 'revoked', revokedAt: Date.now() });
        const inviteSnap = await getDocs(query(betaInviteCollection(), where('authorId', '==', currentUser.uid)));
        const releaseInvites = inviteSnap.docs.filter(inviteDoc => String(inviteDoc.data().releaseId || '') === String(releaseId));
        for (const inviteDoc of releaseInvites) await deleteDoc(inviteDoc.ref);
        showToast('Beta Release Revoked', 'Access is disabled and its invitations were removed.', 'ph-shield-check', 'emerald');
        await window.openBetaTesterManager();
      } catch (err) {
        console.error('Revoke beta release failed:', err);
        showModal('Could Not Revoke Beta', err.message || 'Check the private beta Firestore rules and try again.');
      }
    };

    // --- SIDE-BY-SIDE PUBLIC VERSION COMPARISON ---
    function publicVersionsFor(app) {
      const raw = Array.isArray(app.versionHistory) && app.versionHistory.length ? app.versionHistory : [{ version: app.version || '1.0.0', changelog: app.changelog || 'Initial release', payloadType: app.payloadType, code: app.code, appUrl: app.appUrl, timestamp: app.updatedAt || app.createdAt || Date.now() }];
      return raw.filter(v => v && v.releaseTrack !== 'beta' && ['code', 'url', 'none'].includes(v.payloadType)).slice().sort((a,b) => (Number(b.timestamp || 0) - Number(a.timestamp || 0)));
    }
    function nexusGetActivePublicAppVersion(app, targetAppId) {
      const history = publicVersionsFor(app);
      const versions = history.length ? history : [{
        version: app?.version || '1.0.0', payloadType: app?.payloadType,
        code: app?.code, appUrl: app?.appUrl,
        timestamp: Number(app?.updatedAt || app?.createdAt) || 0
      }];
      const isThisAppsDetailsPage = currentView === 'details' && String(selectedAppId) === String(targetAppId);
      const requestedVersion = isThisAppsDetailsPage && String(window.selectedAppVersionAppId || '') === String(targetAppId)
        ? window.selectedAppVersion : null;
      return (requestedVersion && versions.find(v => String(v.version) === String(requestedVersion))) || versions[0] || null;
    }

    function publicRollbackCandidates(app) {
      const currentVersion = String(app?.version || '');
      return publicVersionsFor(app).filter(v => {
        if (!v || String(v.version || '') === currentVersion) return false;
        if (v.payloadType === 'code') return typeof v.code === 'string' && v.code.trim().length > 0;
        if (v.payloadType === 'url') return !!normalizeHttpUrl(v.appUrl || '');
        return false;
      }).slice(0, 12);
    }

    window.updatePublishRollbackButton = () => {
      const card = document.getElementById('nexus-publish-rollback-card');
      const app = editingAppId ? (window.apps || []).find(a => String(a.id) === String(editingAppId)) : null;
      const visible = !!(app && currentUser && (app.authorId === currentUser.uid || window.isAuthorizedAdmin) && publicRollbackCandidates(app).length);
      if (card) card.classList.toggle('hidden', !visible);
    };

    window.openAppReleaseRollbackFromEditor = () => {
      if (!editingAppId) { showModal('Open an App First', 'Open one of your published apps in the Publishing Studio to restore a previous release.'); return; }
      window.openAppReleaseRollback(editingAppId);
    };

    window.openAppReleaseRollback = (targetAppId) => {
      const app = (window.apps || []).find(a => String(a.id) === String(targetAppId));
      if (!app) { showModal('App Not Found', 'Refresh the Store and open the app again.'); return; }
      if (!currentUser || (app.authorId !== currentUser.uid && !window.isAuthorizedAdmin)) { showModal('Permission Denied', 'Only the app publisher or an authorized Store admin can roll back a public release.'); return; }
      const candidates = publicRollbackCandidates(app);
      if (!candidates.length) { showModal('No Previous Build', 'There are no older public code or URL builds saved for this app.'); return; }
      const modalId = `public-rollback-${Date.now()}`;
      const releaseRows = candidates.map((version, index) => {
        const date = Number(version.timestamp || 0) ? new Date(Number(version.timestamp)).toLocaleString() : 'Date not recorded';
        const payload = version.payloadType === 'url' ? 'External web link' : 'Saved HTML build';
        const note = String(version.changelog || 'No release notes').slice(0, 180);
        return `<article class="rounded-2xl border border-slate-700 bg-slate-950/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><span class="text-sm font-black text-white">v${sanitizeHTML(String(version.version || 'Unknown'))}</span><span class="rounded-full bg-slate-800 px-2 py-1 text-[9px] font-black uppercase tracking-wider text-slate-400">${sanitizeHTML(payload)}</span></div><p class="text-xs text-slate-300 mt-1 break-words">${sanitizeHTML(note)}</p><p class="text-[10px] text-slate-500 mt-2">${sanitizeHTML(date)}</p></div><button type="button" data-click="restorePublicAppRelease" data-arg="${sanitizeHTML(String(app.id))}" data-arg2="${index}" class="shrink-0 rounded-xl border border-amber-400/25 bg-amber-400/10 px-4 py-2.5 text-xs font-black text-amber-100 hover:bg-amber-400/20"><i class="ph-bold ph-arrow-counter-clockwise mr-1"></i> Restore this build</button></article>`;
      }).join('');
      document.body.insertAdjacentHTML('beforeend', `<div id="${modalId}" class="fixed inset-0 z-[245] flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 sm:p-6"><section class="w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-3xl border border-amber-400/25 bg-slate-900 shadow-2xl flex flex-col"><header class="p-5 sm:p-6 border-b border-slate-800 flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-[.18em] font-black text-amber-300">Release recovery</p><h3 class="text-2xl font-black text-white mt-1">Restore a previous build</h3><p class="text-sm text-slate-400 mt-1">${sanitizeHTML(app.title)} · choose a saved public version to republish.</p></div><button data-click="closeModal" data-arg="${modalId}" class="p-2 text-slate-400 hover:text-white" aria-label="Close"><i class="ph-bold ph-x text-xl"></i></button></header><div class="p-4 sm:p-6 overflow-y-auto space-y-3">${releaseRows}<div class="rounded-xl border border-amber-400/15 bg-amber-400/5 p-3 text-[11px] leading-relaxed text-amber-100/80">Restoring creates a new release version using the selected build. It does not delete newer releases or edit the saved history. Users may need to refresh the app to load the restored build.</div></div></section></div>`);
    };

    window.restorePublicAppRelease = async (targetAppId, candidateIndex) => {
      const app = (window.apps || []).find(a => String(a.id) === String(targetAppId));
      if (!app || !currentUser || (app.authorId !== currentUser.uid && !window.isAuthorizedAdmin)) { showModal('Permission Denied', 'Only the publisher or an authorized Store admin can restore this app.'); return; }
      if (!db) { showModal('Database Unavailable', 'The Store database is not connected. No changes were made.'); return; }
      const candidates = publicRollbackCandidates(app);
      const target = candidates[Number(candidateIndex)];
      if (!target) { showModal('Version Unavailable', 'That saved version is no longer available. Refresh the Store and try again.'); return; }
      const payloadType = target.payloadType;
      const restoredUrl = payloadType === 'url' ? normalizeHttpUrl(target.appUrl || '') : null;
      const restoredCode = payloadType === 'code' ? String(target.code || '') : '';
      if ((payloadType === 'url' && !restoredUrl) || (payloadType === 'code' && !restoredCode.trim())) { showModal('Build Incomplete', 'The selected release does not contain a usable saved build. No changes were made.'); return; }
      if (payloadType === 'code') {
        const scan = scanCodeForThreats(restoredCode);
        if (scan?.block || scan?.isSus) { showModal('Rollback Paused for Security', 'The saved build is currently flagged by the Store security scanner. Review it before restoring. No changes were made.'); return; }
      }
      const targetVersion = String(target.version || 'previous');
      const currentVersion = String(app.version || '1.0.0');
      let nextVersion = currentVersion;
      const match = currentVersion.match(/^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/);
      if (match) {
        let patch = Number(match[3]) + 1;
        const used = new Set((Array.isArray(app.versionHistory) ? app.versionHistory : []).map(v => String(v?.version || '')));
        nextVersion = `${match[1]}.${match[2]}.${patch}`;
        while (used.has(nextVersion)) { patch++; nextVersion = `${match[1]}.${match[2]}.${patch}`; }
      } else {
        nextVersion = `${currentVersion || '1.0.0'}-rollback-${Date.now().toString(36).slice(-5)}`;
      }
      const previousEntry = {
        version: nextVersion,
        changelog: `Rollback: restored the saved build from v${targetVersion}.`,
        payloadType,
        appUrl: payloadType === 'url' ? restoredUrl : null,
        code: payloadType === 'code' ? restoredCode : null,
        releaseTrack: 'public',
        timestamp: Date.now(),
        isRollback: true,
        restoredVersion: targetVersion
      };
      const confirmMessage = `Restore v${targetVersion} for “${app.title}”?\n\nThis will publish the saved build as v${nextVersion}. Newer releases remain in version history.`;
      if (!window.confirm(confirmMessage)) return;
      const buttons = Array.from(document.querySelectorAll('[data-click="restorePublicAppRelease"]')).filter(button => String(button.dataset.arg || '') === String(targetAppId));
      buttons.forEach(button => { button.disabled = true; button.innerHTML = '<i class="ph ph-spinner animate-spin"></i> Restoring…'; });
      try {
        const appRef = doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', String(targetAppId));
        const newHistory = Array.isArray(app.versionHistory) ? [...app.versionHistory] : [];
        newHistory.push(previousEntry);
        const now = Date.now();
        await updateDoc(appRef, {
          version: nextVersion,
          changelog: previousEntry.changelog,
          payloadType,
          appUrl: payloadType === 'url' ? restoredUrl : null,
          code: payloadType === 'code' ? restoredCode : null,
          size: payloadType === 'url' ? 'Link' : '1 MB',
          versionHistory: newHistory,
          releaseTrack: 'public',
          releaseStatus: 'published',
          updatedAt: now,
          isBroken: false,
          brokenReason: null
        });
        Object.assign(app, { version: nextVersion, changelog: previousEntry.changelog, payloadType, appUrl: previousEntry.appUrl, code: previousEntry.code, size: previousEntry.payloadType === 'url' ? 'Link' : '1 MB', versionHistory: newHistory, releaseTrack: 'public', releaseStatus: 'published', updatedAt: now, isBroken: false, brokenReason: null });
        try { logActivity('ROLLBACK', app.title, `Restored v${targetVersion} as a new public release v${nextVersion}.`); } catch (_) {}
        document.querySelectorAll('[id^="public-rollback-"]').forEach(modal => modal.remove());
        showToast('Previous build restored', `${app.title} is now serving the saved build as v${nextVersion}. Newer versions remain in history.`, 'ph-check-circle', 'emerald');
        window.updatePublishRollbackButton?.();
        await nexusRefreshPublicCatalogue(true);
        if (currentView === 'details' && String(selectedAppId) === String(targetAppId)) renderDetails(targetAppId);
      } catch (error) {
        console.error('Public app rollback failed:', error);
        showModal('Rollback Failed', `The Store could not restore v${targetVersion}. No success was recorded.\n\n${error?.message || 'Unknown database error'}`);
        buttons.forEach(button => { button.disabled = false; button.innerHTML = '<i class="ph-bold ph-arrow-counter-clockwise mr-1"></i> Restore this build'; });
      }
    };
    function compareField(label, a, b) {
      const changed = String(a ?? '') !== String(b ?? '');
      return `<tr class="border-t border-slate-800"><th scope="row" class="p-3 text-left text-xs font-bold text-slate-400 align-top w-32">${sanitizeHTML(label)}</th><td class="p-3 text-sm text-slate-200 align-top ${changed ? 'bg-indigo-500/10' : ''}">${sanitizeHTML(a || 'Not provided')}</td><td class="p-3 text-sm text-slate-200 align-top ${changed ? 'bg-violet-500/10' : ''}">${sanitizeHTML(b || 'Not provided')}</td></tr>`;
    }
    window.openVersionComparison = (targetAppId) => {
      const app = window.apps.find(a => String(a.id) === String(targetAppId));
      if (!app) return;
      const versions = publicVersionsFor(app);
      const modalId = `version-compare-${Date.now()}`;
      if (versions.length < 2) {
        showModal('Not Enough Versions', 'This app needs at least two public versions with saved history before they can be compared.');
        return;
      }
      document.body.insertAdjacentHTML('beforeend', `<div id="${modalId}" class="fixed inset-0 z-[235] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-6"><div class="w-full max-w-4xl max-h-[90vh] overflow-hidden rounded-3xl border border-indigo-500/30 bg-slate-900 shadow-2xl flex flex-col"><div class="p-5 sm:p-6 border-b border-slate-800 flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-indigo-300">Release history</p><h3 class="text-2xl font-black text-white">Compare versions</h3><p class="text-sm text-slate-400 mt-1">${sanitizeHTML(app.title)} · differences are highlighted. Source code is never displayed here.</p></div><button data-click="closeModal" data-arg="${modalId}" class="p-2 text-slate-400 hover:text-white"><i class="ph-bold ph-x text-xl"></i></button></div><div class="p-4 sm:p-6 overflow-auto"><div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5"><div><label class="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Version A</label><select id="${modalId}-a" onchange="window.refreshVersionComparison('${sanitizeHTML(app.id)}','${modalId}')" class="w-full rounded-xl border border-slate-700 bg-slate-950 text-white p-3">${versions.map((v,i) => `<option value="${i}" ${i === 1 ? 'selected' : ''}>v${sanitizeHTML(v.version || 'Unknown')} · ${new Date(v.timestamp || 0).toLocaleDateString()}</option>`).join('')}</select></div><div><label class="block text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Version B</label><select id="${modalId}-b" onchange="window.refreshVersionComparison('${sanitizeHTML(app.id)}','${modalId}')" class="w-full rounded-xl border border-slate-700 bg-slate-950 text-white p-3">${versions.map((v,i) => `<option value="${i}" ${i === 0 ? 'selected' : ''}>v${sanitizeHTML(v.version || 'Unknown')} · ${new Date(v.timestamp || 0).toLocaleDateString()}</option>`).join('')}</select></div></div><div id="${modalId}-table" class="overflow-x-auto"></div><p class="text-[11px] text-slate-500 mt-4">Only saved release metadata is compared. Changes to the code or external website itself are not automatically inspected.</p></div></div></div>`);
      window.refreshVersionComparison(app.id, modalId);
    };
    window.refreshVersionComparison = (targetAppId, modalId) => {
      const app = window.apps.find(a => String(a.id) === String(targetAppId));
      const modal = document.getElementById(modalId);
      if (!app || !modal) return;
      const versions = publicVersionsFor(app);
      const aSelect = document.getElementById(`${modalId}-a`);
      const bSelect = document.getElementById(`${modalId}-b`);
      const table = document.getElementById(`${modalId}-table`);
      if (!aSelect || !bSelect || !table) return;
      const a = versions[Number(aSelect.value)] || versions[0];
      const b = versions[Number(bSelect.value)] || versions[0];
      const kind = v => v.payloadType === 'url' ? 'External website link' : v.payloadType === 'code' ? 'Embedded HTML/JavaScript' : 'Coming soon / no launch payload';
      const dest = v => { const u = normalizeHttpUrl(v.appUrl); return u ? new URL(u).hostname : (v.payloadType === 'code' ? 'Runs embedded web code' : 'Not provided'); };
      const date = v => v.timestamp ? new Date(v.timestamp).toLocaleString() : 'Not recorded';
      table.innerHTML = `<table class="w-full min-w-[580px] border border-slate-800 rounded-xl overflow-hidden"><thead><tr class="bg-slate-950"><th class="p-3 text-left text-[10px] uppercase tracking-widest text-slate-500">Field</th><th class="p-3 text-left text-sm font-black text-indigo-200">v${sanitizeHTML(a.version || 'Unknown')}</th><th class="p-3 text-left text-sm font-black text-violet-200">v${sanitizeHTML(b.version || 'Unknown')}</th></tr></thead><tbody>${compareField('Released', date(a), date(b))}${compareField('Release notes', a.changelog || 'Not provided', b.changelog || 'Not provided')}${compareField('Launch type', kind(a), kind(b))}${compareField('Destination', dest(a), dest(b))}</tbody></table>`;
    };

    // --- PUBLIC APP TRANSPARENCY REPORT ---
    window.openAppTransparency = (targetAppId) => {
      const app = window.apps.find(a => String(a.id) === String(targetAppId));
      if (!app) return;
      const modalId = `transparency-${Date.now()}`;
      const updated = app.updatedAt || app.createdAt || (Array.isArray(app.versionHistory) ? Math.max(0, ...app.versionHistory.map(v => v.timestamp || 0)) : 0);
      const updatedText = updated ? new Date(updated).toLocaleString() : 'Not recorded';
      const dest = normalizeHttpUrl(app.appUrl);
      const privacy = normalizeHttpUrl(app.privacyPolicyUrl);
      const links = [...new Set((Array.isArray(app.externalLinks) ? app.externalLinks : []).map(normalizeHttpUrl).filter(Boolean))];
      if (dest && !links.includes(dest)) links.unshift(dest);
      const linkList = links.length ? `<ul class="space-y-2">${links.map(href => `<li><a class="text-sky-300 hover:underline break-all" href="${sanitizeHTML(href)}" target="_blank" rel="noopener noreferrer">${sanitizeHTML(new URL(href).hostname)} <i class="ph-bold ph-arrow-square-out"></i></a></li>`).join('')}</ul>` : '<p class="text-sm text-slate-400">No external destinations were declared.</p>';
      const policyBlock = privacy ? `<a href="${sanitizeHTML(privacy)}" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 text-sky-300 hover:underline break-all">${sanitizeHTML(new URL(privacy).hostname)} <i class="ph-bold ph-arrow-square-out"></i></a>` : '<p class="text-sm text-amber-200">Not provided by the developer. This does not mean the app collects no data.</p>';
      const payloadLabel = app.releaseStatus === 'comingSoon' ? 'Coming soon' : app.releaseStatus === 'betaOnly' ? 'Invite-only web beta' : app.payloadType === 'url' ? 'Opens an external website' : app.payloadType === 'code' ? 'Embedded HTML/JavaScript web app' : 'No public launch payload recorded';
      document.body.insertAdjacentHTML('beforeend', `<div id="${modalId}" class="fixed inset-0 z-[235] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-6"><div class="w-full max-w-2xl max-h-[90vh] overflow-hidden rounded-3xl border border-sky-500/30 bg-slate-900 shadow-2xl flex flex-col"><div class="p-5 sm:p-6 border-b border-slate-800 flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-widest font-black text-sky-300">Public disclosure</p><h3 class="text-2xl font-black text-white">App Transparency Report</h3><p class="text-sm text-slate-400 mt-1">${sanitizeHTML(app.title)}</p></div><button data-click="closeModal" data-arg="${modalId}" class="p-2 text-slate-400 hover:text-white"><i class="ph-bold ph-x text-xl"></i></button></div><div class="p-5 sm:p-6 overflow-y-auto space-y-4"><div class="rounded-2xl border border-slate-700 bg-slate-950/60 p-4"><p class="text-[10px] uppercase tracking-widest text-slate-500 font-black">Developer identity</p><p class="font-bold text-white mt-1">${sanitizeHTML(app.developer || 'Not provided')}</p><p class="text-xs text-slate-500 mt-1">${app.authorId ? 'Linked to a Nexus Store publisher account.' : 'A publisher account ID is not recorded on this listing.'}</p></div><div class="grid sm:grid-cols-2 gap-3"><div class="rounded-2xl border border-slate-700 p-4"><p class="text-[10px] uppercase tracking-widest text-slate-500 font-black">Last updated</p><p class="text-sm text-slate-200 mt-2">${sanitizeHTML(updatedText)}</p></div><div class="rounded-2xl border border-slate-700 p-4"><p class="text-[10px] uppercase tracking-widest text-slate-500 font-black">Launch type</p><p class="text-sm text-slate-200 mt-2">${sanitizeHTML(payloadLabel)}</p></div></div><div class="rounded-2xl border border-slate-700 p-4"><p class="text-[10px] uppercase tracking-widest text-slate-500 font-black mb-3">Declared external destinations</p>${linkList}</div><div class="rounded-2xl border border-slate-700 p-4"><p class="text-[10px] uppercase tracking-widest text-slate-500 font-black mb-3">Privacy policy</p>${policyBlock}</div><div class="rounded-2xl border border-amber-500/20 bg-amber-500/5 p-4"><p class="text-xs text-amber-100 leading-relaxed">These details are supplied by the developer and generated from Store metadata. Nexus Store has not independently audited this app's code, network traffic, or privacy practices. Missing information should be treated as unknown.</p></div></div></div></div>`);
    };

    function normalizeHttpUrl(value) {
      const raw = String(value || '').trim();
      if (!raw) return null;
      try {
        const u = new URL(raw);
        if (!['https:', 'http:'].includes(u.protocol) || !u.hostname || u.username || u.password) return null;
        return u.href;
      } catch (_) { return null; }
    }

    // --- APP STATUS & KNOWN ISSUES ---
    const APP_STATUS_META = {
      operational: { key: 'operational', label: 'Operational', shortLabel: 'Operational', border: 'border-emerald-500/25', bg: 'bg-emerald-500/5', text: 'text-emerald-500', pill: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border border-emerald-500/20', dot: 'bg-emerald-500' },
      degraded: { key: 'degraded', label: 'Degraded performance', shortLabel: 'Degraded', border: 'border-amber-500/30', bg: 'bg-amber-500/5', text: 'text-amber-500', pill: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20', dot: 'bg-amber-500' },
      maintenance: { key: 'maintenance', label: 'Scheduled maintenance', shortLabel: 'Maintenance', border: 'border-indigo-500/30', bg: 'bg-indigo-500/5', text: 'text-indigo-500', pill: 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20', dot: 'bg-indigo-500' },
      outage: { key: 'outage', label: 'Service outage', shortLabel: 'Outage', border: 'border-rose-500/30', bg: 'bg-rose-500/5', text: 'text-rose-500', pill: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20', dot: 'bg-rose-500' }
    };
    function getAppStatusMeta(app) {
      const key = Object.prototype.hasOwnProperty.call(APP_STATUS_META, app?.statusPageState) ? app.statusPageState : 'operational';
      return APP_STATUS_META[key];
    }

    window.openAppStatusEditor = (targetAppId) => {
      const app = window.apps.find(a => String(a.id) === String(targetAppId));
      if (!app) return;
      if (!currentUser || !app.__storeDoc || !app.authorId || (app.authorId !== currentUser.uid && !window.isAuthorizedAdmin)) {
        showModal('Status Editor Unavailable', 'Only this app’s publisher or a Nexus Store administrator can update its public status.');
        return;
      }
      const modalId = `app-status-editor-${Date.now()}`;
      const currentState = Object.prototype.hasOwnProperty.call(APP_STATUS_META, app.statusPageState) ? app.statusPageState : 'operational';
      const known = Array.isArray(app.statusKnownIssues) ? app.statusKnownIssues.join('\n') : '';
      document.body.insertAdjacentHTML('beforeend', `<div id="${modalId}" class="fixed inset-0 z-[240] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-6"><div class="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl border border-emerald-500/25 bg-slate-900 p-5 sm:p-6 shadow-2xl"><div class="flex items-start justify-between gap-3 mb-5"><div><p class="text-[10px] uppercase tracking-widest font-black text-emerald-300">Publisher tools</p><h3 class="text-2xl font-black text-white">App Status & Known Issues</h3><p class="text-sm text-slate-400 mt-1">${sanitizeHTML(app.title)} · changes are displayed publicly.</p></div><button type="button" data-click="closeModal" data-arg="${modalId}" class="p-2 text-slate-400 hover:text-white"><i class="ph-bold ph-x text-xl"></i></button></div><form data-submit="saveAppStatus" data-arg="${sanitizeHTML(app.id)}" data-modal-id="${modalId}" class="space-y-4"><div><label class="block text-xs font-bold text-slate-300 mb-1">Current status</label><select id="${modalId}-state" class="w-full rounded-xl border border-slate-700 bg-slate-950 text-white px-3 py-3 text-sm"><option value="operational" ${currentState === 'operational' ? 'selected' : ''}>Operational — working normally</option><option value="degraded" ${currentState === 'degraded' ? 'selected' : ''}>Degraded performance — some features may be slow/broken</option><option value="maintenance" ${currentState === 'maintenance' ? 'selected' : ''}>Maintenance — temporarily unavailable</option><option value="outage" ${currentState === 'outage' ? 'selected' : ''}>Service outage — not working</option></select></div><div><label class="block text-xs font-bold text-slate-300 mb-1">Public status update</label><textarea id="${modalId}-message" maxlength="400" rows="3" class="w-full rounded-xl border border-slate-700 bg-slate-950 text-white px-3 py-3 text-sm" placeholder="Example: Multiplayer is temporarily unavailable while we fix the connection issue.">${sanitizeHTML(app.statusPageMessage || '')}</textarea><p class="text-[10px] text-slate-500 mt-1">Up to 400 characters.</p></div><div><label class="block text-xs font-bold text-slate-300 mb-1">Known issues (one issue per line)</label><textarea id="${modalId}-issues" maxlength="1000" rows="4" class="w-full rounded-xl border border-slate-700 bg-slate-950 text-white px-3 py-3 text-sm" placeholder="Login may take longer than usual\nController support is temporarily unavailable">${sanitizeHTML(known)}</textarea><p class="text-[10px] text-slate-500 mt-1">Up to 6 issues. Do not include private information.</p></div><div class="flex flex-wrap justify-end gap-2 pt-2"><button type="button" data-click="closeModal" data-arg="${modalId}" class="rounded-xl px-4 py-2.5 font-bold text-sm text-slate-300 hover:bg-slate-800">Cancel</button><button type="submit" class="rounded-xl bg-emerald-400 px-5 py-2.5 font-black text-sm text-slate-950 hover:bg-emerald-300"><i class="ph-bold ph-floppy-disk mr-1"></i> Save Status</button></div></form><p class="text-[10px] text-slate-500 mt-4">This status is publisher-reported; it is not an automatic uptime monitor.</p></div></div>`);
    };

    window.saveAppStatus = async (e, targetAppId) => {
      e.preventDefault();
      const form = e.target;
      const modalId = form.dataset.modalId;
      const app = window.apps.find(a => String(a.id) === String(targetAppId));
      if (!app || !currentUser || !app.__storeDoc || !app.authorId || (app.authorId !== currentUser.uid && !window.isAuthorizedAdmin)) {
        showModal('Permission Denied', 'Only this app’s publisher or a Nexus Store administrator can update its status.');
        return;
      }
      const state = document.getElementById(`${modalId}-state`)?.value || 'operational';
      if (!Object.prototype.hasOwnProperty.call(APP_STATUS_META, state)) return;
      const message = String(document.getElementById(`${modalId}-message`)?.value || '').trim().slice(0, 400);
      const issues = String(document.getElementById(`${modalId}-issues`)?.value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean).slice(0, 6).map(s => s.slice(0, 160));
      const btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i> Saving...'; }
      const payload = { statusPageState: state, statusPageMessage: message, statusKnownIssues: issues, statusUpdatedAt: Date.now(), statusUpdatedBy: currentUser.uid };
      try {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', String(app.id)), payload);
        Object.assign(app, payload);
        window.closeModal(modalId);
        if (currentView === 'details') renderDetails(app.id);
        showToast('Status updated', 'The public status page has been updated.', 'ph-heartbeat', state === 'outage' ? 'rose' : 'emerald');
        logActivity('APP_STATUS', app.title, `Status changed to ${APP_STATUS_META[state].label}`);
      } catch (err) {
        console.error('App status save failed:', err);
        showModal('Could Not Update Status', 'The status could not be saved. Check the Firestore rules for uploaded_apps and make sure publishers can update their own app documents.');
      } finally {
        if (btn && document.getElementById(modalId)) { btn.disabled = false; btn.innerHTML = '<i class="ph-bold ph-floppy-disk mr-1"></i> Save Status'; }
      }
    };

    // --- DEVELOPER STUDIO SETTINGS ---
    window.openStudioSettings = () => {
      if (!currentUser) { showModal('Sign In Required', 'Sign in to customize your Developer Studio.'); return; }
      const me = systemUsers.find(u => u.uid === currentUser.uid);
      if (!me) { showModal('Profile Not Ready', 'Your Store profile is still loading. Try again in a moment.'); return; }
      const linksText = (Array.isArray(me.studioLinks) ? me.studioLinks : []).slice(0, 5).map(l => `${String(l.label || 'My work').replace(/[|\\n]/g, ' ')} | ${l.url || ''}`).join('\n');
      const modalId = `studio-settings-${Date.now()}`;
      document.body.insertAdjacentHTML('beforeend', `<div id="${modalId}" class="fixed inset-0 z-[240] flex items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3 sm:p-6"><div class="w-full max-w-xl max-h-[92vh] overflow-y-auto rounded-3xl border border-cyan-500/25 bg-slate-900 p-5 sm:p-6 shadow-2xl"><div class="flex items-start justify-between gap-3 mb-5"><div><p class="text-[10px] uppercase tracking-widest font-black text-cyan-300">Creator settings</p><h3 class="text-2xl font-black text-white">Customize Developer Studio</h3><p class="text-sm text-slate-400 mt-1">Your announcement and links appear on your public studio page.</p></div><button type="button" data-click="closeModal" data-arg="${modalId}" class="p-2 text-slate-400 hover:text-white"><i class="ph-bold ph-x text-xl"></i></button></div><form data-submit="submitStudioSettings" data-modal-id="${modalId}" class="space-y-4"><div><label class="block text-xs font-bold text-slate-300 mb-1">Studio announcement</label><textarea id="${modalId}-announcement" maxlength="400" rows="4" class="w-full rounded-xl border border-slate-700 bg-slate-950 text-white px-3 py-3 text-sm" placeholder="What are you building? Any news for your players?">${sanitizeHTML(me.studioAnnouncement || '')}</textarea><p class="text-[10px] text-slate-500 mt-1">Up to 400 characters.</p></div><div><label class="block text-xs font-bold text-slate-300 mb-1">Links to your other work</label><textarea id="${modalId}-links" maxlength="1500" rows="5" class="w-full rounded-xl border border-slate-700 bg-slate-950 text-white px-3 py-3 text-sm" placeholder="My Website | https://example.com\nMy GitHub | https://github.com/username">${sanitizeHTML(linksText)}</textarea><p class="text-[10px] text-slate-500 mt-1">One per line in “Label | https://address” format. Up to 5 links. Only HTTP/HTTPS links are accepted.</p></div><div><label class="block text-xs font-bold text-slate-300 mb-1">Custom domain / studio website</label><input id="${modalId}-domain" maxlength="250" type="text" value="${sanitizeHTML(me.studioDomainUrl || '')}" class="w-full rounded-xl border border-slate-700 bg-slate-950 text-white px-3 py-3 text-sm" placeholder="https://yourstudio.com"><p class="text-[10px] text-slate-500 mt-1">Adds an external website link to your public Studio profile. This does not configure DNS or hosting for the domain.</p></div><div class="flex justify-end gap-2 pt-2"><button type="button" data-click="closeModal" data-arg="${modalId}" class="rounded-xl px-4 py-2.5 font-bold text-sm text-slate-300 hover:bg-slate-800">Cancel</button><button type="submit" class="rounded-xl bg-cyan-300 px-5 py-2.5 font-black text-sm text-slate-950 hover:bg-cyan-200"><i class="ph-bold ph-floppy-disk mr-1"></i> Save Studio</button></div></form></div></div>`);
    };

    window.submitStudioSettings = async (e) => {
      e.preventDefault();
      const form = e.target;
      const modalId = form.dataset.modalId;
      if (!currentUser || !db) return;
      const me = systemUsers.find(u => u.uid === currentUser.uid);
      if (!me) { showModal('Profile Not Ready', 'Your Store profile is still loading. Try again in a moment.'); return; }
      const announcement = String(document.getElementById(`${modalId}-announcement`)?.value || '').trim().slice(0, 400);
      const rawDomain = String(document.getElementById(`${modalId}-domain`)?.value || '').trim();
      const domainCandidate = rawDomain && !/^https?:\/\//i.test(rawDomain) ? `https://${rawDomain}` : rawDomain;
      const studioDomainUrl = rawDomain ? normalizeHttpUrl(domainCandidate) : '';
      if (rawDomain && !studioDomainUrl) { showModal('Invalid Studio Domain', 'Enter a valid domain or HTTPS website URL.'); return; }
      const rawLines = String(document.getElementById(`${modalId}-links`)?.value || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
      if (rawLines.length > 5) { showModal('Too Many Links', 'Developer Studio supports up to 5 links.'); return; }
      const studioLinks = [];
      for (const line of rawLines) {
        const parts = line.split('|');
        const label = String(parts.shift() || '').trim().slice(0, 48) || 'My work';
        const rawUrl = parts.join('|').trim();
        const url = normalizeHttpUrl(rawUrl);
        if (!url) { showModal('Invalid Link', `“${sanitizeHTML(label)}” needs a valid HTTP or HTTPS URL.`); return; }
        studioLinks.push({ label, url });
      }
      const btn = form.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i> Saving...'; }
      try {
        const studioUpdatedAt = Date.now();
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid), {
          studioAnnouncement: announcement,
          studioAnnouncementUpdatedAt: studioUpdatedAt,
          studioLinks,
          studioDomainUrl
        });
        // Update the in-memory profile too; do not wait for the next Firestore snapshot to refresh the page.
        me.studioAnnouncement = announcement;
        me.studioAnnouncementUpdatedAt = studioUpdatedAt;
        me.studioLinks = studioLinks;
        me.studioDomainUrl = studioDomainUrl;
        window.closeModal(modalId);
        renderProfile(currentUser.uid);
        showToast('Studio saved', 'Your public studio page has been updated.', 'ph-buildings', 'cyan');
        logActivity('STUDIO', me.customDisplayName || me.username || 'Developer', 'Updated studio announcement and links');
      } catch (err) {
        console.error('Developer Studio save failed:', err);
        showModal('Could Not Save Studio', 'Your settings could not be saved. Check the Firestore rules for your own users profile document.');
      } finally {
        if (btn && document.getElementById(modalId)) { btn.disabled = false; btn.innerHTML = '<i class="ph-bold ph-floppy-disk mr-1"></i> Save Studio'; }
      }
    };

    // --- PRIVATE WEB BETA BUILDS ---
    // Invites are stored one-per-email so invited testers cannot see other testers' email addresses.
    const betaInviteCollection = () => collection(db, 'artifacts', appId, 'private', 'data', 'private_beta_invites');
    const betaReleaseCollection = () => collection(db, 'artifacts', appId, 'private', 'data', 'private_beta_releases');
    const betaInviteDocId = (releaseId, email) => `${String(releaseId)}__${String(email).trim().toLowerCase()}`;

    window.openPrivateBetaBuilds = async (targetAppId) => {
      if (!currentUser) { showModal('Sign In Required', 'Sign in with the account invited to this beta.'); return; }
      const app = window.apps.find(a => String(a.id) === String(targetAppId));
      if (!app) return;
      const modalId = `private-beta-${Date.now()}`;
      document.body.insertAdjacentHTML('beforeend', `<div id="${modalId}" class="fixed inset-0 z-[230] flex items-center justify-center bg-slate-950/75 backdrop-blur-sm px-4 py-6"><div class="w-full max-w-2xl rounded-3xl border border-violet-500/30 bg-slate-900 p-6 shadow-2xl"><div class="flex items-start justify-between gap-3 mb-5"><div><p class="text-[10px] uppercase tracking-widest font-black text-violet-300">Private Beta</p><h3 class="text-xl font-black text-white">${sanitizeHTML(app.title)} beta builds</h3><p class="text-sm text-slate-400 mt-1">Access is checked against the email address on your verified account.</p></div><button data-click="closeModal" data-arg="${modalId}" class="text-slate-400 hover:text-white p-2"><i class="ph-bold ph-x text-xl"></i></button></div><div id="${modalId}-list" class="text-sm text-slate-400">Checking tester access…</div></div></div>`);
      const list = document.getElementById(`${modalId}-list`);
      try {
        const base = betaReleaseCollection();
        const invites = betaInviteCollection();
        const testerEmail = String(currentUser.email || '').trim().toLowerCase();
        const testerQuery = (testerEmail && currentUser.emailVerified)
          ? getDocs(query(invites, where('targetAppId', '==', String(targetAppId)), where('email', '==', testerEmail), where('status', '==', 'active')))
          : Promise.resolve({ docs: [] });
        const [testerInvitesSnap, ownerSnap] = await Promise.all([
          testerQuery,
          getDocs(query(base, where('targetAppId', '==', String(targetAppId)), where('authorId', '==', currentUser.uid)))
        ]);
        const invitedReleaseIds = new Set(testerInvitesSnap.docs.map(d => String(d.data().releaseId || '')).filter(Boolean));
        const invitedReleaseDocs = await Promise.all([...invitedReleaseIds].map(async releaseId => {
          const releaseSnap = await getDoc(doc(base, releaseId));
          return releaseSnap.exists() ? { id: releaseSnap.id, ...releaseSnap.data() } : null;
        }));
        const docs = new Map();
        [...invitedReleaseDocs.filter(Boolean), ...ownerSnap.docs.map(d => ({ id: d.id, ...d.data() }))].forEach(d => docs.set(d.id, d));
        const builds = [...docs.values()].filter(b => b.status !== 'revoked' && (b.authorId === currentUser.uid || invitedReleaseIds.has(b.id))).sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0));
        if (!builds.length) {
          list.innerHTML = `<p class="rounded-xl bg-slate-800/70 p-4">${!currentUser.email ? 'This account has no email address. Sign in with the email address the developer invited.' : (!currentUser.emailVerified ? 'Verify the email address on your account before accessing private beta builds.' : 'No beta builds are available to this email address. Check with the developer that the right email was invited.')}</p>`;
          return;
        }
        list.innerHTML = `<div class="space-y-3">${builds.map(b => `<article class="rounded-xl border border-slate-700 bg-slate-950/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div class="min-w-0"><div class="font-black text-white">Version ${sanitizeHTML(b.version || 'Beta')}</div><p class="text-xs text-slate-400 mt-1">${sanitizeHTML(b.changelog || 'Private beta build')} · ${sanitizeHTML(b.payloadType === 'url' ? 'Web link' : 'HTML app')}</p></div><button data-click="launchPrivateBeta" data-arg="${sanitizeHTML(b.id)}" data-arg2="${sanitizeHTML(targetAppId)}" class="px-4 py-2 rounded-full bg-violet-500 hover:bg-violet-400 text-white font-bold whitespace-nowrap"><i class="ph-fill ph-play mr-1"></i> Launch beta</button></article>`).join('')}</div>`;
      } catch (err) {
        console.error('Private beta list failed:', err);
        list.innerHTML = '<p class="rounded-xl bg-rose-950/40 border border-rose-500/30 p-4 text-rose-200">Could not read beta builds. Merge the private_beta_releases and private_beta_invites Firestore rules from the updated rules file.</p>';
      }
    };

    window.launchPrivateBeta = async (releaseId, targetAppId) => {
      if (!currentUser) { showModal('Sign In Required', 'Sign in with the email address invited to this beta.'); return; }
      const tab = window.open('about:blank', '_blank');
      if (!tab) { showModal('Popup Blocked', 'Allow pop-ups for Nexus Store so the beta can open in a separate tab.'); return; }
      try {
        const ref = doc(db, 'artifacts', appId, 'private', 'data', 'private_beta_releases', String(releaseId));
        const snap = await getDoc(ref);
        if (!snap.exists()) throw new Error('This beta build no longer exists.');
        const release = snap.data();
        const isOwner = release.authorId === currentUser.uid;
        let isInvited = false;
        const testerEmail = String(currentUser.email || '').trim().toLowerCase();
        if (!isOwner && testerEmail && currentUser.emailVerified) {
          const inviteRef = doc(db, 'artifacts', appId, 'private', 'data', 'private_beta_invites', betaInviteDocId(releaseId, testerEmail));
          const inviteSnap = await getDoc(inviteRef);
          isInvited = inviteSnap.exists() && inviteSnap.data().status === 'active' && inviteSnap.data().email === testerEmail && String(inviteSnap.data().releaseId) === String(releaseId);
        }
        if (!(isOwner || isInvited) || String(release.targetAppId) !== String(targetAppId) || release.status === 'revoked') throw new Error('This account is not invited to that beta build. Use the exact email address the developer invited and verify it first.');
        if (release.payloadType === 'url') {
          const url = new URL(String(release.appUrl || ''));
          if (!['https:', 'http:'].includes(url.protocol)) throw new Error('The beta contains an invalid web URL.');
          tab.opener = null;
          tab.location.href = url.href;
        } else if (release.payloadType === 'code' && typeof release.code === 'string' && release.code.length) {
          const blobUrl = URL.createObjectURL(new Blob([release.code], { type: 'text/html' }));
          tab.opener = null;
          tab.location.href = blobUrl;
          setTimeout(() => URL.revokeObjectURL(blobUrl), 120000);
        } else {
          throw new Error('This beta release does not contain a supported web build.');
        }
        const app = window.apps.find(a => String(a.id) === String(targetAppId));
        logActivity('BETA_LAUNCH', app?.title || release.targetAppTitle || 'Private Beta', `Launched private beta v${release.version || 'Beta'}.`);
      } catch (err) {
        try { tab.close(); } catch (_) {}
        console.error('Private beta launch failed:', err);
        showModal('Could Not Launch Beta', err.message || 'The beta release could not be opened.');
      }
    };

    // --- COMING SOON ALERTS AND BUG REPORTS ---
    window.notifyComingSoon = async (targetAppId) => {
      if (!currentUser) {
        showModal('Sign In Required', 'Sign in to get a Nexus Store notification when this app launches.');
        document.getElementById('auth-modal')?.classList.remove('hidden');
        document.getElementById('auth-modal')?.classList.add('flex');
        return;
      }
      const app = window.apps.find(a => a.id === targetAppId);
      if (!app) return;
      try {
        const subId = `${String(targetAppId).replace(/[^A-Za-z0-9_-]/g, '_')}__${currentUser.uid}`;
        await setDoc(doc(db, 'artifacts', appId, 'private', 'data', 'coming_soon_subscriptions', subId), {
          targetAppId: String(targetAppId), uid: currentUser.uid, appTitle: app.title, createdAt: Date.now()
        }, { merge: true });
        showToast('Release Alert Saved', `We'll notify you in Nexus Store when ${app.title} launches.`, 'ph-bell-ringing', 'cyan');
      } catch (err) {
        console.error('Coming soon subscription failed:', err);
        showModal('Could Not Save Alert', 'The release alert could not be saved. Check your Firestore rules and try again.');
      }
    };


    // Render assistant Markdown into safe, readable HTML (all source text is escaped first).
    window.nexusRenderAIText = function(value) {
      const source = String(value == null ? '' : value).replace(/\r\n?/g, '\n');
      const escapeText = (text) => (typeof sanitizeHTML === 'function'
        ? sanitizeHTML(text)
        : String(text).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])));
      const safe = escapeText(source);
      const codeBlocks = [];
      let content = safe.replace(/```(?:[a-z0-9_-]+)?\s*\n([\s\S]*?)```/gi, (_, code) => {
        const token = `NXAI_CODE_BLOCK_${codeBlocks.length}_END`;
        codeBlocks.push(`<pre><code>${code.replace(/\n+$/, '')}</code></pre>`);
        return token;
      });
      const inline = (text) => text
        .replace(/`([^`\n]+)`/g, '<code>$1</code>')
        .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
        .replace(/__([^_\n]+)__/g, '<strong>$1</strong>')
        .replace(/~~([^~\n]+)~~/g, '<del>$1</del>')
        .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');

      const lines = content.split('\n');
      const out = [];
      let paragraph = [];
      let listType = null;
      const closeList = () => {
        if (listType) out.push(listType === 'ul' ? '</ul>' : '</ol>');
        listType = null;
      };
      const flushParagraph = () => {
        if (!paragraph.length) return;
        const joined = paragraph.join('<br>');
        const codeToken = /^NXAI_CODE_BLOCK_\d+_END$/.test(joined.trim());
        out.push(codeToken ? joined.trim() : `<p>${inline(joined)}</p>`);
        paragraph = [];
      };

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) { flushParagraph(); closeList(); continue; }
        const heading = trimmed.match(/^(#{1,3})\s+(.+)$/);
        const bullet = trimmed.match(/^[-*+]\s+(.+)$/);
        const numbered = trimmed.match(/^\d+[.)]\s+(.+)$/);
        const quote = trimmed.match(/^>\s?(.*)$/);
        if (heading) {
          flushParagraph(); closeList();
          const level = Math.min(4, heading[1].length + 1);
          out.push(`<h${level}>${inline(heading[2])}</h${level}>`);
        } else if (bullet || numbered) {
          flushParagraph();
          const nextType = bullet ? 'ul' : 'ol';
          if (listType !== nextType) { closeList(); out.push(`<${nextType} class="nx-ai-list">`); listType = nextType; }
          out.push(`<li>${inline((bullet || numbered)[1])}</li>`);
        } else if (quote) {
          flushParagraph(); closeList(); out.push(`<blockquote>${inline(quote[1])}</blockquote>`);
        } else if (/^NXAI_CODE_BLOCK_\d+_END$/.test(trimmed)) {
          flushParagraph(); closeList(); out.push(trimmed);
        } else {
          closeList(); paragraph.push(trimmed);
        }
      }
      flushParagraph(); closeList();
      let result = out.join('');
      codeBlocks.forEach((block, index) => { result = result.replace(`NXAI_CODE_BLOCK_${index}_END`, block); });
      return result || '<p></p>';
    };

    // Generate actionable, account-specific support guidance and deliver it through the existing inbox.
    window.nexusSendSupportInboxReply = async function({ recipientId, sourceType, appTitle = '', reportType = '', details = '' } = {}) {
      if (!recipientId) throw new Error('Missing inbox recipient.');
      const safeDetails = String(details || '').trim().slice(0, 2500);
      let reply = '';
      let usedAI = false;
      try {
        if (typeof window.nexusAIRequest !== 'function') throw new Error('Nexus AI is not available.');
        reply = await window.nexusAIRequest([
          {
            role: 'system',
            content: 'You are Nexus Store Support AI. Write a warm, practical support reply for a Nexus Store user. Use clear Markdown with a short heading, a brief acknowledgement, and 3–5 numbered steps where useful. Focus on safe, reversible workarounds the user can try now. Use only the report details provided; do not claim you inspected their device, account, app code, or internal systems, and do not claim the issue is fixed. Never ask for passwords, API keys, private keys, payment details, or other secrets. For security, privacy, phishing, or account-compromise concerns, tell the user not to share sensitive information, avoid interacting with the suspicious item, and contact the app publisher or Store admin; do not explain how to bypass security protections. If the submission is only a suggestion rather than a problem, thank them and explain that it was forwarded for review instead of inventing troubleshooting steps. End by saying they can reply with what happened after trying the steps. Keep it concise and specific.'
          },
          {
            role: 'user',
            content: `Submission source: ${sourceType === 'app-report' ? 'App bug report' : 'Support tab'}\nApp: ${appTitle || 'Nexus Store'}\nProblem category: ${reportType || 'General support'}\nUser description:\n${safeDetails}`
          }
        ], { temperature: 0.25, maxOutputTokens: 800, timeoutMs: 60000 });
        reply = String(reply || '').trim();
        if (!reply) throw new Error('Nexus AI returned an empty reply.');
        usedAI = true;
      } catch (aiError) {
        console.warn('Nexus AI support reply fallback:', aiError);
        const securityIssue = /security|privacy|phish|account|password|suspicious/i.test(reportType + ' ' + safeDetails);
        reply = securityIssue
          ? `## Your support request was received\n\nThanks for reporting this. Your report has been submitted for review.\n\n1. Do not enter passwords, payment details, API keys, or other private information into the app or message.\n2. Avoid opening suspicious links or interacting with the feature you reported.\n3. Close the affected app and use the Store's Support tab to contact the publisher or an administrator.\n4. Keep the report description available so you can share any new, non-sensitive details if asked.\n\nPersonalized AI guidance is temporarily unavailable, but these safe steps can help while the report is reviewed.`
          : `## Your support request was received\n\nThanks for letting us know. Your report has been submitted. Here are a few safe things to try while it is reviewed:\n\n1. Close the affected app or page, then reopen it.\n2. Refresh Nexus Store and check that your internet connection is stable.\n3. Try the same action once more and note the exact step where it stops working.\n4. Avoid clearing browser storage or app data unless you have confirmed your information is backed up.\n5. If the problem continues, share the new result through Support so the publisher or Store team has more detail.\n\nPersonalized AI guidance is temporarily unavailable, but your submission is still recorded.`;
      }
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'user_messages'), {
        recipientId,
        text: reply,
        timestamp: Date.now(),
        read: false,
        sender: 'Nexus AI Support',
        // Keep the current user's UID in senderId to satisfy the Store's existing message-write rules.
        // The inbox hides the reply action on self-addressed AI support messages.
        senderId: recipientId
      });
      return { usedAI };
    };

    window.openAppBugReport = (targetAppId) => {
      const app = window.apps.find(a => a.id === targetAppId);
      if (!app) return;
      if (!currentUser) {
        showModal('Sign In Required', 'Sign in before sending a bug report so the developer can follow up.');
        document.getElementById('auth-modal')?.classList.remove('hidden');
        document.getElementById('auth-modal')?.classList.add('flex');
        return;
      }
      const modalId = `bug-report-${Date.now()}`;
      document.body.insertAdjacentHTML('beforeend', `<div id="${modalId}" class="fixed inset-0 z-[220] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm px-4 py-6"><div class="w-full max-w-lg rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"><div class="flex items-center justify-between mb-4"><div><p class="text-[10px] uppercase tracking-widest font-black text-amber-400">Bug Report</p><h3 class="text-xl font-black text-white">${sanitizeHTML(app.title)}</h3></div><button data-click="closeModal" data-arg="${modalId}" class="text-slate-400 hover:text-white p-2"><i class="ph-bold ph-x text-xl"></i></button></div><form data-submit="submitAppBugReport" data-arg="${sanitizeHTML(app.id)}" data-modal-id="${modalId}" class="space-y-4"><div><label class="block text-xs font-bold text-slate-300 mb-1" for="bug-type-${modalId}">Problem type</label><select id="bug-type-${modalId}" name="reportType" required class="w-full rounded-xl border border-slate-700 bg-slate-950 text-white px-3 py-3 text-sm"><option value="Crash or won't open">Crash or won't open</option><option value="Feature broken">Feature broken</option><option value="Performance or lag">Performance or lag</option><option value="Incorrect content">Incorrect content</option><option value="Security concern">Security concern</option><option value="Other">Other</option></select></div><div><label class="block text-xs font-bold text-slate-300 mb-1" for="bug-description-${modalId}">What happened?</label><textarea id="bug-description-${modalId}" name="description" required minlength="10" maxlength="2500" rows="5" class="w-full rounded-xl border border-slate-700 bg-slate-950 text-white px-3 py-3 text-sm" placeholder="Tell the developer what you expected and what happened instead."></textarea></div><div class="flex justify-end gap-2"><button type="button" data-click="closeModal" data-arg="${modalId}" class="px-4 py-2 rounded-full text-sm font-bold text-slate-300 hover:bg-slate-800">Cancel</button><button type="submit" class="px-5 py-2 rounded-full bg-amber-400 text-slate-950 text-sm font-black">Send report</button></div></form><p class="text-[10px] text-slate-500 mt-4">Do not include passwords, private keys, or other sensitive information.</p></div></div>`);
    };

    window.submitAppBugReport = async (event, targetAppId) => {
      event.preventDefault();
      if (!currentUser || currentUserStatus !== 'active') { showModal('Account Required', 'An active signed-in account is required to submit a report.'); return; }
      if (!checkRateLimit('bugReport', 30000)) return;
      const form = event.target;
      const reportType = form.querySelector('[name="reportType"]')?.value || 'Other';
      const description = form.querySelector('[name="description"]')?.value?.trim() || '';
      const app = window.apps.find(a => a.id === targetAppId);
      if (!app || description.length < 10 || description.length > 2500) { showModal('Invalid Report', 'Describe the issue in at least 10 characters and no more than 2,500.'); return; }
      const submitButton = form.querySelector('button[type="submit"]');
      if (submitButton) { submitButton.disabled = true; submitButton.textContent = 'Sending…'; }
      try {
        const savedReport = await addDoc(collection(db, 'artifacts', appId, 'private', 'data', 'app_bug_reports'), {
          targetAppId: String(app.id), appTitle: app.title, developerUid: app.authorId || null,
          reportType, description, uid: currentUser.uid,
          author: currentUser.customDisplayName || currentUser.displayName || 'Nexus User',
          status: 'open', createdAt: Date.now()
        });
        const reportRecipientId = currentUser.uid;
        const modal = form.dataset.modalId;
        if (modal) document.getElementById(modal)?.remove();
        showToast('Bug Report Sent', 'Nexus AI is preparing troubleshooting steps for your inbox.', 'ph-check-circle', 'emerald');
        window.nexusSendSupportInboxReply({
          recipientId: reportRecipientId,
          sourceType: 'app-report',
          appTitle: app.title,
          reportType,
          details: description
        }).then((result) => {
          showToast(result.usedAI ? 'Nexus AI Reply' : 'Support Steps Ready', 'A helpful response has been sent to your inbox.', 'ph-envelope-simple', 'violet');
        }).catch((messageError) => {
          console.error('Could not deliver AI bug-report guidance:', messageError);
          showToast('Report Saved', 'Your report was sent, but the inbox reply could not be delivered. Please check your inbox later.', 'ph-info', 'amber');
        });
      } catch (err) {
        console.error('Bug report failed:', err);
        if (submitButton) { submitButton.disabled = false; submitButton.textContent = 'Send report'; }
        showModal('Could Not Send Report', 'Firestore denied the report write or the connection failed. Check rules for app_bug_reports.');
      }
    };

    window.openAppBugReports = async (targetAppId) => {
      const app = window.apps.find(a => a.id === targetAppId);
      if (!app || !currentUser || (app.authorId !== currentUser.uid && !window.isAuthorizedAdmin)) {
        showModal('Not Allowed', 'Only the app publisher or store admin can view these reports.'); return;
      }
      try {
        const snap = await getDocs(query(collection(db, 'artifacts', appId, 'private', 'data', 'app_bug_reports'), where('targetAppId', '==', String(targetAppId))));
        const reports = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 50);
        const modalId = `bug-reports-${Date.now()}`;
        const rows = reports.length ? reports.map(r => `<article class="rounded-xl border border-slate-700 bg-slate-950/70 p-4"><div class="flex items-start justify-between gap-3"><div><div class="font-black text-white">${sanitizeHTML(r.reportType || 'Other')}</div><div class="text-[10px] text-slate-500 mt-1">${sanitizeHTML(r.author || 'Nexus User')} · ${new Date(r.createdAt || Date.now()).toLocaleString()}</div></div><span class="text-[10px] uppercase font-black text-amber-300">${sanitizeHTML(r.status || 'open')}</span></div><p class="text-sm text-slate-300 mt-3 whitespace-pre-wrap break-words">${sanitizeHTML(r.description || '')}</p></article>`).join('') : '<p class="text-sm text-slate-400">No reports yet.</p>';
        document.body.insertAdjacentHTML('beforeend', `<div id="${modalId}" class="fixed inset-0 z-[220] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm px-4 py-6"><div class="w-full max-w-2xl max-h-[85vh] overflow-hidden rounded-3xl border border-slate-700 bg-slate-900 p-6 shadow-2xl flex flex-col"><div class="flex items-center justify-between mb-4"><div><p class="text-[10px] uppercase tracking-widest font-black text-amber-400">Developer Inbox</p><h3 class="text-xl font-black text-white">Bug reports · ${sanitizeHTML(app.title)}</h3></div><button data-click="closeModal" data-arg="${modalId}" class="text-slate-400 hover:text-white p-2"><i class="ph-bold ph-x text-xl"></i></button></div><div class="overflow-y-auto space-y-3 custom-scrollbar">${rows}</div></div></div>`);
      } catch (err) {
        console.error('Bug report query failed:', err);
        showModal('Could Not Load Reports', 'Check your Firestore read rules for app_bug_reports.');
      }
    };
