'use strict';
    // Low-traffic offline cache: public Store data lives in IndexedDB; a small
    // metadata-only localStorage snapshot gives the home screen an immediate first paint.
    // Private docs, balances, messages, auth tokens, and purchase authority are never copied here.
    const NEXUS_OFFLINE_PREF_KEY = 'nexus_offline_catalog_enabled_v2';
    const NEXUS_FAST_CATALOG_KEY = `nexus_fast_catalog_v2_${appId}`;
    const NEXUS_CACHE_META_KEY = `nexus_public_cache_meta_v2_${appId}`;
    const NEXUS_OFFLINE_DB_NAME = `nexus_public_cache_v2_${String(appId).replace(/[^a-zA-Z0-9_-]/g, '_')}`;
    const NEXUS_SW_CACHE_NAME = 'nexus-store-v2';
    let nexusOfflineCacheEnabled = localStorage.getItem(NEXUS_OFFLINE_PREF_KEY) !== 'false';
    let nexusOfflineDbPromise = null;
    const nexusServerSnapshotReady = new Set();

    const nexusFormatBytes = (n) => {
      const value = Math.max(0, Number(n) || 0);
      if (value < 1024) return `${Math.round(value)} B`;
      if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
      if (value < 1024 * 1024 * 1024) return `${(value / (1024 * 1024)).toFixed(2)} MB`;
      return `${(value / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    };
    const nexusOpenOfflineDb = () => {
      if (!('indexedDB' in window)) return Promise.resolve(null);
      if (nexusOfflineDbPromise) return nexusOfflineDbPromise;
      nexusOfflineDbPromise = new Promise((resolve) => {
        try {
          const request = indexedDB.open(NEXUS_OFFLINE_DB_NAME, 1);
          request.onupgradeneeded = () => {
            const database = request.result;
            if (!database.objectStoreNames.contains('snapshots')) database.createObjectStore('snapshots', { keyPath: 'key' });
          };
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => { console.warn('Nexus local cache could not open:', request.error); resolve(null); };
          request.onblocked = () => resolve(null);
        } catch (error) { console.warn('Nexus local cache unavailable:', error); resolve(null); }
      });
      return nexusOfflineDbPromise;
    };
    const nexusReadOfflineSnapshot = async (key) => {
      const database = await nexusOpenOfflineDb();
      if (!database) return null;
      return new Promise(resolve => {
        try {
          const request = database.transaction('snapshots', 'readonly').objectStore('snapshots').get(key);
          request.onsuccess = () => resolve(request.result && Array.isArray(request.result.data) ? request.result : null);
          request.onerror = () => resolve(null);
        } catch (_) { resolve(null); }
      });
    };
    const nexusWriteOfflineSnapshot = async (key, data, force = false) => {
      if ((!nexusOfflineCacheEnabled && !force) || !Array.isArray(data)) return false;
      const database = await nexusOpenOfflineDb();
      if (!database) return false;
      try {
        const request = database.transaction('snapshots', 'readwrite').objectStore('snapshots').put({ key, data, updatedAt: Date.now() });
        await new Promise((resolve, reject) => { request.onsuccess = resolve; request.onerror = () => reject(request.error); });
        if (nexusOfflineCacheEnabled) localStorage.setItem(NEXUS_CACHE_META_KEY, JSON.stringify({ updatedAt: Date.now(), enabled: true }));
        return true;
      } catch (error) { console.warn('Could not save Nexus offline cache:', error); return false; }
    };
    // Accept valid image data URLs saved by the publisher, including older PNG/WebP records.
    // Keep a generous bound while staying comfortably below Firestore's document-size ceiling.
    const nexusSafeAppPageBackground = (value) =>
      typeof value === 'string' && value.length <= 350000 &&
      /^data:image\/(?:jpe?g|png|webp|avif);base64,[A-Za-z0-9+/=]+$/i.test(value)
        ? value : '';
    const nexusPublicCachedApp = (d, id) => {
      if (!d || d.visibility === 'private' || d.releaseTrack === 'beta' || d.releaseStatus === 'betaOnly') return null;
      if (!d.title || typeof d.title !== 'string' || !d.developer || typeof d.developer !== 'string') return null;
      const copy = { ...d, id, __storeDoc: true };
      // Tester addresses and internal review notes never belong in the public offline cache.
      delete copy.betaTesterEmails; delete copy.authorEmail; delete copy.developerEmail;
      delete copy.adminNotes; delete copy.moderationNotes; delete copy.internalNotes;
      return copy;
    };
    const nexusFastCatalogRecord = (app) => {
      const safeIcon = typeof app.icon === 'string' && (app.icon.startsWith('https://') || app.icon.startsWith('http://') || (app.icon.startsWith('data:image/') && app.icon.length < 12000)) ? app.icon : '';
      let createdAt = app.createdAt;
      if (createdAt && typeof createdAt.toMillis === 'function') createdAt = createdAt.toMillis();
      else if (createdAt && typeof createdAt.seconds === 'number') createdAt = createdAt.seconds * 1000;
      else createdAt = Number(createdAt) || 0;
      // This quick-start copy deliberately omits code and large screenshots; IndexedDB contains the full public app record.
      return { id: String(app.id || ''), title: String(app.title || '').slice(0, 160), developer: String(app.developer || '').slice(0, 120), category: String(app.category || 'Other').slice(0, 80), description: String(app.description || '').slice(0, 650), price: Number(app.price) || 0, version: String(app.version || '1.0.0'), icon: safeIcon, iconClass: String(app.iconClass || 'ph-app-window'), createdAt, rating: Number(app.rating) || 0, downloads: Number(app.downloads) || 0, payloadType: app.payloadType === 'url' ? 'url' : 'code', appUrl: typeof app.appUrl === 'string' ? app.appUrl.slice(0, 1500) : '', statusPageState: String(app.statusPageState || 'operational'), releaseStatus: String(app.releaseStatus || 'public'), visibility: 'public', __storeDoc: true, __cachedMetadataOnly: true };
    };
    const nexusWriteFastCatalog = (apps) => {
      if (!nexusOfflineCacheEnabled) return;
      try {
        const safe = (apps || []).slice(0, 600).map(nexusFastCatalogRecord);
        let payload = JSON.stringify(safe);
        // Stay well below common localStorage quotas; the full catalogue is in IndexedDB.
        while (payload.length > 380000 && safe.length > 40) { safe.pop(); payload = JSON.stringify(safe); }
        localStorage.setItem(NEXUS_FAST_CATALOG_KEY, payload);
      } catch (error) { console.warn('Fast catalogue snapshot could not be saved:', error); }
    };
    const nexusReadFastCatalog = () => {
      if (!nexusOfflineCacheEnabled) return [];
      try { const value = JSON.parse(localStorage.getItem(NEXUS_FAST_CATALOG_KEY) || '[]'); return Array.isArray(value) ? value.filter(a => a && a.id && a.visibility !== 'private' && a.releaseTrack !== 'beta') : []; }
      catch (_) { return []; }
    };
    const nexusSavePublicApps = (apps) => {
      const safe = (apps || []).map(a => nexusPublicCachedApp(a, a.id)).filter(Boolean);
      nexusWriteFastCatalog(safe.slice().sort((a,b) => (Number(b.createdAt)||0) - (Number(a.createdAt)||0)));
      void nexusWriteOfflineSnapshot('uploaded_apps', safe);
    };
    const nexusSetOfflineCacheEnabled = async (enabled) => {
      nexusOfflineCacheEnabled = !!enabled;
      localStorage.setItem(NEXUS_OFFLINE_PREF_KEY, nexusOfflineCacheEnabled ? 'true' : 'false');
      if (!nexusOfflineCacheEnabled) {
        window.nexusCacheStartingFast = false;
        nexusUpdateOfflineBanner();
        localStorage.removeItem(NEXUS_FAST_CATALOG_KEY);
        const database = await nexusOpenOfflineDb();
        if (database) await new Promise(resolve => { try { const request = database.transaction('snapshots', 'readwrite').objectStore('snapshots').clear(); request.onsuccess = resolve; request.onerror = resolve; } catch (_) { resolve(); } });
        localStorage.removeItem(NEXUS_CACHE_META_KEY);
      }
      window.showToast?.(nexusOfflineCacheEnabled ? 'Offline catalogue enabled' : 'Offline catalogue disabled', nexusOfflineCacheEnabled ? 'Public Store data will be cached locally after it loads.' : 'Saved catalogue snapshots were cleared. Your account, settings and purchases were not touched.', 'ph-hard-drives', nexusOfflineCacheEnabled ? 'cyan' : 'amber');
      if (document.getElementById('nexus-storage-modal')?.classList.contains('flex')) window.refreshNexusStorageStats();
    };
    const nexusUpdateOfflineBanner = () => {
      const banner = document.getElementById('nexus-offline-status-banner');
      if (!banner) return;
      if (!navigator.onLine) {
        const count = Array.isArray(window.apps) ? window.apps.filter(a => a && a.__storeDoc).length : 0;
        banner.classList.remove('hidden');
        banner.innerHTML = `<div class="flex items-start gap-2"><i class="ph-fill ph-wifi-slash text-lg mt-0.5"></i><div><strong>You're offline.</strong> Showing ${count || 'saved'} cached public app listings where available. Login, purchases, publishing and external apps may need a connection.</div></div>`;
      } else if (window.nexusCacheStartingFast && !nexusServerSnapshotReady.has('uploaded_apps')) {
        banner.classList.remove('hidden');
        banner.innerHTML = '<div class="flex items-start gap-2"><i class="ph-fill ph-lightning text-lg mt-0.5"></i><div><strong>Quick start.</strong> Showing your saved catalogue while the latest listings load.</div></div>';
      } else banner.classList.add('hidden');
    };
    window.addEventListener('online', nexusUpdateOfflineBanner);
    window.addEventListener('offline', nexusUpdateOfflineBanner);
