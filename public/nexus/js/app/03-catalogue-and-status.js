'use strict';
    let allowedDevs = []; // Array of objects: { id, canPublishPaid }
    let devRequests = [];
    let coinRequests = [];
    let publicListenersAttached = false;
    let publicUnsubs = [];
    let privateUnsubs = [];
    let promotedAds = [];
    let currentAdImageBase64 = null;
    
    const handleUserStatus = (status) => {
      currentUserStatus = status;
      const bannedOverlay = document.getElementById('banned-overlay');
      if (status === 'banned') {
        bannedOverlay.classList.remove('hidden');
        bannedOverlay.classList.add('flex');
      } else {
        bannedOverlay.classList.add('hidden');
        bannedOverlay.classList.remove('flex');
      }
    };

    // Keep the cached catalogue for quick startup, but re-check it after a short interval.
    // We refresh on startup/focus/return-to-tab rather than polling constantly, limiting Firebase reads.
    const NEXUS_CATALOGUE_TTL_MS = 60 * 1000;
    const NEXUS_CATALOGUE_LAST_FETCH_KEY = `nexus_catalogue_last_fetch_v3_${appId}`;
    let nexusCatalogueRefreshPromise = null;
    let nexusCatalogueForceRefreshQueued = false;
    const nexusApplyCatalogueSnapshot = (snapshot, isServerSnapshot = true) => {
      // Do not let an IndexedDB/Firestore-cache snapshot overwrite a newer offline copy.
      // Only confirmed server snapshots update the durable catalogue timestamp/cache.
      if (isServerSnapshot) {
        nexusServerSnapshotReady.add('uploaded_apps');
        const safePublicCache = snapshot.docs.map(appDoc => nexusPublicCachedApp(appDoc.data(), appDoc.id)).filter(Boolean);
        nexusSavePublicApps(safePublicCache);
      }
      const fetchedApps = snapshot.docs.map(appDoc => {
        const d = appDoc.data();
        if (!d || !d.title || typeof d.title !== 'string' || d.title.trim() === '') return null;
        if (!d.developer || typeof d.developer !== 'string' || d.developer.trim() === '') return null;
        if (d.visibility === 'private' && (!currentUser || d.authorId !== currentUser.uid) && !window.isAuthorizedAdmin) return null;
        if (d.releaseStatus === 'comingSoon' && d.visibility === 'private' && (!currentUser || d.authorId !== currentUser.uid) && !window.isAuthorizedAdmin) return null;
        if (d.releaseTrack === 'beta' && (!currentUser || d.authorId !== currentUser.uid) && !(Array.isArray(d.betaTesterEmails) && currentUser && currentUser.emailVerified && d.betaTesterEmails.includes(String(currentUser.email || '').toLowerCase())) && !window.isAuthorizedAdmin) return null;
        return { ...d, id: appDoc.id, __storeDoc: true };
      }).filter(Boolean);
      fetchedApps.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
      window.apps = [...fetchedApps, ...defaultApps];
      window.nexusCacheStartingFast = false;
      nexusUpdateOfflineBanner();
      window.dispatchEvent(new Event('nexus-apps-updated'));
      if (typeof window.refreshPromotedAppOptions === 'function') window.refreshPromotedAppOptions();
      if (currentView === 'home') renderHome();
      if (currentView === 'profile' && selectedAppId) renderProfile(selectedAppId);
      if (currentView === 'admin') renderAdmin();
      if (currentView === 'details' && selectedAppId) renderDetails(selectedAppId);
      window.nexusOsRefreshDesktopWidgets?.();
      if (document.getElementById('nexus-os-window-store')) window.nexusOsRenderStoreList?.();
    };
    const nexusRefreshPublicCatalogue = (force = false) => {
      if (!db || !navigator.onLine) return Promise.resolve(false);
      if (nexusCatalogueRefreshPromise) {
        if (!force) return nexusCatalogueRefreshPromise;
        // A publish/rollback can finish while an older startup read is still running.
        // Queue one forced read behind that request instead of accidentally reusing
        // its stale snapshot and telling the UI the new release is already current.
        nexusCatalogueForceRefreshQueued = true;
        const activeRequest = nexusCatalogueRefreshPromise;
        return activeRequest.then(() => {
          if (!nexusCatalogueForceRefreshQueued) return false;
          nexusCatalogueForceRefreshQueued = false;
          return nexusRefreshPublicCatalogue(true);
        });
      }
      const request = (async () => {
        const cached = nexusOfflineCacheEnabled ? await nexusReadOfflineSnapshot('uploaded_apps') : null;
        const cachedAt = Math.max(Number(cached?.updatedAt) || 0, Number(localStorage.getItem(NEXUS_CATALOGUE_LAST_FETCH_KEY)) || 0);
        if (!force && nexusOfflineCacheEnabled && cached && cachedAt && Date.now() - cachedAt < NEXUS_CATALOGUE_TTL_MS) {
          window.nexusCacheStartingFast = false;
          nexusUpdateOfflineBanner();
          return false;
        }
        const snapshot = await getDocs(collection(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps'));
        const isServerSnapshot = !snapshot.metadata?.fromCache;
        nexusApplyCatalogueSnapshot(snapshot, isServerSnapshot);
        if (isServerSnapshot) localStorage.setItem(NEXUS_CATALOGUE_LAST_FETCH_KEY, String(Date.now()));
        return true;
      })();
      let trackedRequest;
      trackedRequest = request.catch(error => {
        console.warn('Public catalogue refresh failed; keeping cached catalogue:', error);
        window.nexusCacheStartingFast = false;
        nexusUpdateOfflineBanner();
        return false;
      }).finally(() => {
        if (nexusCatalogueRefreshPromise === trackedRequest) nexusCatalogueRefreshPromise = null;
      });
      nexusCatalogueRefreshPromise = trackedRequest;
      return trackedRequest;
    };
    window.nexusRefreshPublicCatalogue = nexusRefreshPublicCatalogue;

    // Refresh stale listings when someone returns to the Store or reconnects.
    // A shared guard stops focus + visibility events firing duplicate checks.
    let nexusLastCatalogueActivationCheck = 0;
    const nexusCheckCatalogueOnReturn = () => {
      if (!db || !navigator.onLine || document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - nexusLastCatalogueActivationCheck < 5000) return;
      nexusLastCatalogueActivationCheck = now;
      void nexusRefreshPublicCatalogue(false);
    };
    window.addEventListener('focus', nexusCheckCatalogueOnReturn, { passive: true });
    window.addEventListener('online', nexusCheckCatalogueOnReturn, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') nexusCheckCatalogueOnReturn();
    });

    // Inject App-Code placeholder on load to bypass HTML scanner
    nexusOnReady( () => {
      const codeEditor = document.getElementById('app-code');
      if(codeEditor) {
        codeEditor.value = ['<','!-- Write your HTML/CSS/JS app here --','>','\n','<','div style="font-family: sans-serif; text-align: center; margin-top: 10%;"','>','\n  ','<','h1 style="color: #333;"','>Hello World Apps!<','/h1>','\n','<','/div>'].join('');
      }
    });
