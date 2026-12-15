'use strict';
    window.renderBetaTesterHub = async () => {
      const list = document.getElementById('nexus-beta-hub-list');
      if (!list) return;
      if (!currentUser || !db) { list.innerHTML = '<p class="text-sm text-slate-500">Sign in to access the Beta Tester Hub.</p>'; return; }
      const email = String(currentUser.email || '').trim().toLowerCase();
      list.innerHTML = '<p class="text-sm text-slate-500">Checking your beta invitations…</p>';
      if (!email || !currentUser.emailVerified) {
        list.innerHTML = '<div class="rounded-2xl border border-amber-500/25 bg-amber-500/5 p-5"><h3 class="font-black text-amber-200">Verify your account email</h3><p class="text-sm text-slate-400 mt-1">Private beta access requires a verified email address matching the developer invitation.</p></div>';
        return;
      }
      try {
        const [inviteSnap, ownerSnap] = await Promise.all([
          getDocs(query(betaInviteCollection(), where('email', '==', email), where('status', '==', 'active'))),
          getDocs(query(betaReleaseCollection(), where('authorId', '==', currentUser.uid)))
        ]);
        const invitedIds = [...new Set(inviteSnap.docs.map(d => String(d.data().releaseId || '')).filter(Boolean))];
        const invitedBuilds = (await Promise.all(invitedIds.map(async id => {
          try { const snap = await getDoc(doc(betaReleaseCollection(), id)); return snap.exists() ? { id: snap.id, ...snap.data(), invited: true } : null; } catch (_) { return null; }
        }))).filter(Boolean).filter(b => b.status !== 'revoked');
        const ownerBuilds = ownerSnap.docs.map(d => ({ id: d.id, ...d.data(), invited: false })).filter(b => b.status !== 'revoked');
        const builds = [...new Map([...invitedBuilds, ...ownerBuilds].map(b => [b.id,b])).values()].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
        if (!builds.length) {
          list.innerHTML = '<div class="rounded-2xl border border-dashed border-slate-700 p-8 text-center"><i class="ph-fill ph-flask text-4xl text-violet-300"></i><h3 class="font-black text-lg mt-2">No active beta builds found</h3><p class="text-sm text-slate-500 mt-1">When a developer invites your verified email to a private beta, it will appear here.</p><button data-click="navigate" data-arg="home" class="mt-4 rounded-full bg-cyan-300 px-4 py-2 text-sm font-black text-slate-950">Browse Store</button></div>';
          return;
        }
        list.innerHTML = builds.map(b => {
          const app = (window.apps || []).find(a => String(a.id) === String(b.targetAppId));
          const title = b.targetAppTitle || app?.title || 'Private Beta App';
          const isOwner = b.authorId === currentUser.uid;
          return `<article class="rounded-2xl border border-violet-500/20 bg-slate-900/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><h3 class="font-black text-white">${sanitizeHTML(title)}</h3><span class="rounded-full px-2 py-0.5 bg-violet-500/10 text-violet-200 border border-violet-500/20 text-[10px] font-black">${isOwner ? 'YOUR RELEASE' : 'INVITED TESTER'}</span></div><p class="text-sm text-slate-400 mt-1">Version ${sanitizeHTML(b.version || 'Beta')} · ${sanitizeHTML(b.changelog || 'Private beta build')}</p><p class="text-[10px] text-slate-500 mt-1">${b.createdAt ? `Created ${new Date(b.createdAt).toLocaleString()}` : 'Release date not recorded'}</p></div><div class="flex gap-2 shrink-0">${isOwner ? `<button data-click="openBetaTesterManager" class="rounded-xl border border-violet-500/30 px-3 py-2 text-xs font-bold text-violet-200">Manage testers</button>` : `<button data-click="launchPrivateBeta" data-arg="${sanitizeHTML(b.id)}" data-arg2="${sanitizeHTML(String(b.targetAppId || ''))}" class="rounded-xl bg-violet-400 px-4 py-2.5 text-xs font-black text-slate-950"><i class="ph-fill ph-play mr-1"></i> Launch beta</button>`}</div></article>`;
        }).join('');
      } catch (err) {
        console.error('Beta Tester Hub failed:', err);
        list.innerHTML = '<div class="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 text-sm text-rose-200">Could not load beta builds. Confirm the private_beta_invites rules allow a user to read only their own verified email invitation and private_beta_releases rules allow the owner or invited tester.</div>';
      }
    };

    window.saveAppDataBackup = async (e) => {
      e.preventDefault();
      if (!currentUser || !db) { showModal('Sign In Required', 'Sign in to save private backups.'); return; }
      const name = String(document.getElementById('nexus-backup-name')?.value || '').trim().slice(0,80);
      const payloadRaw = String(document.getElementById('nexus-backup-json')?.value || '').trim();
      const appSelect = document.getElementById('nexus-backup-app');
      const targetAppId = String(appSelect?.value || '');
      const app = (window.apps || []).find(a => String(a.id) === targetAppId);
      if (!name || !payloadRaw) { showModal('Backup Missing Data', 'Add a name and JSON save data first.'); return; }
      if (new TextEncoder().encode(payloadRaw).length > 500000) { showModal('Backup Too Large', 'Keep JSON backups at or below 500 KB.'); return; }
      let parsed;
      try { parsed = JSON.parse(payloadRaw); } catch (_) { showModal('Invalid JSON', 'The backup must be valid JSON. Upload or paste an app-exported JSON file.'); return; }
      const normalized = JSON.stringify(parsed);
      const btn = e.submitter || e.target.querySelector('button[type="submit"]');
      if (btn) { btn.disabled = true; btn.textContent = 'Saving backup…'; }
      try {
        await addDoc(nexusAppBackupsCollection(), { uid: currentUser.uid, name, targetAppId: app ? String(app.id) : '', targetAppTitle: app?.title || 'General backup', payloadJson: normalized, byteLength: new TextEncoder().encode(normalized).length, createdAt: Date.now(), format: 'json', schemaVersion: 1 });
        document.getElementById('nexus-backup-name').value = '';
        document.getElementById('nexus-backup-json').value = '';
        const file = document.getElementById('nexus-app-backup-file'); if (file) file.value = '';
        showToast('Backup saved', 'Your private JSON backup is stored in your account.', 'ph-cloud-check', 'emerald');
        await window.renderAppBackups();
      } catch (err) {
        console.error('App backup save failed:', err);
        showModal('Could Not Save Backup', 'Firestore denied this private backup. Allow users to read/write only their own artifacts/{appId}/users/{uid}/app_backups documents.');
      } finally { if (btn) { btn.disabled = false; btn.textContent = 'Save backup'; } }
    };

    window.renderAppBackups = async () => {
      const list = document.getElementById('nexus-app-backup-list');
      if (!list) return;
      if (!currentUser || !db) { list.innerHTML = '<p class="text-sm text-slate-500">Sign in to manage your backups.</p>'; return; }
      list.innerHTML = '<p class="text-sm text-slate-500">Loading backups…</p>';
      try {
        const snap = await getDocs(nexusAppBackupsCollection());
        const records = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
        list.innerHTML = records.length ? records.map(b => `<article class="rounded-xl border border-slate-700 bg-slate-950/60 p-3"><div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3"><div class="min-w-0"><h4 class="font-bold text-sm text-white break-words">${sanitizeHTML(b.name || 'Backup')}</h4><p class="text-[10px] text-slate-500 mt-1">${sanitizeHTML(b.targetAppTitle || 'General backup')} · ${new Date(b.createdAt || Date.now()).toLocaleString()} · ${Math.ceil(Number(b.byteLength||0)/1024)} KB</p></div><div class="flex flex-wrap gap-1.5 shrink-0"><button data-click="loadAppBackup" data-arg="${sanitizeHTML(b.id)}" class="rounded-lg border border-cyan-500/30 px-2.5 py-1.5 text-[10px] font-bold text-cyan-200">Load</button><button data-click="downloadAppBackup" data-arg="${sanitizeHTML(b.id)}" class="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[10px] font-bold">Download</button><button data-click="deleteAppBackup" data-arg="${sanitizeHTML(b.id)}" class="rounded-lg border border-rose-500/20 px-2.5 py-1.5 text-[10px] font-bold text-rose-300">Delete</button></div></div></article>`).join('') : '<p class="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-500">No backups saved yet.</p>';
      } catch (err) {
        console.error('Listing app backups failed:', err);
        list.innerHTML = '<p class="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-200">Could not read backups. Check your personal app_backups Firestore rules.</p>';
      }
    };

    window.loadAppBackup = async (backupId) => {
      try {
        const snap = await getDoc(nexusAppBackupRef(backupId));
        if (!snap.exists()) throw new Error('That backup no longer exists.');
        const b = snap.data();
        document.getElementById('nexus-backup-name').value = `${String(b.name || 'Backup').slice(0,65)} (restore copy)`;
        document.getElementById('nexus-backup-json').value = String(b.payloadJson || '');
        const select = document.getElementById('nexus-backup-app');
        if (select && [...select.options].some(o => o.value === String(b.targetAppId || ''))) select.value = String(b.targetAppId || '');
        showToast('Backup loaded', 'Its JSON is in the editor. Save a new copy or download it for the app’s own restore/import screen.', 'ph-arrow-counter-clockwise', 'cyan');
        document.getElementById('nexus-backup-json')?.focus();
      } catch (err) { console.error(err); showModal('Could Not Load Backup', err.message || 'Check private backup read permissions.'); }
    };
    window.downloadAppBackup = async (backupId) => {
      try {
        const snap = await getDoc(nexusAppBackupRef(backupId));
        if (!snap.exists()) throw new Error('That backup no longer exists.');
        const b = snap.data();
        const payload = { type: 'nexus-app-data-backup', version: 1, name: b.name || 'Backup', appId: b.targetAppId || '', appTitle: b.targetAppTitle || '', createdAt: b.createdAt || Date.now(), data: JSON.parse(b.payloadJson || 'null') };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = `${String(b.name || 'nexus-backup').replace(/[^A-Za-z0-9_-]+/g,'-').slice(0,60) || 'nexus-backup'}.json`; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      } catch (err) { console.error(err); showModal('Could Not Download Backup', 'The saved JSON is invalid or no longer available.'); }
    };
    window.deleteAppBackup = async (backupId) => {
      if (!confirm('Delete this backup permanently?')) return;
      try { await deleteDoc(nexusAppBackupRef(backupId)); await window.renderAppBackups(); showToast('Backup deleted', 'The selected backup was removed.', 'ph-trash', 'slate'); }
      catch (err) { console.error(err); showModal('Could Not Delete Backup', 'Check your personal app_backups write rules.'); }
    };
    window.openBackupForApp = (targetAppId) => {
      window.navigate('hub'); window.switchNexusHubTab('backups');
      const select = document.getElementById('nexus-backup-app');
      if (select && [...select.options].some(o => o.value === String(targetAppId))) select.value = String(targetAppId);
      const app = (window.apps || []).find(a => String(a.id) === String(targetAppId));
      if (app) document.getElementById('nexus-backup-name').value = `${app.title} save backup`;
      document.getElementById('nexus-backup-json')?.focus();
    };

    window.exportStoreLibraryBackup = () => {
      if (!currentUser) { showModal('Sign In Required', 'Sign in to export your Store library.'); return; }
      const me = systemUsers.find(u => u.uid === currentUser.uid) || {};
      const data = { type: 'nexus-store-library-backup', schemaVersion: 1, createdAt: new Date().toISOString(), username: currentUser.customDisplayName || me.username || me.displayName || '', favoriteAppIds: [...(myFavorites || [])], installedAppIds: [...(installedApps || [])], recentAppIds: Array.isArray(me.recentApps) ? me.recentApps : [] };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = 'nexus-store-library-backup.json'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      showToast('Library exported', 'Your portable library metadata was downloaded. Purchases and coins are intentionally excluded.', 'ph-download-simple', 'cyan');
    };
    window.restoreStoreLibraryBackup = async (file) => {
      if (!currentUser || !db || !file) return;
      try {
        if (file.size > 1000000) throw new Error('The library backup is too large.');
        const data = JSON.parse(await file.text());
        if (data.type !== 'nexus-store-library-backup' || data.schemaVersion !== 1) throw new Error('This is not a supported Nexus Store library backup.');
        const validIds = new Set((window.apps || []).map(a => String(a.id)));
        const favorites = Array.isArray(data.favoriteAppIds) ? data.favoriteAppIds.map(String).filter(id => validIds.has(id)).slice(0,500) : [];
        const installed = Array.isArray(data.installedAppIds) ? data.installedAppIds.map(String).filter(id => validIds.has(id)).slice(0,500) : [];
        const recent = Array.isArray(data.recentAppIds) ? data.recentAppIds.map(String).filter(id => validIds.has(id)).slice(0,50) : [];
        for (const id of favorites) await setDoc(doc(db, 'artifacts', appId, 'users', currentUser.uid, 'favorites', id), { createdAt: Date.now(), restoredAt: Date.now() }, { merge: true });
        installedApps = new Set([...installedApps, ...installed]);
        localStorage.setItem('nexus_installed', JSON.stringify([...installedApps]));
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid), { recentApps: recent });
        showToast('Library restored', `Restored ${favorites.length} favorites and ${installed.length} installed-app references. Purchases and coin balances were not changed.`, 'ph-check-circle', 'emerald');
        await window.renderHubLibrary();
      } catch (err) {
        console.error('Library restore failed:', err);
        showModal('Could Not Restore Library', err.message || 'Check favorites and user profile Firestore write permissions.');
      }
    };
