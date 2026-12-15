'use strict';
    // --- LOCAL-FIRST STORAGE MANAGER ---
    window.openStorageManager = () => {
      const modal = document.getElementById('nexus-storage-modal');
      if (!modal) return;
      modal.classList.remove('hidden'); modal.classList.add('flex');
      const toggle = document.getElementById('nexus-offline-enabled');
      if (toggle) toggle.checked = nexusOfflineCacheEnabled;
      window.refreshNexusStorageStats();
    };
    window.refreshNexusStorageStats = async () => {
      const put = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = value; };
      const state = document.getElementById('nexus-storage-cache-state');
      if (state) state.textContent = `${nexusOfflineCacheEnabled ? 'Enabled' : 'Disabled'} · ${navigator.onLine ? 'Internet connected' : 'Offline'} · local cache only; no extra database polling`;
      const database = await nexusOpenOfflineDb();
      let records = [];
      if (database) records = await new Promise(resolve => { try { const req = database.transaction('snapshots', 'readonly').objectStore('snapshots').getAll(); req.onsuccess = () => resolve(req.result || []); req.onerror = () => resolve([]); } catch (_) { resolve([]); } });
      let publicBytes = 0;
      for (const row of records) { try { publicBytes += JSON.stringify(row.data || []).length * 2; } catch (_) {} }
      const appRow = records.find(row => row.key === 'uploaded_apps');
      const appCount = appRow && Array.isArray(appRow.data) ? appRow.data.length : nexusReadFastCatalog().length;
      put('nexus-storage-app-count', `${appCount.toLocaleString()} apps`);
      put('nexus-storage-data-bytes', nexusFormatBytes(publicBytes));
      put('nexus-storage-data-count', `${records.length} cached groups: ${records.map(row => row.key).join(', ') || 'none yet'}`);
      let localBytes = 0;
      try { for (let i=0; i<localStorage.length; i++) { const key=localStorage.key(i); if (key && (key.startsWith('nexus_') || key.startsWith('nexus-'))) localBytes += 2 * (key.length + String(localStorage.getItem(key) || '').length); } } catch (_) {}
      put('nexus-storage-local-bytes', nexusFormatBytes(localBytes));
      let last = 'Last updated: not cached yet';
      try { const meta = JSON.parse(localStorage.getItem(NEXUS_CACHE_META_KEY) || 'null'); if (meta?.updatedAt) last = `Last updated: ${new Date(meta.updatedAt).toLocaleString()}`; } catch (_) {}
      put('nexus-storage-last-updated', last);
      try {
        if (navigator.storage?.estimate) {
          const estimate = await navigator.storage.estimate();
          put('nexus-storage-origin-usage', nexusFormatBytes(estimate.usage || 0));
          put('nexus-storage-origin-quota', `Estimated quota: ${nexusFormatBytes(estimate.quota || 0)}`);
        } else { put('nexus-storage-origin-usage', 'Unavailable'); put('nexus-storage-origin-quota', 'This browser does not expose storage estimates'); }
      } catch (_) { put('nexus-storage-origin-usage', 'Unavailable'); put('nexus-storage-origin-quota', 'Storage estimate could not be read'); }
      try {
        const regs = 'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistrations() : [];
        const controlled = !!navigator.serviceWorker?.controller;
        let count = 0;
        if ('caches' in window) { const cache = await caches.open(NEXUS_SW_CACHE_NAME); count = (await cache.keys()).length; }
        put('nexus-storage-assets', `${controlled ? 'Active on this page' : (regs.length ? 'Registered; may control after reload' : 'Not installed')} · ${count} cached shell/static assets`);
      } catch (_) { put('nexus-storage-assets', 'Service worker/cache status unavailable in this browser context'); }
    };
    window.requestNexusPersistentStorage = async () => {
      try {
        if (!navigator.storage?.persist) { window.showToast('Not supported', 'This browser cannot request persistent storage.', 'ph-warning-circle', 'amber'); return; }
        const granted = await navigator.storage.persist();
        window.showToast(granted ? 'Storage protected' : 'Request not granted', granted ? 'The browser agreed to keep this origin’s data until you clear it.' : 'The browser may still evict cached data when storage is low.', granted ? 'ph-shield-check' : 'ph-info', granted ? 'emerald' : 'amber');
        window.refreshNexusStorageStats();
      } catch (_) { window.showToast('Storage request failed', 'The browser did not allow a persistence request.', 'ph-warning-circle', 'amber'); }
    };
    window.clearNexusOfflineCache = async () => {
      if (!window.confirm('Clear cached public app listings and static site assets? This will not remove your account, purchases, balance, settings, backups, or local version history. You may need internet for the next full load.')) return;
      try {
        const database = await nexusOpenOfflineDb();
        if (database) await new Promise(resolve => { try { const req = database.transaction('snapshots', 'readwrite').objectStore('snapshots').clear(); req.onsuccess = resolve; req.onerror = resolve; } catch (_) { resolve(); } });
        localStorage.removeItem(NEXUS_FAST_CATALOG_KEY);
        localStorage.removeItem(NEXUS_CACHE_META_KEY);
        if ('caches' in window) await caches.delete(NEXUS_SW_CACHE_NAME);
        window.nexusCacheStartingFast = false;
        window.showToast('Offline cache cleared', 'Only cached catalogue snapshots and static assets were removed.', 'ph-trash', 'cyan');
        window.refreshNexusStorageStats();
      } catch (error) { console.error('Clear offline cache failed:', error); window.showToast('Could not clear cache', 'Try using your browser settings to clear site cache.', 'ph-warning-circle', 'amber'); }
    };

    // --- PWA INSTALLATION LOGIC ---
    let deferredPrompt = null;
    const pwaInstallButton = () => document.getElementById('pwa-install-btn');
    const isNexusInstalled = () => Boolean(
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.matchMedia?.('(display-mode: fullscreen)').matches ||
      navigator.standalone === true
    );
    const syncPwaInstallButton = () => {
      const btn = pwaInstallButton();
      if (!btn) return;
      const installed = isNexusInstalled();
      btn.style.display = installed ? 'none' : 'flex';
      btn.setAttribute('aria-hidden', installed ? 'true' : 'false');
      btn.title = installed ? 'Nexus Store is installed' : 'Install Nexus Store';
      btn.setAttribute('aria-label', btn.title);
    };

    syncPwaInstallButton();
    window.addEventListener('beforeinstallprompt', (e) => {
      // Store the browser's install prompt for the user-initiated button click.
      e.preventDefault();
      deferredPrompt = e;
      syncPwaInstallButton();
    });

    window.installPwa = async () => {
      if (isNexusInstalled()) {
        window.showToast('Already installed', 'Nexus Store is already running as an installed app.', 'ph-check-circle', 'cyan');
        syncPwaInstallButton();
        return;
      }

      if (!deferredPrompt) {
        const ua = navigator.userAgent || '';
        const isIOS = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
        const isMacSafari = /macintosh/i.test(ua) && /safari/i.test(ua) && !/chrome|chromium|edg/i.test(ua);
        let instructions;
        if (isIOS) {
          instructions = 'Tap Share in Safari, then choose “Add to Home Screen”.';
        } else if (isMacSafari) {
          instructions = 'In Safari, open the File menu and choose “Add to Dock” if available.';
        } else {
          instructions = 'Open your browser menu and choose “Install Nexus Store” or “Create shortcut”. If that option is missing, confirm the Store is published over HTTPS with nexus-store.webmanifest and nexus-store-sw.js beside index.html, then reload the page.';
        }
        window.showToast('Install Nexus Store', instructions, 'ph-download-simple', 'cyan');
        return;
      }

      const promptEvent = deferredPrompt;
      deferredPrompt = null;
      try {
        await promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === 'accepted') {
          window.showToast('Install accepted', 'Finish any confirmation shown by your browser.', 'ph-check-circle', 'emerald');
        } else {
          window.showToast('Installation cancelled', 'You can install Nexus Store later using this icon or your browser menu.', 'ph-info', 'cyan');
        }
      } catch (error) {
        console.warn('PWA install prompt could not be shown:', error);
        window.showToast('Install unavailable', 'Use your browser menu to install Nexus Store or add it to your home screen.', 'ph-info', 'amber');
      }
      syncPwaInstallButton();
    };

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      syncPwaInstallButton();
      window.showToast('Nexus Store installed', 'You can now open Nexus Store from your apps list.', 'ph-check-circle', 'emerald');
    });

    // --- OFFLINE SERVICE WORKER ---
    // A service worker must be served from a real same-origin URL (a Blob URL cannot control this page).
    // Deploy nexus-store-sw.js beside the Store HTML on GitHub Pages for app-shell/static-asset caching.
    if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
      nexusOnLoad( () => {
        try {
          const workerUrl = new URL('./nexus-store-sw.js', window.location.href);
          const shellUrl = new URL(window.location.href);
          shellUrl.hash = '';
          workerUrl.searchParams.set('shell', `${shellUrl.origin}${shellUrl.pathname}`);
          const workerScope = new URL('./', window.location.href).pathname;
          navigator.serviceWorker.register(workerUrl.href, { scope: workerScope })
            .then(() => { console.log('Nexus offline service worker registered'); if (document.getElementById('nexus-storage-modal')?.classList.contains('flex')) window.refreshNexusStorageStats(); })
            .catch(err => console.warn('Nexus offline service worker registration failed. Deploy nexus-store-sw.js beside this HTML:', err));
        } catch (error) { console.warn('Offline worker setup failed:', error); }
      });
    }
