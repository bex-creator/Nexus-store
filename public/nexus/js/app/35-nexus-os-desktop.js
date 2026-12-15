'use strict';
    // --- NEXUS OS DESKTOP, COIN SAFETY, AND SMART OFFLINE TOOLS ---
    const nexusOsWindowConfig = {
      store: { title: 'Nexus App Store', icon: 'ph-storefront' },
      wallet: { title: 'Nexus Wallet', icon: 'ph-wallet' },
      offline: { title: 'Offline Center', icon: 'ph-hard-drives' },
      files: { title: 'My Files', icon: 'ph-folder-notch-open' },
      hub: { title: 'Creator Hub', icon: 'ph-circles-three-plus' },
      connect: { title: 'Nexus Connect', icon: 'ph-plugs-connected' },
      settings: { title: 'System Settings', icon: 'ph-sliders-horizontal' },
      overview: { title: 'Desktop Overview', icon: 'ph-layout' }
    };
    let nexusOsWindowZ = 60;
    let nexusOsWindowSequence = 0;
    let nexusOsDragState = null;
    const nexusOsWindows = new Map();

    const nexusOsEsc = (value) => sanitizeHTML(String(value ?? ''));
    const NEXUS_OS_DESKTOP_APPS_KEY = 'nexus_os_desktop_apps_v1';
    let nexusOsStoreFilter = 'all';
    const nexusOsReadDesktopIds = () => {
      try {
        const value = JSON.parse(localStorage.getItem(NEXUS_OS_DESKTOP_APPS_KEY) || '[]');
        return Array.isArray(value) ? [...new Set(value.map(v => String(v)).filter(Boolean))].slice(0, 120) : [];
      } catch (_) { return []; }
    };
    const nexusOsWriteDesktopIds = (ids) => {
      const safe = [...new Set((ids || []).map(v => String(v)).filter(Boolean))].slice(0, 120);
      try { localStorage.setItem(NEXUS_OS_DESKTOP_APPS_KEY, JSON.stringify(safe)); } catch (_) {}
      return safe;
    };
    const NEXUS_OS_APP_USAGE_KEY = 'nexus_os_app_usage_v1';
    const NEXUS_OS_DOCK_HIDDEN_KEY = 'nexus_os_dock_hidden_v1';
    const nexusOsReadHiddenDockIds = () => {
      try { const v = JSON.parse(localStorage.getItem(NEXUS_OS_DOCK_HIDDEN_KEY) || '[]'); return Array.isArray(v) ? [...new Set(v.map(String))].slice(0,120) : []; }
      catch (_) { return []; }
    };
    const nexusOsWriteHiddenDockIds = (ids) => {
      const safe = [...new Set((ids || []).map(String).filter(Boolean))].slice(0,120);
      try { localStorage.setItem(NEXUS_OS_DOCK_HIDDEN_KEY, JSON.stringify(safe)); } catch (_) {}
      return safe;
    };
    let nexusOsPendingUninstallId = null;
    const nexusOsReadAppUsage = () => {
      try {
        const raw = JSON.parse(localStorage.getItem(NEXUS_OS_APP_USAGE_KEY) || '{}');
        return raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
      } catch (_) { return {}; }
    };
    window.nexusOsTrackAppUse = (app) => {
      if (!app) return;
      const key = String(app.id || '');
      if (!key || !nexusOsReadDesktopIds().includes(key)) return;
      const usage = nexusOsReadAppUsage();
      const installedSet = new Set(nexusOsReadDesktopIds());
      const prev = usage[key] && typeof usage[key] === 'object' ? usage[key] : {};
      usage[key] = { count: Math.min(1000000, Math.max(0, Number(prev.count) || 0) + 1), lastOpened: Date.now() };
      // Keep this local and bounded to installed desktop apps only.
      for (const id of Object.keys(usage)) if (id !== key && !installedSet.has(id)) delete usage[id];
      try { localStorage.setItem(NEXUS_OS_APP_USAGE_KEY, JSON.stringify(usage)); } catch (_) {}
      window.nexusOsRenderTopUsedDockApps?.();
    };
    const nexusOsFindApp = (id) => {
      const key = String(id);
      const isPublic = a => a && String(a.id) === key && a.visibility !== 'private' && a.releaseTrack !== 'beta' && a.releaseStatus !== 'betaOnly';
      const liveMatches = (Array.isArray(window.apps) ? window.apps : []).filter(isPublic);
      const launchableLive = liveMatches.find(a => !a.__cachedMetadataOnly && (a.code || a.appUrl || a.payloadType === 'url'));
      if (launchableLive) return launchableLive;
      const fullLive = liveMatches.find(a => !a.__cachedMetadataOnly);
      if (fullLive) return fullLive;
      // Read the small localStorage catalogue only as a fallback, not once per rendered card.
      try {
        const fastMatches = (typeof nexusReadFastCatalog === 'function' ? nexusReadFastCatalog() : []).filter(isPublic);
        return fastMatches.find(a => a.code || a.appUrl || a.payloadType === 'url') || liveMatches[0] || fastMatches[0] || null;
      } catch (_) { return liveMatches[0] || null; }
    };
    const nexusOsResolveBuild = (app) => {
      if (!app) return { type: 'none', code: '', url: '' };
      const history = Array.isArray(app.versionHistory) ? app.versionHistory.filter(v => v && v.releaseTrack !== 'beta') : [];
      history.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
      const release = history[0] || app;
      const url = String(release.appUrl || release.url || release.externalUrl || app.appUrl || app.url || app.externalUrl || '');
      const code = String(release.code || app.code || release.html || app.html || '');
      const declared = String(release.payloadType || app.payloadType || '').toLowerCase();
      const declaredUrl = /url|web|external|website|link/.test(declared);
      const declaredCode = /code|html|source/.test(declared);
      const type = declaredUrl ? 'url' : (declaredCode && code ? 'code' : (url && !code ? 'url' : (code ? 'code' : (url ? 'url' : 'none'))));
      return { type, code, url };
    };
    const nexusOsHasAppAccess = (app) => {
      if (!app) return false;
      if (Number(app.price || 0) <= 0 || (currentUser && String(app.authorId || '') === String(currentUser.uid || '')) || window.isAuthorizedAdmin) return true;
      const me = currentUser ? systemUsers.find(u => String(u.uid) === String(currentUser.uid)) : null;
      if (me?.isNexusPlus) return true;
      const owned = Array.isArray(me?.purchasedApps) ? me.purchasedApps.map(String) : [];
      return owned.includes(String(app.id));
    };
    const nexusOsSafeWebUrl = (value) => {
      try { const url = new URL(String(value || ''), window.location.href); return ['http:', 'https:'].includes(url.protocol) ? url.href : ''; }
      catch (_) { return ''; }
    };
    const nexusOsPreconnectedOrigins = new Set();
    const nexusOsWarmAppOrigin = (value) => {
      const safe = nexusOsSafeWebUrl(value);
      if (!safe) return;
      try {
        const target = new URL(safe);
        if (target.origin === window.location.origin || nexusOsPreconnectedOrigins.has(target.origin)) return;
        nexusOsPreconnectedOrigins.add(target.origin);
        const dns = document.createElement('link'); dns.rel = 'dns-prefetch'; dns.href = target.origin;
        const connect = document.createElement('link'); connect.rel = 'preconnect'; connect.href = target.origin; connect.crossOrigin = 'anonymous';
        document.head.append(dns, connect);
      } catch (_) {}
    };
    const nexusOsIconName = (value) => {
      const raw = String(value || '').trim();
      const parts = raw.split(/\s+/);
      const name = parts.find(part => /^ph-[a-z0-9-]+$/i.test(part) && !['ph-fill','ph-bold','ph-thin','ph-light','ph-duotone'].includes(part.toLowerCase()));
      return name || 'ph-app-window';
    };
    const nexusOsIsGameApp = (app) => {
      const category = String(app?.category || '').toLowerCase();
      const title = String(app?.title || '').toLowerCase();
      const description = String(app?.description || '').toLowerCase();
      const gameWords = /\b(game|games|arcade|racing|race|action|puzzle|platform|simulation|simulator|sport|adventure|runner|fps|shooter|battle|obby|combat|survival|driving|kart)\b/i;
      const commonGameTitles = /\b(minesweeper|mine sweeper|solitaire|snake game|pong|pac-?man|tetris|wordle|roll(?:\s*\(beta\))?|chess|checkers|sudoku|pinball|flappy bird|2048|asteroids|breakout|space invaders)\b/i;
      return gameWords.test(category) || gameWords.test(title) || gameWords.test(description) || commonGameTitles.test(title);
    };
    const nexusOsIconClass = (value) => {
      const raw = String(value || '').trim();
      return /^(?:(?:ph-fill|ph-bold|ph-thin|ph-light|ph-duotone)\s+)?ph-[a-z0-9-]+$/i.test(raw) ? raw : 'ph-fill ph-app-window';
    };
    const nexusOsWindowBodyHtml = (type) => {
      if (type === 'overview') return `<div class="space-y-4 nexus-os-overview-panel">
        <section class="nexus-os-overview-hero rounded-2xl p-5 sm:p-6">
          <div class="flex items-start justify-between gap-4"><div class="min-w-0"><p id="nexus-os-greeting-time" class="text-[9px] uppercase tracking-[.22em] font-black text-cyan-200">DESKTOP OVERVIEW</p><h3 class="text-2xl sm:text-3xl font-black tracking-tight mt-2">Your space, at a glance.</h3><p class="text-xs text-slate-300/80 mt-2 max-w-lg">Quick stats, connection status, and helpful tips live here now—leaving your desktop clean and open.</p></div><div class="hidden sm:grid w-14 h-14 rounded-2xl bg-white/10 border border-white/10 place-items-center text-cyan-100"><i class="ph-fill ph-layout text-3xl"></i></div></div>
        </section>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button data-click="nexusOsOpenWindow" data-arg="store" class="nexus-os-mini-stat text-left"><span class="text-[9px] uppercase tracking-wider font-black text-slate-400">Public apps</span><div id="nexus-os-app-count" class="text-2xl font-black mt-2">—</div><p class="text-[10px] text-slate-500 mt-1">Explore the Store</p></button>
          <button data-click="nexusOsOpenWindow" data-arg="wallet" class="nexus-os-mini-stat text-left"><span class="text-[9px] uppercase tracking-wider font-black text-slate-400">Nexus Wallet</span><div class="text-2xl font-black mt-2 text-amber-200"><span id="nexus-os-wallet-balance">Sign in</span></div><p class="text-[10px] text-slate-500 mt-1">Current known balance</p></button>
          <button data-click="nexusOsOpenWindow" data-arg="offline" class="nexus-os-mini-stat text-left"><span class="text-[9px] uppercase tracking-wider font-black text-slate-400">Offline catalogue</span><div id="nexus-os-cache-count" class="text-2xl font-black mt-2 text-emerald-200">Checking…</div><p id="nexus-os-cache-updated" class="text-[10px] text-slate-500 mt-1">Saved locally</p></button>
        </div>
        <section class="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div class="flex items-start gap-3"><div id="nexus-os-connection-icon" class="w-10 h-10 rounded-xl bg-emerald-400/10 text-emerald-200 grid place-items-center shrink-0"><i class="ph-fill ph-wifi-high text-xl"></i></div><div class="min-w-0 flex-1"><p class="text-[9px] uppercase tracking-[.2em] text-slate-500 font-black">Connection</p><h4 id="nexus-os-connection-title" class="font-black mt-1">Checking connection…</h4><p id="nexus-os-connection-desc" class="text-xs text-slate-400 mt-1">Local catalogue data stays on this device.</p></div><span id="nexus-os-overview-online" class="text-[9px] text-slate-400"></span></div></section>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <section class="rounded-2xl border border-emerald-300/15 bg-emerald-300/[.045] p-4"><div class="flex items-center gap-2"><i class="ph-fill ph-shield-check text-emerald-200 text-xl"></i><h4 class="font-black text-sm">Wallet safety</h4></div><p class="text-xs leading-relaxed text-slate-400 mt-2">Use Wallet activity to review coin movements. Spending and transfers require a connection; cached balances are not proof of spendable funds.</p><button data-click="nexusOsOpenWindow" data-arg="wallet" class="nexus-os-action mt-3">Review wallet <i class="ph-bold ph-arrow-up-right"></i></button></section>
          <section class="rounded-2xl border border-cyan-300/15 bg-cyan-300/[.045] p-4"><div class="flex items-center gap-2"><i class="ph-fill ph-sparkle text-cyan-200 text-xl"></i><h4 class="font-black text-sm">Desktop tips</h4></div><p class="text-xs leading-relaxed text-slate-400 mt-2">Install apps from App Store, then launch your favourites from desktop icons or the taskbar. Websites open in embedded windows when the destination allows framing.</p><button data-click="nexusOsOpenWindow" data-arg="store" class="nexus-os-action mt-3">Browse apps <i class="ph-bold ph-arrow-up-right"></i></button></section>
        </div>
        <div class="flex flex-wrap gap-2"><button data-click="nexusOsOpenWindow" data-arg="offline" class="nexus-os-action"><i class="ph-fill ph-wifi-high"></i> Offline Center</button><button data-click="nexusOsOpenWindow" data-arg="settings" class="nexus-os-action"><i class="ph-fill ph-sliders-horizontal"></i> Settings</button></div>
      </div>`;
      if (String(type).startsWith('app--')) {
        let appId = '';
        try { appId = decodeURIComponent(String(type).slice(5)); } catch (_) { appId = String(type).slice(5); }
        const app = nexusOsFindApp(appId);
        if (!app) return `<div class="rounded-2xl border border-amber-300/20 bg-amber-300/5 p-5"><h3 class="font-black">App unavailable</h3><p class="text-xs text-slate-400 mt-2">This app is no longer in the public catalogue. Connect and refresh the Store if it was recently updated.</p></div>`;
        const build = nexusOsResolveBuild(app);
        const title = nexusOsEsc(app.title || 'App');
        const fullViewerButton = `<button data-click="nexusOsLaunchAppInFullViewer" data-arg="${nexusOsEsc(String(app.id))}" class="nexus-os-store-action"><i class="ph-bold ph-arrow-square-out"></i> Open full app</button>`;
        const immersiveGame = nexusOsIsGameApp(app);
        if (build.type === 'url' || build.url) {
          const safeUrl = nexusOsSafeWebUrl(build.url);
          if (!safeUrl) return `<div class="rounded-2xl border border-amber-300/20 bg-amber-300/5 p-5"><h3 class="font-black">Invalid app URL</h3><p class="text-xs text-slate-400 mt-2">The published destination is not a valid HTTP or HTTPS URL.</p>${fullViewerButton}</div>`;
          if (immersiveGame) return `<div class="nexus-os-game-player"><iframe title="${title}" src="${nexusOsEsc(safeUrl)}" referrerpolicy="no-referrer" allow="fullscreen; gamepad; autoplay; clipboard-write" allowfullscreen sandbox="allow-scripts allow-forms allow-popups allow-downloads allow-pointer-lock allow-presentation" loading="eager" class="nexus-os-app-frame" ></iframe></div>`;
          return `<div class="flex flex-col h-full min-h-[330px] rounded-xl overflow-hidden border border-white/10"><div class="nexus-os-app-window-toolbar"><span class="text-[10px] text-slate-400">${title} · embedded web view (some sites block framing)</span><div class="flex flex-wrap items-center gap-2"><button data-click="nexusConnectShareAppToDocs" data-arg="${nexusOsEsc(String(app.id))}" class="nexus-os-store-action" title="Send app details to Nexus Docs"><i class="ph-bold ph-share-network"></i> Share to Docs</button><a href="${nexusOsEsc(safeUrl)}" target="_blank" rel="noopener noreferrer" class="nexus-os-store-action"><i class="ph-bold ph-arrow-square-out"></i> Open website</a>${fullViewerButton}</div></div><iframe title="${title}" src="${nexusOsEsc(safeUrl)}" referrerpolicy="no-referrer" allow="fullscreen; autoplay; clipboard-write" allowfullscreen sandbox="allow-scripts allow-forms allow-popups allow-downloads allow-pointer-lock allow-presentation" class="nexus-os-app-frame flex-1"></iframe></div>`;
        }
        if (build.type === 'code' && build.code) {
          if (immersiveGame) return `<div class="nexus-os-game-player"><iframe title="${title}" sandbox="allow-scripts allow-forms allow-popups allow-downloads allow-pointer-lock allow-presentation" allow="fullscreen; gamepad; autoplay; clipboard-write" allowfullscreen loading="eager" referrerpolicy="no-referrer" srcdoc="${nexusOsEsc(build.code)}" class="nexus-os-app-frame"></iframe></div>`;
          return `<div class="flex flex-col h-full min-h-[330px] rounded-xl overflow-hidden border border-white/10"><div class="nexus-os-app-window-toolbar"><span class="text-[10px] text-slate-400">${title} · sandboxed app</span><div class="flex flex-wrap items-center gap-2"><button data-click="nexusConnectShareAppToDocs" data-arg="${nexusOsEsc(String(app.id))}" class="nexus-os-store-action" title="Send app details to Nexus Docs"><i class="ph-bold ph-share-network"></i> Share to Docs</button>${fullViewerButton}</div></div><div class="flex-1 min-h-0 bg-white"><iframe title="${title}" sandbox="allow-scripts allow-forms allow-popups allow-downloads allow-pointer-lock allow-presentation" allow="fullscreen; autoplay; clipboard-write" allowfullscreen loading="eager" referrerpolicy="no-referrer" srcdoc="${nexusOsEsc(build.code)}" class="nexus-os-app-frame"></iframe></div><p class="px-3 py-2 text-[9px] leading-relaxed text-slate-500 bg-slate-950/70">This desktop preview is sandboxed. Apps that require account storage or special browser permissions may work better in the full app viewer.</p></div>`;
        }
        return `<div class="rounded-2xl border border-white/10 p-5"><div class="w-12 h-12 rounded-2xl bg-cyan-300/10 text-cyan-200 grid place-items-center text-2xl"><i class="ph-fill ph-app-window"></i></div><h3 class="font-black text-lg mt-3">${title}</h3><p class="text-xs text-slate-400 mt-2">This listing does not currently have a launchable public build.</p><button data-click="nexusOsOpenStoreDetails" data-arg="${nexusOsEsc(String(app.id))}" class="nexus-os-store-action mt-4">View listing</button></div>`;
      }
      if (type === 'store') return `<div class="nexus-os-store space-y-4 sm:space-y-5">
        <section class="nexus-os-store-hero">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="flex items-start gap-3 min-w-0"><div class="nexus-os-store-brandmark"><i class="ph-fill ph-storefront"></i></div><div class="min-w-0"><p class="text-[9px] uppercase tracking-[.24em] font-black text-cyan-200">NEXUS OS · DISCOVER</p><h3 class="text-2xl sm:text-3xl font-black tracking-tight mt-1">Find your next favorite.</h3><p class="text-xs text-slate-300/75 mt-2 max-w-md">A cleaner home for games, tools, and web apps. Install a shortcut to your desktop and launch it like a native app window.</p></div></div>
            <div class="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0"><span class="inline-flex items-center gap-2 rounded-full border border-white/10 bg-slate-950/30 px-3 py-1.5 text-[10px] font-black text-slate-200"><span class="w-1.5 h-1.5 rounded-full ${navigator.onLine?'bg-emerald-300':'bg-amber-300'}"></span><span>${navigator.onLine?'Store online':'Offline catalogue'}</span></span><button data-click="nexusOsSetStoreFilter" data-arg="installed" class="nexus-os-store-action"><i class="ph-fill ph-desktop"></i><span id="nexus-os-store-pinned-count">${nexusOsReadDesktopIds().length} on desktop</span></button></div>
          </div>
        </section>
        <div class="flex flex-col sm:flex-row gap-2.5 sm:items-center"><label class="nexus-os-store-search-wrap"><i class="ph-bold ph-magnifying-glass"></i><input id="nexus-os-store-search" placeholder="Search apps, games, creators…" autocomplete="off" aria-label="Search Store"></label><button data-click="nexusOsOpenStore" class="nexus-os-store-action shrink-0"><i class="ph-bold ph-arrow-square-out"></i><span>Full Store</span></button></div>
        <div id="nexus-os-store-filters" class="flex flex-wrap gap-2"><button data-click="nexusOsSetStoreFilter" data-arg="all" class="nexus-os-store-filter is-active">All apps</button><button data-click="nexusOsSetStoreFilter" data-arg="games" class="nexus-os-store-filter">Games</button><button data-click="nexusOsSetStoreFilter" data-arg="tools" class="nexus-os-store-filter">Tools</button><button data-click="nexusOsSetStoreFilter" data-arg="music" class="nexus-os-store-filter">Music</button><button data-click="nexusOsSetStoreFilter" data-arg="installed" class="nexus-os-store-filter"><i class="ph-fill ph-desktop mr-1"></i>Installed</button></div>
        <div class="flex items-end justify-between gap-3"><div><p class="text-[9px] uppercase tracking-[.2em] font-black text-slate-500">Explore the catalogue</p><h4 id="nexus-os-store-heading" class="text-sm font-black mt-1">All apps</h4></div><span id="nexus-os-store-results-count" class="text-[10px] text-slate-500">Loading catalogue…</span></div>
        <div id="nexus-os-store-list" class="nexus-os-store-grid"><div class="rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-400">Loading your Store…</div></div>
        <div class="flex items-center gap-2 rounded-xl border border-white/8 bg-white/[.02] px-3 py-2.5 text-[9px] leading-relaxed text-slate-500"><i class="ph-fill ph-shield-check text-cyan-200 text-base"></i> Apps open in a sandboxed desktop window. Paid apps still require ownership. Installing a desktop shortcut uses local storage; catalogue updates are only fetched when the Store refreshes.</div>
      </div>`
      if (type === 'wallet') return `<div id="nexus-os-wallet-content" class="space-y-4"><div class="text-sm text-slate-400">Loading wallet…</div></div>`;
      if (type === 'offline') return `<div id="nexus-os-offline-content" class="space-y-4"><div class="text-sm text-slate-400">Checking local cache…</div></div>`;
      if (type === 'files') return `<div class="space-y-4"><div><p class="text-[10px] uppercase tracking-[.2em] font-black text-sky-200">This device</p><h3 class="text-2xl font-black mt-1">My Files</h3><p class="text-xs text-slate-400 mt-1">A browser-safe view of Nexus data saved on this device. It cannot access your Chromebook's private system folders.</p></div><div class="grid grid-cols-2 gap-3"><div class="nexus-os-mini-stat"><i class="ph-fill ph-app-window text-2xl text-cyan-200"></i><p class="text-xl font-black mt-2" id="nexus-os-files-installed">—</p><p class="text-[10px] text-slate-400">Saved app IDs</p></div><div class="nexus-os-mini-stat"><i class="ph-fill ph-hard-drives text-2xl text-emerald-200"></i><p class="text-xl font-black mt-2" id="nexus-os-files-local">—</p><p class="text-[10px] text-slate-400">Local Store data</p></div></div><div class="rounded-2xl border border-white/10 p-4"><h4 class="font-black">Your local tools</h4><p class="text-xs text-slate-400 mt-1">Manage cache space or open account backups from the Nexus Hub.</p><div class="flex flex-wrap gap-2 mt-3"><button data-click="nexusOsOpenStorage" class="nexus-os-action"><i class="ph-fill ph-hard-drives"></i> Storage Manager</button><button data-click="nexusOsOpenHub" class="nexus-os-action"><i class="ph-fill ph-books"></i> Backups & library</button></div></div></div>`;
      if (type === 'hub') return `<div class="max-w-xl"><div class="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-300 to-indigo-500 text-indigo-950 grid place-items-center text-3xl"><i class="ph-fill ph-circles-three-plus"></i></div><p class="text-[10px] uppercase tracking-[.2em] text-violet-200 font-black mt-4">Your workspace</p><h3 class="text-2xl font-black mt-1">Creator Hub</h3><p class="text-sm text-slate-400 mt-2">Shared projects, developer teams, beta testing, backup and restore, and studio tools remain in your existing Nexus Hub.</p><button data-click="nexusOsOpenHub" class="nexus-os-action nexus-os-action-primary mt-5"><i class="ph-fill ph-arrow-square-out"></i> Open Creator Hub</button></div>`;
      if (type === 'connect') return `<div id="nexus-connect-hub-panel" class="space-y-4"><section class="rounded-2xl border border-cyan-300/20 bg-gradient-to-br from-cyan-300/[.10] via-indigo-400/[.06] to-transparent p-5"><div class="flex items-start gap-3"><div class="grid h-12 w-12 place-items-center rounded-2xl bg-cyan-300/10 text-cyan-100 text-2xl"><i class="ph-fill ph-plugs-connected"></i></div><div class="min-w-0"><p class="text-[9px] uppercase tracking-[.22em] text-cyan-200 font-black">NEXUS ECOSYSTEM</p><h3 class="text-2xl font-black mt-1">Nexus Connect</h3><p class="text-xs text-slate-300/80 mt-2">Open Store apps inside your desktop and move project documentation between Nexus Studio and Nexus Docs when you choose. Sharing happens only after an explicit action.</p></div></div><div class="flex flex-wrap gap-2 mt-4"><button data-click="nexusConnectLaunchDocs" class="nexus-os-action nexus-os-action-primary"><i class="ph-fill ph-file-text"></i> Open Nexus Docs</button><button data-click="nexusConnectOpenStudio" class="nexus-os-action"><i class="ph-fill ph-code"></i> Open Nexus Studio</button><button data-click="nexusOsOpenWindow" data-arg="store" class="nexus-os-action"><i class="ph-fill ph-storefront"></i> Discover apps</button></div></section><section class="rounded-2xl border border-white/10 bg-white/[.025] p-4"><div class="flex items-center justify-between gap-2"><div><h4 class="font-black">Installed apps</h4><p class="text-[10px] text-slate-500 mt-1">Launch any compatible installed app in a Nexus OS window.</p></div><span class="text-[10px] text-slate-500">Local library</span></div><div id="nexus-connect-installed-apps" class="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3"><p class="text-xs text-slate-500">Loading installed apps…</p></div></section><p id="nexus-connect-status" class="text-[10px] text-slate-500" aria-live="polite">Nexus Connect doesn't add Firebase collections or background listeners.</p></div>`;
      if (type === 'settings') return `<div class="space-y-4"><div><p class="text-[10px] uppercase tracking-[.2em] font-black text-pink-200">Personalize</p><h3 class="text-2xl font-black mt-1">System Settings</h3><p class="text-xs text-slate-400 mt-1">OS window controls and offline behaviour are local to this browser.</p></div><div class="rounded-2xl border border-white/10 p-4"><div class="font-bold text-sm">Offline catalogue cache</div><p class="text-xs text-slate-400 mt-1">Keep a local copy of public listings for a faster startup. No extra background polling is added.</p><div class="flex flex-wrap gap-2 mt-3"><button data-click="nexusOsToggleOfflineCache" class="nexus-os-action"><i class="ph-fill ph-arrows-clockwise"></i> Toggle cache</button><button data-click="nexusOsOpenStorage" class="nexus-os-action"><i class="ph-fill ph-hard-drives"></i> Manage storage</button></div></div><div class="rounded-2xl border border-cyan-300/15 bg-cyan-300/[.04] p-4"><div class="flex items-center gap-2 font-bold text-sm"><i class="ph-fill ph-gauge text-cyan-200 text-lg"></i> Game performance</div><p class="text-xs text-slate-400 mt-1">Reduces desktop blur and effects, and temporarily suspends other open app windows while a fullscreen game runs. It does not alter a game's graphics or bypass its settings.</p><button id="nexus-os-game-performance-toggle" data-click="nexusOsToggleGamePerformance" aria-pressed="${nexusOsGamePerformanceEnabled() ? 'true' : 'false'}" class="nexus-os-action mt-3"><i class="ph-fill ph-${nexusOsGamePerformanceEnabled() ? 'check-circle' : 'circle'}"></i> ${nexusOsGamePerformanceEnabled() ? 'Lightweight mode on' : 'Lightweight mode off'}</button></div><div class="rounded-2xl border border-white/10 p-4"><div class="font-bold text-sm">Store appearance</div><p class="text-xs text-slate-400 mt-1">Open existing settings for themes and experience options.</p><button data-click="nexusOsOpenSettings" class="nexus-os-action mt-3"><i class="ph-fill ph-palette"></i> Store settings</button></div><div class="rounded-2xl border border-amber-400/20 bg-amber-400/5 p-4"><div class="font-bold text-sm text-amber-100"><i class="ph-fill ph-shield-check mr-1"></i> Coin safety</div><p class="text-xs text-slate-400 mt-1">Purchase debits and transfers use Firestore transactions to reduce duplicate/partial changes. Full protection also depends on restrictive Firestore rules and a trusted backend.</p><button data-click="nexusOsOpenWindow" data-arg="wallet" class="nexus-os-action mt-3">Open wallet history</button></div></div>`;
      return '<p class="text-sm text-slate-400">This app could not be opened.</p>';
    };

    const NEXUS_OS_GAME_PERFORMANCE_KEY = 'nexus_os_game_performance_v1';
    const nexusOsGamePerformanceEnabled = () => {
      try {
        const saved = localStorage.getItem(NEXUS_OS_GAME_PERFORMANCE_KEY);
        return saved === null ? true : saved === 'true'; // Default on for lower-powered Chromebooks.
      } catch (_) { return true; }
    };

    window.nexusOsToggleGamePerformance = () => {
      const next = !nexusOsGamePerformanceEnabled();
      try { localStorage.setItem(NEXUS_OS_GAME_PERFORMANCE_KEY, String(next)); } catch (_) {}
      window.nexusOsUpdateGameMode();
      const button = document.getElementById('nexus-os-game-performance-toggle');
      if (button) {
        button.setAttribute('aria-pressed', String(next));
        button.innerHTML = `<i class="ph-fill ${next ? 'ph-check-circle' : 'ph-circle'}"></i> ${next ? 'Lightweight mode on' : 'Lightweight mode off'}`;
      }
      window.showToast(next ? 'Game performance mode enabled' : 'Game performance mode disabled', next ? 'Desktop blur is reduced and background app windows pause during fullscreen games.' : 'The desktop keeps its normal effects and background windows.', next ? 'ph-gauge' : 'ph-sparkle', next ? 'emerald' : 'cyan');
    };

    window.nexusOsUpdateGameMode = () => {
      const shell = document.getElementById('nexus-os-shell');
      if (!shell) return;
      const windows = [...shell.querySelectorAll('[data-nexus-os-window]')];
      const gameWindow = windows.find(win => win.dataset.nexusOsGame === 'true' && win.style.display !== 'none');
      const active = !shell.classList.contains('hidden') && !!gameWindow;
      const lightweight = active && nexusOsGamePerformanceEnabled();
      shell.classList.toggle('nexus-os-game-mode', active);
      shell.classList.toggle('nexus-os-game-performance-mode', lightweight);

      // Pause other app documents by setting display:none while the fullscreen game is active.
      // Remember only the windows hidden here so manually-minimized windows remain minimized.
      if (lightweight) {
        windows.forEach(win => {
          if (win === gameWindow || win.style.display === 'none') return;
          win.dataset.nexusOsSuspendedByGame = 'true';
          win.style.display = 'none';
        });
      } else {
        windows.forEach(win => {
          if (win.dataset.nexusOsSuspendedByGame === 'true') {
            delete win.dataset.nexusOsSuspendedByGame;
            win.style.display = 'flex';
          }
        });
      }
      if (!active) shell.classList.remove('nexus-os-game-controls-visible');
      window.nexusOsRenderTaskbar?.();
    };
    // Scale app windows to the usable desktop workspace and keep their edges on-screen.
    const nexusOsWindowMetrics = (type, isAppWindow = false, offset = 0) => {
      const layer = document.getElementById('nexus-os-window-layer');
      const layerRect = layer?.getBoundingClientRect();
      const availableWidth = Math.max(320, Math.floor(layerRect?.width || window.innerWidth));
      const availableHeight = Math.max(240, Math.floor(layerRect?.height || window.innerHeight));
      const baseWidth = isAppWindow ? 1040 : type === 'store' ? 960 : type === 'wallet' ? 620 : type === 'overview' ? 820 : 760;
      const baseHeight = isAppWindow ? 760 : type === 'store' ? 720 : type === 'offline' ? 700 : type === 'overview' ? 680 : 600;
      const widthScale = Math.min(1.32, Math.max(1, availableWidth / 1280));
      const heightScale = Math.min(1.22, Math.max(1, availableHeight / 760));
      const widthPx = Math.round(baseWidth * widthScale);
      const heightPx = Math.round(baseHeight * heightScale);
      const visibleWidth = Math.min(widthPx, Math.max(320, availableWidth - 28));
      const visibleHeight = Math.min(heightPx, Math.max(240, availableHeight - 24));
      const sideRoom = Math.max(0, (availableWidth - visibleWidth) / 2 - 12);
      const safeOffset = Math.round(Math.min(Math.max(0, Number(offset) || 0), sideRoom));
      const maxTop = Math.max(12, availableHeight - visibleHeight - 12);
      const top = Math.round(Math.min(32 + Math.max(0, Number(offset) || 0), maxTop));
      return {
        left: `calc(50% - min(${Math.round(widthPx / 2)}px, calc(50% - 14px)) + ${safeOffset}px)`,
        top: `${top}px`,
        width: `min(${widthPx}px, calc(100% - 28px))`,
        height: `min(${heightPx}px, calc(100% - 24px))`
      };
    };

    window.nexusOsExitGameMode = () => {
      const shell = document.getElementById('nexus-os-shell');
      const win = shell?.querySelector('[data-nexus-os-window][data-nexus-os-game="true"]');
      if (!win) return;
      win.dataset.nexusOsGame = 'false';
      window.nexusOsUpdateGameMode();
      const restoredType = win.dataset.nexusOsWindow || '';
      const restoredRect = nexusOsWindowMetrics(restoredType, restoredType.startsWith('app--'), 0);
      Object.assign(win.style, {position:'absolute', left:restoredRect.left, top:restoredRect.top, width:restoredRect.width, height:restoredRect.height, minWidth:'290px', minHeight:'240px', maxWidth:'calc(100% - 16px)', maxHeight:'calc(100% - 12px)', borderRadius:'19px', border:'1px solid rgba(186,230,253,.2)', boxShadow:'0 32px 100px rgba(0,0,0,.48)'});
      window.nexusOsFocusWindow(win.id);
    };
    window.nexusOsCloseShell = () => {
      const shell = document.getElementById('nexus-os-shell');
      if (!shell) return;
      shell.classList.remove('nexus-os-game-mode','nexus-os-game-controls-visible');
      window.nexusOsCloseContextMenu?.();
      window.nexusOsCancelUninstallApp?.();
      shell.classList.add('hidden'); shell.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('nexus-os-open');
      const start = document.getElementById('nexus-os-start-menu'); if (start) start.classList.add('hidden');
      // Restore any windows suspended for fullscreen game performance before the desktop is reopened.
      window.nexusOsUpdateGameMode?.();
    };
    window.nexusOsToggleStart = () => {
      const menu = document.getElementById('nexus-os-start-menu'); if (!menu) return;
      menu.classList.toggle('hidden');
      if (!menu.classList.contains('hidden')) setTimeout(() => document.getElementById('nexus-os-start-search')?.focus(), 25);
    };
    window.nexusOsOpenWindow = (type) => {
      type = String(type || '');
      const isAppWindow = type.startsWith('app--');
      if (!Object.prototype.hasOwnProperty.call(nexusOsWindowConfig, type) && !isAppWindow) return;
      let appForWindow = null;
      let isGameWindow = false;
      if (isAppWindow) {
        let appId = ''; try { appId = decodeURIComponent(type.slice(5)); } catch (_) { appId = type.slice(5); }
        appForWindow = nexusOsFindApp(appId);
        if (!appForWindow || !nexusOsHasAppAccess(appForWindow)) { window.showToast('Access required', 'Open the app listing to purchase or obtain access before installing it to the desktop.', 'ph-lock-key', 'amber'); if (appForWindow) window.nexusOsOpenStoreDetails(appId); return; }
        const build = nexusOsResolveBuild(appForWindow);
        if (appForWindow.isBroken || !((build.type === 'code' && build.code) || (build.type === 'url' && nexusOsSafeWebUrl(build.url)))) { window.showToast('App unavailable', 'This app has no supported public build to launch.', 'ph-warning-circle', 'amber'); return; }
        isGameWindow = nexusOsIsGameApp(appForWindow);
      }
      const shell = document.getElementById('nexus-os-shell');
      if (shell?.classList.contains('hidden')) { shell.classList.remove('hidden'); shell.setAttribute('aria-hidden', 'false'); document.body.classList.add('nexus-os-open'); }
      // Leaving a fullscreen game for another desktop app returns the game to a normal window first.
      const activeGameWindow = shell?.querySelector('[data-nexus-os-window][data-nexus-os-game="true"]');
      if (activeGameWindow && activeGameWindow.dataset.nexusOsWindow !== type) window.nexusOsExitGameMode();
      document.getElementById('nexus-os-start-menu')?.classList.add('hidden');
      const id = `nexus-os-window-${type}`;
      let win = document.getElementById(id);
      if (win) {
        win.style.display = 'flex';
        win.dataset.nexusOsGame = isGameWindow ? 'true' : 'false';
        if (isGameWindow) {
          Object.assign(win.style, { position:'fixed', left:'0', top:'0', width:'100vw', height:'100dvh', minWidth:'0', minHeight:'0', maxWidth:'none', maxHeight:'none', margin:'0', border:'0', borderRadius:'0', boxShadow:'none' });
        } else if (win.dataset.maximized !== 'true') {
          const reopenedRect = nexusOsWindowMetrics(type, isAppWindow, 0);
          Object.assign(win.style, { position:'absolute', left:reopenedRect.left, top:reopenedRect.top, width:reopenedRect.width, height:reopenedRect.height, borderRadius:'19px' });
        }
        window.nexusOsFocusWindow(id); window.nexusOsRefreshWindow(type); window.nexusOsUpdateGameMode(); return;
      }
      if (nexusOsWindows.size >= 6) { window.showToast('Desktop is full', 'Close or minimize an app window before opening another one.', 'ph-windows', 'amber'); return; }
      const appIcon = appForWindow ? nexusOsIconName(appForWindow.iconClass) : 'ph-app-window';
      const config = appForWindow ? { title: nexusOsEsc(String(appForWindow.title || 'App').slice(0, 70)), icon: appIcon } : nexusOsWindowConfig[type];
      const offset = (nexusOsWindowSequence++ % 5) * 28;
      const initialRect = nexusOsWindowMetrics(type, isAppWindow, offset);
      const markup = `<section id="${id}" data-nexus-os-window="${type}" data-nexus-os-game="${isGameWindow ? 'true' : 'false'}" class="nexus-os-window pointer-events-auto" style="left:${initialRect.left};top:${initialRect.top};width:${initialRect.width};height:${initialRect.height};z-index:${++nexusOsWindowZ}"><header class="nexus-os-window-titlebar" data-nexus-os-titlebar="true"><span class="w-8 h-8 rounded-xl bg-white/5 border border-white/10 grid place-items-center text-cyan-100"><i class="ph-fill ${config.icon} text-lg"></i></span><div class="min-w-0 flex-1"><div class="text-xs font-black truncate">${config.title}</div><div class="text-[9px] text-slate-500">Nexus OS app window</div></div><div class="flex items-center gap-1">${isAppWindow ? `<button data-click="nexusConnectShareAppToDocs" data-arg="${nexusOsEsc(String(appForWindow.id))}" class="nexus-os-win-control" title="Send app info to Nexus Docs" aria-label="Send app info to Nexus Docs"><i class="ph-bold ph-share-network"></i></button>` : type === 'connect' ? '' : ''}<button data-click="nexusOsMinimizeWindow" data-arg="${id}" class="nexus-os-win-control" title="Minimize" aria-label="Minimize app"><i class="ph-bold ph-minus"></i></button><button data-click="nexusOsToggleMaximizeWindow" data-arg="${id}" class="nexus-os-win-control" title="${isGameWindow ? 'Exit fullscreen / restore window' : 'Maximize / restore'}" aria-label="${isGameWindow ? 'Exit fullscreen and restore window' : 'Maximize or restore app'}"><i class="ph-bold ${isGameWindow ? 'ph-corners-in' : 'ph-corners-out'}"></i></button><button data-click="nexusOsCloseWindow" data-arg="${id}" class="nexus-os-win-control hover:!bg-rose-500/20 hover:!text-rose-200" title="Close" aria-label="Close app"><i class="ph-bold ph-x"></i></button></div></header><div class="nexus-os-window-body" id="${id}-body">${nexusOsWindowBodyHtml(type)}</div></section>`;
      document.getElementById('nexus-os-window-layer')?.insertAdjacentHTML('beforeend', markup);
      nexusOsWindows.set(id, type);
      win = document.getElementById(id);
      window.nexusOsFocusWindow(id);
      window.nexusOsRenderTaskbar();
      window.nexusOsRefreshWindow(type);
      if (type === 'store') window.nexusOsRenderStoreList();
      if (type === 'connect') window.nexusConnectRenderHub();
      if (type === 'files') window.nexusOsRenderFiles();
      if (type === 'overview') window.nexusOsRefreshDesktopWidgets();
      window.nexusOsUpdateGameMode();
    };
    window.nexusOsFocusWindow = (id) => {
      const win = document.getElementById(id); if (!win) return;
      win.style.zIndex = String(++nexusOsWindowZ);
      document.querySelectorAll('[data-nexus-os-window]').forEach(el => el.classList.remove('ring-1','ring-cyan-200/25'));
      win.classList.add('ring-1','ring-cyan-200/25');
      window.nexusOsRenderTaskbar();
    };
    window.nexusOsCloseWindow = (id) => { document.getElementById(id)?.remove(); nexusOsWindows.delete(id); window.nexusOsRenderTaskbar(); window.nexusOsUpdateGameMode(); };
    window.nexusOsMinimizeWindow = (id) => { const win = document.getElementById(id); if (win) win.style.display = 'none'; window.nexusOsRenderTaskbar(); window.nexusOsUpdateGameMode(); };
    window.nexusOsRestoreWindow = (id) => { const win = document.getElementById(id); if (!win) return; win.style.display = 'flex'; window.nexusOsFocusWindow(id); const menu = document.getElementById('nexus-os-start-menu'); menu?.classList.add('hidden'); window.nexusOsUpdateGameMode(); };
    window.nexusOsToggleMaximizeWindow = (id) => {
      const win = document.getElementById(id); if (!win) return;
      // For immersive games, the maximize/restore control switches back to a normal OS window.
      if (win.dataset.nexusOsGame === 'true') {
        window.nexusOsExitGameMode();
        return;
      }
      if (win.dataset.maximized === 'true') {
        const prev = JSON.parse(win.dataset.previousRect || '{}');
        Object.assign(win.style, { left: prev.left || '8%', top: prev.top || '5%', width: prev.width || 'min(760px, calc(100% - 28px))', height: prev.height || 'min(600px, calc(100% - 24px))' });
        win.dataset.maximized = 'false';
      } else {
        win.dataset.previousRect = JSON.stringify({ left: win.style.left, top: win.style.top, width: win.style.width, height: win.style.height });
        Object.assign(win.style, { left: '8px', top: '8px', width: 'calc(100% - 16px)', height: 'calc(100% - 16px)' });
        win.dataset.maximized = 'true';
      }
      window.nexusOsFocusWindow(id);
    };
    window.nexusOsRenderTaskbar = () => {
      const nav = document.getElementById('nexus-os-window-layer');
      if (!nav) return;
      document.querySelectorAll('[data-nexus-os-window]').forEach(win => {
        const type = win.dataset.nexusOsWindow; const buttons = document.querySelectorAll(`[data-nexus-os-task="${type}"]`);
        buttons.forEach(btn => btn.classList.toggle('nexus-os-task-active', win.style.display !== 'none'));
      });
    };
    window.nexusOsRefreshWindow = (type) => {
      if (type === 'wallet') window.nexusOsRenderWallet();
      if (type === 'offline') window.nexusOsRenderOffline();
      if (type === 'store') window.nexusOsRenderStoreList();
      if (type === 'connect') window.nexusConnectRenderHub();
      if (type === 'files') window.nexusOsRenderFiles();
    };

    const nexusOsCoinEvent = (log, uid) => {
      const details = String(log.details || '');
      const action = String(log.action || '').toUpperCase();
      const ownLog = log.uid === uid;
      const amountIn = (regex) => { const m = details.match(regex); return m ? Number(String(m[1]).replace(/,/g, '')) || 0 : 0; };
      if (/received\s+[\d,]+\s+coins?\s+from/i.test(details)) return { delta: Math.abs(amountIn(/received\s+([\d,]+)\s+coins?\s+from/i)), label: 'Received coins', positive: true };
      if (/sent\s+[\d,]+\s+coins?\s+to/i.test(details)) return { delta: -Math.abs(amountIn(/sent\s+([\d,]+)\s+coins?\s+to/i)), label: 'Sent coins', positive: false };
      if (/bought app for\s+[\d,]+\s+coins?/i.test(details)) return { delta: -Math.abs(amountIn(/bought app for\s+([\d,]+)\s+coins?/i)), label: 'App purchase', positive: false };
      if (/purchased ad for\s+[\d,]+\s+coins?/i.test(details)) return { delta: -Math.abs(amountIn(/purchased ad for\s+([\d,]+)\s+coins?/i)), label: 'Ad campaign', positive: false };
      if (/earned\s+[\d,]+\s+coins?/i.test(details)) return { delta: Math.abs(amountIn(/earned\s+([\d,]+)\s+coins?/i)), label: 'Coins earned', positive: true };
      if (/claimed\s+[\d,]+\s+daily coins?/i.test(details)) return { delta: Math.abs(amountIn(/claimed\s+([\d,]+)\s+daily coins?/i)), label: 'Daily reward', positive: true };
      if (/spent\s+[\d,]+\s+coins?/i.test(details)) {
        const spent = Math.abs(amountIn(/spent\s+([\d,]+)\s+coins?/i));
        const refund = Math.abs(amountIn(/refunded\s+([\d,]+)\s+coins?/i));
        return { delta: refund ? refund - spent : -spent, label: refund ? 'Purchase / refund' : 'Coins spent', positive: refund > spent };
      }
      if (action === 'PURCHASE' && String(log.targetName || '') === 'Nexus+') return { delta: -25000, label: 'Nexus+ subscription', positive: false };
      if (/tip|tipped/i.test(details) && amountIn(/([\d,]+)\s+coins?/i)) return { delta: -Math.abs(amountIn(/([\d,]+)\s+coins?/i)), label: 'Developer tip', positive: false };
      if (!ownLog) return null;
      return null;
    };
    window.nexusOsRenderWallet = (panelId = 'nexus-os-wallet-content') => {
      const panel = document.getElementById(panelId); if (!panel) return;
      const me = currentUser ? systemUsers.find(u => u.uid === currentUser.uid) : null;
      if (!currentUser) { panel.innerHTML = `<div class="rounded-2xl border border-amber-300/20 bg-amber-300/5 p-4"><h3 class="font-black">Sign in to view your wallet</h3><p class="text-xs text-slate-400 mt-1">Your balance and account history aren't stored in the public offline cache.</p></div>`; return; }
      const balance = Number(me?.balance);
      const balanceLabel = Number.isFinite(balance) ? Math.max(0, balance).toLocaleString() : '—';
      const records = activityLogs.filter(log => log && log.uid === currentUser.uid).map(log => ({ log, movement: nexusOsCoinEvent(log, currentUser.uid) })).filter(x => x.movement && x.movement.delta !== 0).slice(0, 18);
      const recentIn = records.filter(x => x.movement.delta > 0).reduce((n,x)=>n+x.movement.delta,0);
      const recentOut = Math.abs(records.filter(x => x.movement.delta < 0).reduce((n,x)=>n+x.movement.delta,0));
      panel.innerHTML = `<section class="rounded-2xl border border-amber-300/20 bg-gradient-to-br from-amber-300/10 via-orange-300/5 to-transparent p-5"><div class="flex items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-[.2em] font-black text-amber-200">Available balance</p><div class="text-4xl font-black tracking-tight mt-2">${balanceLabel} <span class="text-lg text-amber-200"><i class="ph-fill ph-coin"></i></span></div><p class="text-[10px] text-slate-400 mt-2">${navigator.onLine ? 'Synced account data' : 'Offline · this is only the last known balance'}</p></div><div class="w-12 h-12 rounded-2xl bg-amber-300/15 border border-amber-200/10 grid place-items-center text-amber-200 text-2xl"><i class="ph-fill ph-wallet"></i></div></div><div class="grid grid-cols-2 gap-2 mt-4"><div class="rounded-xl bg-black/15 p-3"><div class="text-[10px] text-slate-400">Incoming (shown history)</div><div class="text-lg font-black text-emerald-200 mt-1">+${recentIn.toLocaleString()}</div></div><div class="rounded-xl bg-black/15 p-3"><div class="text-[10px] text-slate-400">Outgoing (shown history)</div><div class="text-lg font-black text-rose-200 mt-1">−${recentOut.toLocaleString()}</div></div></div></section><div class="flex flex-wrap gap-2"><button data-click="nexusOsVerifyBalance" class="nexus-os-action"><i class="ph-bold ph-arrows-clockwise"></i> Verify balance</button><button data-click="nexusOsRequestCoins" ${navigator.onLine ? '' : 'disabled'} class="nexus-os-action ${navigator.onLine ? '' : 'opacity-40 cursor-not-allowed'}"><i class="ph-fill ph-hand-coins"></i> Request coins</button></div>${!navigator.onLine ? `<p class="text-xs text-amber-200/90 rounded-xl border border-amber-300/20 bg-amber-300/5 p-3">Coin purchases, transfers, and reward claims are unavailable offline. Do not treat a cached balance as spendable.</p>` : ''}<div><div class="flex items-center justify-between mb-2"><h4 class="font-black text-sm">Recent coin activity</h4><span class="text-[10px] text-slate-500">Existing activity log · up to 18 events</span></div>${records.length ? `<div class="space-y-2">${records.map(({log,movement})=>`<article class="flex items-center gap-3 rounded-xl border border-white/8 bg-white/[.025] p-3"><div class="w-9 h-9 shrink-0 rounded-xl ${movement.delta>0?'bg-emerald-300/10 text-emerald-200':'bg-rose-300/10 text-rose-200'} grid place-items-center"><i class="ph-fill ${movement.delta>0?'ph-arrow-down-left':'ph-arrow-up-right'} text-lg"></i></div><div class="min-w-0 flex-1"><p class="text-xs font-bold">${nexusOsEsc(movement.label || log.targetName || 'Coin activity')}</p><p class="text-[10px] text-slate-500 truncate mt-0.5">${nexusOsEsc(log.details || log.targetName || '')}</p><p class="text-[9px] text-slate-600 mt-1">${new Date(Number(log.timestamp)||Date.now()).toLocaleString()}</p></div><strong class="text-sm font-black whitespace-nowrap ${movement.delta>0?'text-emerald-200':'text-rose-200'}">${movement.delta>0?'+':'−'}${Math.abs(movement.delta).toLocaleString()}</strong></article>`).join('')}</div>` : `<div class="rounded-xl border border-dashed border-white/10 p-5 text-center"><i class="ph ph-receipt text-2xl text-slate-600"></i><p class="text-xs text-slate-400 mt-2">No recognizable coin entries found in your existing activity history yet.</p><p class="text-[10px] text-slate-600 mt-1">Older actions may not have exact amounts recorded.</p></div>`}</div><div class="rounded-xl border border-cyan-300/15 bg-cyan-300/5 p-3 text-[10px] text-slate-400"><i class="ph-fill ph-shield-check text-cyan-200 mr-1"></i> Paid app ownership and transfers are checked atomically. Exact account security still depends on your Firestore rules; local data never grants coins or ownership.</div>`;
    };

    // Keep the Store Coins button in the Store and open the full coin dashboard.
    // The dashboard includes daily rewards, Gacha boxes, and coin requests.
    window.openNexusCoinWallet = () => {
      if (typeof window.showCoinRequestModal === 'function') {
        window.showCoinRequestModal();
      } else {
        console.error('The Nexus Store coin dashboard is not available yet.');
        window.showToast?.('Coins unavailable', 'The coin dashboard has not finished loading. Please try again.', 'ph-coin', 'amber');
      }
    };
        window.nexusOsRequestCoins = () => {
      if (!navigator.onLine) { window.showToast("You\'re offline", 'Connect to the internet before requesting coins.', 'ph-wifi-slash', 'amber'); return; }
      window.nexusOsCloseShell();
      const storeWallet = document.getElementById('store-wallet-modal');
      storeWallet?.classList.add('hidden');
      storeWallet?.classList.remove('flex');
      window.showCoinRequestModal();
    };
    window.nexusOsVerifyBalance = async () => {
      if (!currentUser || !db) { window.showToast('Sign in required', 'Sign in to verify your balance.', 'ph-warning-circle', 'amber'); return; }
      if (!navigator.onLine) { window.showToast('Offline balance', 'This is the last known balance. Connect before spending coins.', 'ph-wifi-slash', 'amber'); window.nexusOsRenderWallet(); return; }
      try {
        const snap = await getDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid));
        if (!snap.exists()) throw new Error('Account record was not found.');
        const data = snap.data() || {}; const i = systemUsers.findIndex(u => u.uid === currentUser.uid);
        if (i >= 0) systemUsers[i] = { ...systemUsers[i], ...data, id: snap.id };
        else systemUsers.push({ ...data, id: snap.id, uid: currentUser.uid });
        const bal = document.getElementById('coin-balance-text'); if (bal) bal.textContent = Math.max(0, Number(data.balance)||0).toLocaleString();
        window.nexusOsRenderWallet(); window.nexusOsRenderWallet('store-wallet-content'); window.nexusOsRefreshDesktopWidgets();
        window.showToast('Balance verified', 'The wallet was checked against your latest account document.', 'ph-check-circle', 'emerald');
      } catch (error) { window.showToast('Could not verify', sanitizeHTML(error?.message || 'Could not read the current balance.'), 'ph-warning-circle', 'amber'); }
    };

    window.nexusOsRenderTopUsedDockApps = () => {
      const host = document.getElementById('nexus-os-dynamic-dock-apps');
      const divider = document.getElementById('nexus-os-dynamic-dock-divider');
      if (!host) return;
      const ids = nexusOsReadDesktopIds();
      const usage = nexusOsReadAppUsage();
      const hiddenDockIds = new Set(nexusOsReadHiddenDockIds());
      const builtinNames = new Set(['app store','nexus app store','nexus store','wallet','nexus wallet','offline center','my files','creator hub','settings','system settings','desktop overview','overview']);
      const builtinIds = new Set(['store','wallet','offline','files','hub','settings','overview']);
      const normalizedTitle = value => String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
      const picks = ids.map((id, order) => {
        const app = nexusOsFindApp(id);
        if (!app || hiddenDockIds.has(String(id)) || builtinIds.has(String(app.id).toLowerCase()) || builtinNames.has(normalizedTitle(app.title))) return null;
        const stat = usage[String(id)] || {};
        return { app, count: Math.max(0, Number(stat.count) || 0), lastOpened: Math.max(0, Number(stat.lastOpened) || 0), order };
      }).filter(item => item && item.count > 0)
        .sort((a,b) => b.count - a.count || b.lastOpened - a.lastOpened || a.order - b.order)
        .slice(0, 3);
      host.innerHTML = picks.map(({app,count}) => {
        const id = String(app.id);
        const icon = app.icon ? `<img src="${nexusOsEsc(app.icon)}" alt="" loading="lazy" decoding="async">` : `<i class="ph-fill ${nexusOsEsc(nexusOsIconName(app.iconClass))}"></i>`;
        return `<button data-click="nexusOsLaunchApp" data-arg="${nexusOsEsc(id)}" data-nexus-os-task="app--${nexusOsEsc(encodeURIComponent(id))}" class="nexus-os-dock-btn nexus-os-user-dock-app" title="${nexusOsEsc(app.title || 'App')} · opened ${count} ${count===1?'time':'times'}" aria-label="Open ${nexusOsEsc(app.title || 'app')}"><span class="nexus-os-dock-app-icon">${icon}</span></button>`;
      }).join('');
      host.classList.toggle('hidden', picks.length === 0);
      if (divider) divider.classList.toggle('hidden', picks.length === 0);
    };

    window.nexusOsRenderInstalledShortcuts = () => {
      const ids = nexusOsReadDesktopIds();
      const shortcuts = document.getElementById('nexus-os-installed-shortcuts');
      if (shortcuts) {
        const apps = ids.map(id => nexusOsFindApp(id)).filter(Boolean).slice(0, 24);
        shortcuts.innerHTML = apps.length ? `<div class="nexus-os-installed-apps-icons">${apps.map(app => {
          const icon = app.icon ? `<img src="${nexusOsEsc(app.icon)}" alt="" loading="lazy">` : `<i class="ph-fill ${nexusOsEsc(nexusOsIconName(app.iconClass))}"></i>`;
          return `<div class="relative group"><button data-click="nexusOsLaunchApp" data-arg="${nexusOsEsc(String(app.id))}" class="nexus-os-icon nexus-os-icon-only" title="${nexusOsEsc(app.title||'App')}" aria-label="Open ${nexusOsEsc(app.title||'app')}"><span class="nexus-os-icon-glyph">${icon}</span></button><button data-click="nexusOsAskUninstallApp" data-arg="${nexusOsEsc(String(app.id))}" class="absolute right-0 top-0 z-10 grid h-5 w-5 place-items-center rounded-full border border-white/15 bg-slate-950/90 text-[10px] text-slate-300 opacity-0 group-hover:opacity-100 focus:opacity-100" title="Uninstall app" aria-label="Uninstall ${nexusOsEsc(app.title||'app')}"><i class="ph-bold ph-x"></i></button></div>`;
        }).join('')}</div>` : '';
      }
      const startSection = document.getElementById('nexus-os-start-installed-section');
      const startItems = document.getElementById('nexus-os-start-installed-items');
      const startApps = ids.map(id => nexusOsFindApp(id)).filter(Boolean).slice(0, 60);
      if (startSection) startSection.classList.toggle('hidden', !startApps.length);
      if (startItems) startItems.innerHTML = startApps.map(app => {
        const searchName = `${app.title||'App'} ${app.developer||''}`.toLowerCase();
        const icon = app.icon ? `<img src="${nexusOsEsc(app.icon)}" alt="" class="w-8 h-8 rounded-lg object-cover">` : `<span class="grid h-8 w-8 place-items-center rounded-lg bg-cyan-300/10 text-cyan-100"><i class="ph-fill ${nexusOsEsc(nexusOsIconName(app.iconClass))}"></i></span>`;
        return `<button data-os-start-item="${nexusOsEsc(searchName)}" data-click="nexusOsLaunchApp" data-arg="${nexusOsEsc(String(app.id))}" class="flex items-center gap-2 p-2.5 rounded-xl text-left text-xs font-bold min-w-0"><span class="shrink-0">${icon}</span><span class="truncate">${nexusOsEsc(app.title||'App')}</span></button>`;
      }).join('');
      const search = document.getElementById('nexus-os-start-search');
      if (search) {
        const q = String(search.value || '').trim().toLowerCase();
        document.querySelectorAll('[data-os-start-item]').forEach(item => item.classList.toggle('hidden', !!q && !String(item.dataset.osStartItem||'').includes(q)));
      }
      const count = document.getElementById('nexus-os-store-pinned-count');
      if (count) count.textContent = `${ids.length} on desktop`;
      const filesInstalled = document.getElementById('nexus-os-files-installed');
      if (filesInstalled) filesInstalled.textContent = String(ids.length + 0);
      window.nexusOsRenderTopUsedDockApps?.();
    };

    window.nexusOsSetStoreFilter = (filter) => {
      nexusOsStoreFilter = ['all','games','tools','music','installed'].includes(String(filter)) ? String(filter) : 'all';
      window.nexusOsRenderStoreList();
    };

    window.nexusOsInstallDesktopApp = async (id) => {
      const app = nexusOsFindApp(id);
      if (!app || app.visibility === 'private' || app.isBroken) { window.showToast('App unavailable', 'This app cannot currently be installed to the desktop.', 'ph-warning-circle', 'amber'); return; }
      if (!nexusOsHasAppAccess(app)) { window.showToast('Purchase or access required', 'Open the app listing to purchase it or check its access requirements.', 'ph-lock-key', 'amber'); window.nexusOsOpenStoreDetails(id); return; }
      const build = nexusOsResolveBuild(app);
      if (!((build.type === 'code' && build.code) || (build.type === 'url' && nexusOsSafeWebUrl(build.url)))) { window.showToast('No launchable build', 'This listing does not have a supported public app build yet.', 'ph-warning-circle', 'amber'); return; }
      const key = String(app.id);
      const ids = nexusOsReadDesktopIds();
      if (ids.includes(key)) { window.showToast('Already on desktop', `${app.title} is already installed on your desktop.`, 'ph-desktop', 'cyan'); return; }
      if (ids.length >= 120) { window.showToast('Desktop is full', 'Remove a few desktop apps before adding more.', 'ph-warning-circle', 'amber'); return; }
      try {
        const wasInstalled = [...installedApps].some(value => String(value) === key);
        if (!installedApps.has(app.id)) {
          installedApps.add(app.id);
          localStorage.setItem('nexus_installed', JSON.stringify([...installedApps]));
        }
        if (!wasInstalled) {
          // Keep the Store's existing download accounting, but only for a first install on this browser.
          if (db) {
            try { void setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', String(app.id)), { downloads: increment(1) }, { merge: true }).catch(error => console.warn('Download count could not be updated:', error)); } catch (error) { console.warn('Download count could not be queued:', error); }
          }
          try { logActivity('INSTALL', app.title, 'Installed to Nexus OS desktop.'); } catch (_) {}
        }
        nexusOsWriteDesktopIds([key, ...ids]);
        if (!nexusOsReadDesktopIds().includes(key)) throw new Error('Local storage could not save this desktop shortcut.');
        window.nexusOsRenderInstalledShortcuts();
        window.nexusOsRenderStoreList();
        window.nexusOsRefreshDesktopWidgets();
        window.nexusOsRenderFiles?.();
        window.showToast('Added to desktop', `${app.title} is ready in your Nexus OS desktop and Start menu.`, 'ph-desktop', 'emerald');
      } catch (error) {
        console.error('Could not install desktop app:', error);
        window.showToast('Could not install', 'The app could not be saved to this browser. Check local storage space and try again.', 'ph-warning-circle', 'amber');
      }
    };

    window.nexusOsAskUninstallApp = (id) => {
      const app = nexusOsFindApp(id);
      if (!app) { window.showToast('App not found', 'This app is no longer present in the current catalogue.', 'ph-warning-circle', 'amber'); return; }
      nexusOsPendingUninstallId = String(id);
      const modal = document.getElementById('nexus-os-uninstall-confirm');
      const title = document.getElementById('nexus-os-uninstall-title');
      const detail = document.getElementById('nexus-os-uninstall-detail');
      if (!modal || !title || !detail) {
        if (window.confirm(`Uninstall ${app.title || 'this app'} from this device? Your purchase ownership will be kept.`)) window.nexusOsRemoveDesktopApp(id);
        return;
      }
      title.textContent = `Uninstall ${String(app.title || 'this app')}?`;
      detail.textContent = 'This removes the app from this browser’s installed list, desktop shortcuts, and automatic taskbar suggestions. Your paid ownership, account data, and saved backups are not deleted.';
      modal.classList.remove('hidden');
      setTimeout(() => document.getElementById('nexus-os-uninstall-cancel')?.focus(), 10);
    };
    window.nexusOsCancelUninstallApp = () => {
      nexusOsPendingUninstallId = null;
      document.getElementById('nexus-os-uninstall-confirm')?.classList.add('hidden');
    };
    window.nexusOsConfirmUninstallApp = () => {
      const id = nexusOsPendingUninstallId;
      if (id == null) return window.nexusOsCancelUninstallApp();
      nexusOsPendingUninstallId = null;
      document.getElementById('nexus-os-uninstall-confirm')?.classList.add('hidden');
      window.nexusOsRemoveDesktopApp(id);
    };
    window.nexusOsRemoveDesktopApp = (id) => {
      const app = nexusOsFindApp(id);
      const key = String(id);
      nexusOsWriteDesktopIds(nexusOsReadDesktopIds().filter(value => value !== key));
      nexusOsWriteHiddenDockIds(nexusOsReadHiddenDockIds().filter(value => value !== key));
      try {
        if (installedApps && typeof installedApps[Symbol.iterator] === 'function') {
          for (const value of [...installedApps]) if (String(value) === key) installedApps.delete(value);
          localStorage.setItem('nexus_installed', JSON.stringify([...installedApps]));
        }
      } catch (error) { console.warn('Could not update local installed-app list:', error); }
      const usage = nexusOsReadAppUsage(); delete usage[key];
      try { localStorage.setItem(NEXUS_OS_APP_USAGE_KEY, JSON.stringify(usage)); } catch (_) {}
      window.nexusOsRenderInstalledShortcuts();
      window.nexusOsRenderStoreList();
      window.nexusOsRefreshDesktopWidgets();
      window.nexusOsRenderFiles?.();
      window.nexusOsRenderTopUsedDockApps?.();
      window.showToast('App uninstalled', `${app?.title || 'App'} was removed from this browser and desktop. Purchase ownership and saved backups remain intact.`, 'ph-trash', 'cyan');
    };

    window.nexusOsLaunchAppInFullViewer = (id) => {
      const app = nexusOsFindApp(id);
      if (!app || !nexusOsHasAppAccess(app)) { window.showToast('Access required', 'Open the app listing to obtain access first.', 'ph-lock-key', 'amber'); if (app) window.nexusOsOpenStoreDetails(id); return; }
      window.nexusOsCloseShell();
      window.runApp(app.id);
    };

    window.nexusOsRenderStoreList = () => {
      const list = document.getElementById('nexus-os-store-list'); if (!list) return;
      const search = String(document.getElementById('nexus-os-store-search')?.value || '').trim().toLowerCase();
      const desktopIds = new Set(nexusOsReadDesktopIds());
      const mainInstalledIds = new Set([...(installedApps || [])].map(value => String(value)));
      const publicApps = (window.apps || []).filter(a => a && a.title && a.developer && a.visibility !== 'private' && a.releaseStatus !== 'betaOnly' && a.releaseTrack !== 'beta');
      const unique = new Map();
      publicApps.forEach(app => {
        const key = String(app.id);
        const old = unique.get(key);
        if (!old || ((!old.code && !old.appUrl && old.__cachedMetadataOnly) && (app.code || app.appUrl || !app.__cachedMetadataOnly))) unique.set(key, app);
      });
      // Bring installed apps into this view even if the live Store hasn't hydrated their rows yet.
      for (const id of new Set([...desktopIds, ...mainInstalledIds])) {
        if (!unique.has(id)) {
          const fallback = nexusOsFindApp(id);
          if (fallback && fallback.visibility !== 'private' && fallback.releaseTrack !== 'beta' && fallback.releaseStatus !== 'betaOnly' && fallback.title && fallback.developer) unique.set(id, fallback);
        }
      }
      let apps = [...unique.values()];
      apps = apps.filter(a => !search || `${a.title} ${a.developer} ${a.category||''} ${a.description||''}`.toLowerCase().includes(search));
      if (nexusOsStoreFilter === 'installed') apps = apps.filter(a => desktopIds.has(String(a.id)) || mainInstalledIds.has(String(a.id)));
      else if (nexusOsStoreFilter === 'games') apps = apps.filter(a => /game|arcade|racing|action|puzzle|platform|simulation|sport|adventure|runner/i.test(`${a.category||''} ${a.title||''}`));
      else if (nexusOsStoreFilter === 'music') apps = apps.filter(a => /music|audio|song|sound|player|radio|beat/i.test(`${a.category||''} ${a.title||''} ${a.description||''}`));
      else if (nexusOsStoreFilter === 'tools') apps = apps.filter(a => !/game|arcade|racing|action|puzzle|platform|simulation|sport|adventure|runner|music|audio|song|sound|radio|beat/i.test(`${a.category||''} ${a.title||''} ${a.description||''}`));
      apps.sort((a,b) => ((desktopIds.has(String(b.id)) ? 2 : 0) + (mainInstalledIds.has(String(b.id)) ? 1 : 0)) - ((desktopIds.has(String(a.id)) ? 2 : 0) + (mainInstalledIds.has(String(a.id)) ? 1 : 0)) || (Number(b.downloads)||0) - (Number(a.downloads)||0) || String(a.title).localeCompare(String(b.title)));
      const labels = { all: 'All apps', games: 'Games', tools: 'Tools & productivity', music: 'Music & audio', installed: 'Installed apps' };
      const heading = document.getElementById('nexus-os-store-heading'); if (heading) heading.textContent = labels[nexusOsStoreFilter] || 'All apps';
      const resultCount = document.getElementById('nexus-os-store-results-count'); if (resultCount) resultCount.textContent = `${apps.length.toLocaleString()} ${apps.length === 1 ? 'app' : 'apps'}`;
      document.querySelectorAll('#nexus-os-store-filters [data-click="nexusOsSetStoreFilter"]').forEach(btn => btn.classList.toggle('is-active', btn.dataset.arg === nexusOsStoreFilter));
      const pinnedCount = document.getElementById('nexus-os-store-pinned-count'); if (pinnedCount) pinnedCount.textContent = `${desktopIds.size} on desktop`;
      list.innerHTML = apps.length ? apps.slice(0, 80).map(app => {
        const key = String(app.id);
        const icon = app.icon ? `<img src="${nexusOsEsc(app.icon)}" alt="" loading="lazy" decoding="async">` : `<i class="ph-fill ${nexusOsEsc(nexusOsIconName(app.iconClass))}"></i>`;
        const isPinned = desktopIds.has(key);
        const isInstalledInStore = mainInstalledIds.has(key);
        const build = nexusOsResolveBuild(app);
        const hasBuild = !app.isBroken && ((build.type === 'code' && !!build.code) || (build.type === 'url' && !!nexusOsSafeWebUrl(build.url)));
        const hasAccess = nexusOsHasAppAccess(app);
        const priceHtml = Number(app.price||0) > 0 ? `<span class="nexus-os-store-chip text-amber-200"><i class="ph-fill ph-coin"></i>${Number(app.price).toLocaleString()}</span>` : `<span class="nexus-os-store-chip text-emerald-200"><i class="ph-fill ph-check-circle"></i>Free</span>`;
        const installedState = isPinned ? `<span class="nexus-os-store-chip text-cyan-200"><i class="ph-fill ph-desktop"></i>On desktop</span>` : isInstalledInStore ? `<span class="nexus-os-store-chip text-emerald-200"><i class="ph-fill ph-check-circle"></i>Installed · add shortcut</span>` : `<span class="nexus-os-store-chip">Not installed</span>`;
        let actionButtons = '';
        if (isPinned) {
          actionButtons = `<button data-click="nexusOsLaunchApp" data-arg="${nexusOsEsc(key)}" class="nexus-os-store-action primary flex-1"><i class="ph-fill ph-play"></i> Launch</button><button data-click="nexusOsAskUninstallApp" data-arg="${nexusOsEsc(key)}" class="nexus-os-store-action" title="Uninstall this app from this device"><i class="ph-bold ph-trash"></i> Uninstall</button>`;
        } else if (!hasAccess) {
          actionButtons = `<button data-click="nexusOsOpenStoreDetails" data-arg="${nexusOsEsc(key)}" class="nexus-os-store-action flex-1"><i class="ph-bold ph-info"></i> Details</button><button data-click="nexusOsOpenStoreDetails" data-arg="${nexusOsEsc(key)}" class="nexus-os-store-action primary flex-1"><i class="ph-fill ph-lock-key"></i> Get access</button>`;
        } else if (hasBuild) {
          actionButtons = `<button data-click="nexusOsOpenStoreDetails" data-arg="${nexusOsEsc(key)}" class="nexus-os-store-action"><i class="ph-bold ph-info"></i> Details</button><button data-click="nexusOsInstallDesktopApp" data-arg="${nexusOsEsc(key)}" class="nexus-os-store-action primary flex-1"><i class="ph-fill ph-desktop"></i> Install to desktop</button>`;
        } else {
          actionButtons = `<button data-click="nexusOsOpenStoreDetails" data-arg="${nexusOsEsc(key)}" class="nexus-os-store-action flex-1"><i class="ph-bold ph-info"></i> View listing</button><span class="text-[9px] text-slate-500 self-center"><i class="ph-fill ph-hourglass mr-1"></i>No launchable build</span>`;
        }
        return `<article class="nexus-os-store-card" data-nexus-os-app-id="${nexusOsEsc(key)}"><div class="nexus-os-store-card-head"><div class="nexus-os-store-icon">${icon}</div><div class="nexus-os-store-card-copy"><h4 class="text-sm font-black leading-snug truncate">${nexusOsEsc(app.title)}</h4><p class="text-[10px] text-slate-400 truncate mt-1">by ${nexusOsEsc(app.developer)}</p><div class="nexus-os-store-card-meta"><span class="nexus-os-store-chip">${nexusOsEsc(app.category||'Other')}</span>${priceHtml}</div></div></div><p class="nexus-os-store-card-description nexus-os-store-description text-[11px] leading-relaxed text-slate-400">${nexusOsEsc(app.description || 'Open the listing to learn more about this app.')}</p><div class="nexus-os-store-card-status">${installedState}<span class="nexus-os-store-chip"><i class="ph-fill ${build.type==='url'?'ph-globe':'ph-code'}"></i>${build.type==='url'?'Web app':'HTML app'}</span></div><div class="nexus-os-store-card-actions">${actionButtons}</div></article>`;
      }).join('') : `<div class="rounded-2xl border border-dashed border-white/10 bg-white/[.02] p-7 text-center sm:col-span-2"><div class="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-cyan-300/10 text-cyan-100 text-2xl"><i class="ph-fill ${nexusOsStoreFilter==='installed'?'ph-desktop':'ph-magnifying-glass'}"></i></div><p class="text-sm font-black mt-3">${nexusOsStoreFilter==='installed'?'No installed apps yet':'No apps found'}</p><p class="text-xs leading-relaxed text-slate-500 mt-1">${nexusOsStoreFilter==='installed'?'Apps installed in the Store or added to your desktop will appear here.':'Try another search or choose a different category.'}</p><button data-click="nexusOsSetStoreFilter" data-arg="all" class="nexus-os-store-action primary mt-4">Browse all apps</button></div>`;
    };
    window.nexusOsOpenStoreDetails = (id) => { window.nexusOsCloseShell(); window.navigate('details', id); };
    window.nexusOsLaunchApp = (id) => {
      const app = nexusOsFindApp(id);
      if (!app) { window.showToast('App unavailable', 'This app is not present in the current catalogue. Refresh the public catalogue when online.', 'ph-warning-circle', 'amber'); return; }
      if (!nexusOsHasAppAccess(app)) { window.showToast('Access required', 'Open the app listing to purchase or obtain access before launching it.', 'ph-lock-key', 'amber'); window.nexusOsOpenStoreDetails(id); return; }
      const build = nexusOsResolveBuild(app);
      if (!navigator.onLine && (build.type === 'url' || build.url)) { window.showToast('Internet required', 'This external app needs an internet connection.', 'ph-wifi-slash', 'amber'); return; }
      if (app.isBroken || !((build.type === 'code' && build.code) || (build.type === 'url' && nexusOsSafeWebUrl(build.url)))) { window.showToast('App unavailable', 'This app does not have a supported public build to launch.', 'ph-warning-circle', 'amber'); window.nexusOsOpenStoreDetails(id); return; }
      document.getElementById('nexus-os-start-menu')?.classList.add('hidden');
      if (build.type === 'url' && build.url) nexusOsWarmAppOrigin(build.url);
      window.nexusOsTrackAppUse?.(app);
      window.nexusOsOpenWindow(`app--${encodeURIComponent(String(app.id))}`);
    };

    window.nexusOsRenderOffline = async () => {
      const panel = document.getElementById('nexus-os-offline-content'); if (!panel) return;
      const online = navigator.onLine;
      let cached = null; try { cached = await nexusReadOfflineSnapshot('uploaded_apps'); } catch (_) {}
      const savedApps = Array.isArray(cached?.data) ? cached.data.filter(a => a && a.visibility !== 'private' && a.releaseTrack !== 'beta' && a.releaseStatus !== 'betaOnly') : [];
      const fastApps = nexusReadFastCatalog();
      let storageUsage = 'Not available';
      try { const e = await navigator.storage?.estimate?.(); if (e) storageUsage = nexusFormatBytes(e.usage || 0); } catch (_) {}
      let cacheTime = cached?.updatedAt || 0;
      try { cacheTime = Math.max(cacheTime, Number(JSON.parse(localStorage.getItem(NEXUS_CACHE_META_KEY)||'{}').updatedAt)||0); } catch (_) {}
      const hasBuild = a => {
        if (a.payloadType === 'url' || a.appUrl) return { label:'Internet required', cls:'text-amber-200 bg-amber-300/10 border-amber-300/15', icon:'ph-wifi-high' };
        const history = Array.isArray(a.versionHistory) ? a.versionHistory.filter(v => v && v.releaseTrack !== 'beta') : [];
        if ((a.payloadType === 'code' && a.code) || history.some(v => v.payloadType === 'code' && v.code)) return { label:'HTML cached · remote assets may need internet', cls:'text-emerald-200 bg-emerald-300/10 border-emerald-300/15', icon:'ph-check-circle' };
        return { label:'Listing cached · build not confirmed', cls:'text-slate-300 bg-white/5 border-white/10', icon:'ph-info' };
      };
      const lastText = cacheTime ? new Date(cacheTime).toLocaleString() : 'Not cached yet';
      const cacheToggleText = nexusOfflineCacheEnabled ? 'Pause local caching' : 'Enable local caching';
      panel.innerHTML = `<div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3"><div><p class="text-[10px] uppercase tracking-[.2em] font-black text-emerald-200">Connectivity & cache</p><h3 class="text-2xl font-black mt-1">Offline Center</h3><p class="text-xs text-slate-400 mt-1">A local-first view of what's saved, what needs internet, and when the public catalog was last cached.</p></div><span class="inline-flex items-center gap-2 self-start rounded-full border px-3 py-1.5 text-[10px] font-black ${online?'border-emerald-300/20 bg-emerald-300/10 text-emerald-200':'border-amber-300/20 bg-amber-300/10 text-amber-100'}"><span class="w-1.5 h-1.5 rounded-full ${online?'bg-emerald-300':'bg-amber-300'}"></span>${online?'ONLINE':'OFFLINE'}</span></div><div class="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-4"><div class="nexus-os-mini-stat"><div class="text-[10px] text-slate-400">Full public cache</div><div class="text-2xl font-black mt-1">${savedApps.length.toLocaleString()}</div><div class="text-[9px] text-slate-500 mt-1">app records</div></div><div class="nexus-os-mini-stat"><div class="text-[10px] text-slate-400">Quick catalogue</div><div class="text-2xl font-black mt-1">${fastApps.length.toLocaleString()}</div><div class="text-[9px] text-slate-500 mt-1">metadata rows</div></div><div class="nexus-os-mini-stat col-span-2 sm:col-span-1"><div class="text-[10px] text-slate-400">Browser storage</div><div class="text-2xl font-black mt-1">${storageUsage}</div><div class="text-[9px] text-slate-500 mt-1">origin estimate</div></div></div><div class="rounded-xl border border-white/10 bg-white/[.025] p-3 mt-3"><p class="text-[10px] text-slate-400">Last public catalog cache</p><p class="text-xs font-bold mt-1">${nexusOsEsc(lastText)}</p><p class="text-[10px] text-slate-500 mt-1">The first visit needs internet. Embedded HTML may work offline when cached, but external images, APIs, fonts, or game servers can still require internet.</p></div><div class="flex flex-wrap gap-2 mt-3"><button data-click="nexusOsRefreshOffline" ${online?'':'disabled'} class="nexus-os-action nexus-os-action-primary ${online?'':'opacity-40 cursor-not-allowed'}"><i class="ph-bold ph-arrows-clockwise"></i> Refresh public cache</button><button data-click="nexusOsToggleOfflineCache" class="nexus-os-action"><i class="ph-fill ph-hard-drives"></i> ${cacheToggleText}</button><button data-click="nexusOsClearOffline" class="nexus-os-action"><i class="ph-bold ph-trash"></i> Clear cache</button><button data-click="nexusOsOpenStorage" class="nexus-os-action">Storage Manager</button></div><div class="mt-5"><div class="flex items-center justify-between gap-2 mb-2"><h4 class="font-black text-sm">Cached app readiness</h4><span class="text-[10px] text-slate-500">${Math.min(savedApps.length,16)} of ${savedApps.length}</span></div>${savedApps.length ? `<div class="space-y-2">${savedApps.slice(0,16).map(a=>{const state=hasBuild(a);return `<article class="flex items-center gap-3 rounded-xl border border-white/8 p-3"><div class="w-9 h-9 rounded-xl bg-white/5 text-cyan-100 grid place-items-center shrink-0">${a.icon?`<img src="${nexusOsEsc(a.icon)}" alt="" class="w-full h-full object-cover rounded-xl">`:`<i class="${nexusOsEsc(a.iconClass||'ph-app-window')}"></i>`}</div><div class="flex-1 min-w-0"><p class="text-xs font-bold truncate">${nexusOsEsc(a.title||'Untitled app')}</p><p class="text-[10px] text-slate-500 truncate mt-0.5">${nexusOsEsc(a.developer||'Developer')}</p><span class="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[9px] mt-2 ${state.cls}"><i class="ph-fill ${state.icon}"></i>${state.label}</span></div></article>`}).join('')}</div>`:`<div class="rounded-xl border border-dashed border-white/10 p-5 text-center"><i class="ph ph-wifi-slash text-2xl text-slate-600"></i><p class="text-xs text-slate-400 mt-2">No full catalog snapshot saved yet.</p><p class="text-[10px] text-slate-600 mt-1">Connect to the internet and choose “Refresh public cache” once.</p></div>`}</div>`;
    };
    window.nexusOsRefreshOffline = async () => {
      if (!navigator.onLine) { window.showToast('No connection', 'The local cache remains available, but fresh data needs internet.', 'ph-wifi-slash', 'amber'); return; }
      if (!db) { window.showToast('Store database unavailable', 'Could not connect to the catalogue. Existing cached data was left unchanged.', 'ph-warning-circle', 'amber'); return; }
      const btn = document.querySelector('[data-click="nexusOsRefreshOffline"]'); if (btn) { btn.disabled = true; btn.textContent = 'Refreshing…'; }
      try {
        // Force one catalogue refresh only when the user requests it; no polling is added.
        const refreshed = await window.nexusRefreshPublicCatalogue?.(true);
        if (refreshed === null || refreshed === undefined) throw new Error('The catalogue could not be refreshed.');
        const safe = (window.apps || []).filter(a => a && a.__storeDoc && a.visibility !== 'private' && a.releaseTrack !== 'beta');
        window.showToast('Offline cache updated', `Saved ${safe.length} public app records to this device.${refreshed === false ? ' The catalogue cache was already current.' : ''}`, 'ph-check-circle', 'emerald');
      } catch (error) {
        console.warn('Manual offline catalogue refresh failed:', error);
        window.showToast('Refresh failed', 'The previous local cache was kept. Check the connection and Firestore read permissions.', 'ph-warning-circle', 'amber');
      } finally { window.nexusOsRenderOffline(); window.nexusOsRefreshDesktopWidgets(); }
    };
    window.nexusOsRenderFiles = () => {
      const installedEl = document.getElementById('nexus-os-files-installed'); if (installedEl) { try { installedEl.textContent = JSON.parse(localStorage.getItem('nexus_installed')||'[]').length.toLocaleString(); } catch (_) { installedEl.textContent = '0'; } }
      const localEl = document.getElementById('nexus-os-files-local'); if (localEl) { let bytes=0; try { for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i)||''; if(k.startsWith('nexus_')||k.startsWith('nexus-')) bytes+=2*(k.length+String(localStorage.getItem(k)||'').length); } } catch (_) {} localEl.textContent = nexusFormatBytes(bytes); }
    };
    window.nexusOsRefreshDesktopWidgets = () => {
      const user = currentUser ? systemUsers.find(u => u.uid === currentUser.uid) : null;
      const name = user?.customDisplayName || currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Explorer';
      const nameEl = document.getElementById('nexus-os-user-name'); if (nameEl) nameEl.textContent = name;
      const startUser = document.getElementById('nexus-os-start-user'); if (startUser) startUser.textContent = currentUser?.email || 'Local desktop';
      const balanceEl = document.getElementById('nexus-os-wallet-balance'); if (balanceEl) balanceEl.textContent = user ? Math.max(0,Number(user.balance)||0).toLocaleString() : 'Sign in';
      const countEl = document.getElementById('nexus-os-app-count'); if (countEl) countEl.textContent = (window.apps||[]).filter(a=>a && a.visibility!=='private' && a.releaseTrack!=='beta').length.toLocaleString();
      const cacheEl = document.getElementById('nexus-os-cache-count'); if (cacheEl) { const count=nexusReadFastCatalog().length; cacheEl.textContent = count ? `${count} saved` : 'Not saved'; }
      const updatedEl = document.getElementById('nexus-os-cache-updated'); if (updatedEl) { let t=0; try {t=Number(JSON.parse(localStorage.getItem(NEXUS_CACHE_META_KEY)||'{}').updatedAt)||0;}catch(_){} updatedEl.textContent=t?`Updated ${new Date(t).toLocaleDateString()}`:'Public listings cache locally'; }
      const onlinePill = document.getElementById('nexus-os-online-pill');
      const connTitle = document.getElementById('nexus-os-connection-title'); const connDesc = document.getElementById('nexus-os-connection-desc'); const connIcon = document.getElementById('nexus-os-connection-icon');
      if (onlinePill) { onlinePill.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${navigator.onLine?'bg-emerald-300':'bg-amber-300'}"></span><span>${navigator.onLine?'Online':'Offline'}</span>`; onlinePill.className=`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold ${navigator.onLine?'border-emerald-400/20 bg-emerald-400/10 text-emerald-200':'border-amber-400/20 bg-amber-400/10 text-amber-100'}`; }
      if (connTitle) connTitle.textContent = navigator.onLine ? 'You’re connected' : 'Offline mode is active';
      if (connDesc) connDesc.textContent = navigator.onLine ? 'Fresh data can load on request while public catalogue snapshots stay on this device.' : 'Showing locally saved information. Purchasing, sending coins, and remote apps need a connection.';
      if (connIcon) { connIcon.className=`w-11 h-11 rounded-2xl grid place-items-center ${navigator.onLine?'bg-emerald-400/10 text-emerald-200':'bg-amber-400/10 text-amber-200'}`; connIcon.innerHTML=`<i class="ph-fill ${navigator.onLine?'ph-wifi-high':'ph-wifi-slash'} text-2xl"></i>`; }
      const greeting = document.getElementById('nexus-os-greeting-time'); if (greeting) {const h=new Date().getHours();greeting.textContent=h<12?'GOOD MORNING':h<18?'GOOD AFTERNOON':'GOOD EVENING';}
      if (document.getElementById('nexus-os-window-wallet')) window.nexusOsRenderWallet();
      if (document.getElementById('nexus-os-window-offline')) window.nexusOsRenderOffline();
      if (document.getElementById('nexus-os-window-store')) window.nexusOsRenderStoreList();
      if (document.getElementById('nexus-os-window-files')) window.nexusOsRenderFiles();
      if (document.getElementById('nexus-os-window-overview')) {
        const pill = document.getElementById('nexus-os-overview-online'); if (pill) pill.textContent = navigator.onLine ? 'ONLINE' : 'OFFLINE';
      }
      window.nexusOsRenderInstalledShortcuts?.();
      window.nexusOsRenderTopUsedDockApps?.();
    };
    window.nexusOsUpdateClock = () => {
      const now = new Date(); const t = now.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}); const d=now.toLocaleDateString([], {weekday:'short',month:'short',day:'numeric'});
      const a=document.getElementById('nexus-os-clock'); if(a)a.textContent=t; const b=document.getElementById('nexus-os-dock-clock');if(b)b.textContent=t;const c=document.getElementById('nexus-os-dock-date');if(c)c.textContent=d;
    };
    let nexusOsGameChromeTimer = null;
    const nexusOsShowGameChrome = () => {
      const shell = document.getElementById('nexus-os-shell');
      if (!shell?.classList.contains('nexus-os-game-mode')) return;
      if (nexusOsGameChromeTimer) clearTimeout(nexusOsGameChromeTimer);
      shell.classList.add('nexus-os-game-controls-visible');
    };
    const nexusOsScheduleGameChromeHide = () => {
      const shell = document.getElementById('nexus-os-shell');
      if (!shell?.classList.contains('nexus-os-game-mode')) return;
      if (nexusOsGameChromeTimer) clearTimeout(nexusOsGameChromeTimer);
      nexusOsGameChromeTimer = setTimeout(() => {
        const currentShell = document.getElementById('nexus-os-shell');
        if (currentShell?.classList.contains('nexus-os-game-mode')) currentShell.classList.remove('nexus-os-game-controls-visible');
      }, 950);
    };
    const nexusOsGameEdge = document.getElementById('nexus-os-game-edge-reveal');
    nexusOsGameEdge?.addEventListener('pointerenter', nexusOsShowGameChrome);
    nexusOsGameEdge?.addEventListener('pointermove', nexusOsShowGameChrome);
    const nexusOsDock = document.querySelector('#nexus-os-shell > nav');
    nexusOsDock?.addEventListener('pointerenter', nexusOsShowGameChrome);
    nexusOsDock?.addEventListener('pointerleave', nexusOsScheduleGameChromeHide);
    document.getElementById('nexus-os-shell')?.addEventListener('pointermove', (event) => {
      const shell = document.getElementById('nexus-os-shell');
      if (!shell?.classList.contains('nexus-os-game-mode')) return;
      if (event.clientY >= window.innerHeight - 44) nexusOsShowGameChrome();
      else if (!event.target.closest('#nexus-os-game-edge-reveal, #nexus-os-shell > nav')) nexusOsScheduleGameChromeHide();
    });
    document.addEventListener('pointerdown', (event) => {
      const titlebar = event.target.closest('[data-nexus-os-titlebar]');
      const win = titlebar?.closest('[data-nexus-os-window]');
      if (!win) { const maybeWin = event.target.closest('[data-nexus-os-window]'); if (maybeWin) window.nexusOsFocusWindow(maybeWin.id); return; }
      if (event.target.closest('button')) { window.nexusOsFocusWindow(win.id); return; }
      window.nexusOsFocusWindow(win.id);
      if (win.dataset.maximized === 'true') return;
      const rect=win.getBoundingClientRect(); nexusOsDragState={id:win.id,pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,left:rect.left,top:rect.top};
      try { titlebar.setPointerCapture(event.pointerId); } catch (_) {}
    });
    document.addEventListener('pointermove', (event) => {
      if (!nexusOsDragState || event.pointerId !== nexusOsDragState.pointerId) return;
      const win=document.getElementById(nexusOsDragState.id); if(!win)return;
      const layer=document.getElementById('nexus-os-window-layer'); const rect=layer.getBoundingClientRect();
      const left=Math.max(0,Math.min(rect.width-win.offsetWidth,nexusOsDragState.left+event.clientX-nexusOsDragState.startX));
      const top=Math.max(0,Math.min(rect.height-60,nexusOsDragState.top-rect.top+event.clientY-nexusOsDragState.startY));
      win.style.left=`${left}px`; win.style.top=`${top}px`;
    });
    document.addEventListener('pointerup', (event) => { if(nexusOsDragState && event.pointerId===nexusOsDragState.pointerId) nexusOsDragState=null; });
    // Nexus OS contextual menus: app icons, Store cards, taskbar icons, app windows, and empty desktop.
    const nexusOsContextActionButton = (label, icon, action, arg = '', danger = false) =>
      `<button type="button" role="menuitem" data-click="nexusOsContextAction" data-arg="${nexusOsEsc(action)}" data-arg2="${nexusOsEsc(arg)}" class="nexus-os-context-item${danger ? ' is-danger' : ''}"><i class="ph-fill ${nexusOsEsc(icon)}"></i><span>${nexusOsEsc(label)}</span></button>`;
    window.nexusOsShowContextMenu = (x, y, items) => {
      const menu = document.getElementById('nexus-os-context-menu');
      if (!menu) return;
      menu.innerHTML = items.map(item => item.separator ? '<div class="nexus-os-context-separator" role="separator"></div>' : nexusOsContextActionButton(item.label, item.icon || 'ph-arrow-right', item.action, item.arg || '', !!item.danger)).join('');
      menu.classList.remove('hidden');
      menu.style.left = '0px'; menu.style.top = '0px';
      const rect = menu.getBoundingClientRect();
      const pad = 8;
      menu.style.left = `${Math.max(pad, Math.min(Number(x) || pad, window.innerWidth - rect.width - pad))}px`;
      menu.style.top = `${Math.max(pad, Math.min(Number(y) || pad, window.innerHeight - rect.height - pad))}px`;
      menu.querySelector('[role="menuitem"]')?.focus({ preventScroll: true });
    };
    window.nexusOsCloseContextMenu = () => document.getElementById('nexus-os-context-menu')?.classList.add('hidden');
    window.nexusOsRunContextAction = (action, arg) => {
      window.nexusOsCloseContextMenu();
      const key = String(arg || '');
      if (action === 'open-app') window.nexusOsOpenWindow(key);
      else if (action === 'launch-app') window.nexusOsLaunchApp(key);
      else if (action === 'show-details') window.nexusOsOpenStoreDetails(key);
      else if (action === 'install-app') window.nexusOsInstallDesktopApp(key);
      else if (action === 'uninstall-app') window.nexusOsAskUninstallApp(key);
      else if (action === 'toggle-taskbar') {
        const hidden = new Set(nexusOsReadHiddenDockIds());
        const isHidden = hidden.has(key);
        if (isHidden) hidden.delete(key); else hidden.add(key);
        nexusOsWriteHiddenDockIds([...hidden]);
        window.nexusOsRenderTopUsedDockApps?.();
        window.showToast(isHidden ? 'Taskbar app enabled' : 'Taskbar app hidden', isHidden ? 'This app can appear in your automatic top-used taskbar icons again.' : 'This app will no longer appear among the automatic top-used taskbar icons.', 'ph-dock', 'cyan');
      } else if (action === 'open-store') window.nexusOsOpenWindow('store');
      else if (action === 'open-overview') window.nexusOsOpenWindow('overview');
      else if (action === 'open-settings') window.nexusOsOpenWindow('settings');
      else if (action === 'refresh-desktop') {
        window.nexusOsRenderInstalledShortcuts?.(); window.nexusOsRenderTopUsedDockApps?.(); window.nexusOsRefreshDesktopWidgets?.();
        window.showToast('Desktop refreshed', 'Your local desktop shortcuts and taskbar were refreshed.', 'ph-arrows-clockwise', 'cyan');
      } else if (action === 'minimize-all') {
        document.querySelectorAll('#nexus-os-window-layer [data-nexus-os-window]').forEach(win => { if (win.dataset.nexusOsGame !== 'true') win.style.display = 'none'; });
        window.nexusOsRenderTaskbar?.(); window.nexusOsUpdateGameMode?.();
      } else if (action === 'window-minimize') window.nexusOsMinimizeWindow(key);
      else if (action === 'window-maximize') window.nexusOsToggleMaximizeWindow(key);
      else if (action === 'window-close') window.nexusOsCloseWindow(key);
      else if (action === 'window-toggle') {
        const win = document.getElementById(`nexus-os-window-${key}`);
        if (win && win.style.display !== 'none') window.nexusOsMinimizeWindow(win.id);
        else window.nexusOsOpenWindow(key);
      }
    };

    document.addEventListener('contextmenu', (event) => {
      const shell = document.getElementById('nexus-os-shell');
      if (!shell || shell.classList.contains('hidden')) return;
      const target = event.target instanceof Element ? event.target : event.target?.parentElement;
      if (!target || target.closest('#nexus-os-context-menu')) return;
      // Keep browser/game right-click controls inside embedded apps working as intended.
      if (target.closest('iframe, input, textarea, select, [contenteditable="true"]')) return;
      let items = null;
      const installedCell = target.closest('#nexus-os-installed-shortcuts .relative.group');
      const installedIcon = target.closest('#nexus-os-installed-shortcuts [data-click="nexusOsLaunchApp"], #nexus-os-start-installed-items [data-click="nexusOsLaunchApp"]') || installedCell?.querySelector('[data-click="nexusOsLaunchApp"]');
      const storeCard = target.closest('#nexus-os-store-list [data-nexus-os-app-id]');
      const dynamicTask = target.closest('#nexus-os-dynamic-dock-apps [data-nexus-os-task^="app--"]');
      const staticTask = target.closest('#nexus-os-shell > nav .nexus-os-dock-btn[data-nexus-os-task]');
      const desktopBuiltin = target.closest('#nexus-os-desktop-shortcuts > button[data-click="nexusOsOpenWindow"]');
      const appWindow = target.closest('#nexus-os-window-layer [data-nexus-os-window]');
      const dock = target.closest('#nexus-os-shell > nav');
      const appId = installedIcon?.dataset.arg || storeCard?.dataset.nexusOsAppId || dynamicTask?.dataset.arg || '';
      const isInstalledShortcut = !!installedIcon && !!appId;
      const isOnDesktop = !!appId && nexusOsReadDesktopIds().includes(String(appId));
      const isStoreInstalled = !!appId && [...(installedApps || [])].some(value => String(value) === String(appId));
      const hiddenDock = !!appId && nexusOsReadHiddenDockIds().includes(String(appId));

      if (installedIcon) {
        items = [
          {label:'Open app',icon:'ph-arrow-square-out',action:'launch-app',arg:appId},
          {label:'View Store listing',icon:'ph-storefront',action:'show-details',arg:appId},
          {separator:true},
          {label:hiddenDock?'Allow on taskbar':'Hide from taskbar',icon:'ph-dock',action:'toggle-taskbar',arg:appId},
          {separator:true},
          {label:'Uninstall…',icon:'ph-trash',action:'uninstall-app',arg:appId,danger:true}
        ];
      } else if (storeCard) {
        items = [
          {label:'Open app',icon:'ph-play',action:'launch-app',arg:appId},
          {label:'View details',icon:'ph-info',action:'show-details',arg:appId},
          {separator:true},
          ...(isOnDesktop ? [{label:'Uninstall from this device…',icon:'ph-trash',action:'uninstall-app',arg:appId,danger:true}] : [{label:'Install to desktop',icon:'ph-desktop',action:'install-app',arg:appId}]),
          ...(isStoreInstalled && !isOnDesktop ? [{label:'Uninstall from this device…',icon:'ph-trash',action:'uninstall-app',arg:appId,danger:true}] : [])
        ];
      } else if (dynamicTask) {
        const id = appId || dynamicTask.dataset.arg || '';
        const type = `app--${encodeURIComponent(id)}`;
        const win = document.getElementById(`nexus-os-window-${type}`);
        items = [
          {label:win && win.style.display !== 'none'?'Focus app':'Open app',icon:'ph-arrow-square-out',action:'launch-app',arg:id},
          ...(win ? [{label:'Close app window',icon:'ph-x',action:'window-close',arg:win.id}] : []),
          {separator:true},
          {label:hiddenDock?'Allow on taskbar':'Hide from taskbar',icon:'ph-dock',action:'toggle-taskbar',arg:id}
        ];
      } else if (staticTask || desktopBuiltin) {
        const type = (staticTask || desktopBuiltin).dataset.arg || (staticTask || desktopBuiltin).dataset.nexusOsTask || 'store';
        const win = document.getElementById(`nexus-os-window-${type}`);
        items = [
          {label:'Open',icon:'ph-arrow-square-out',action:'open-app',arg:type},
          ...(win ? [{label:win.style.display === 'none'?'Restore window':'Minimize window',icon:win.style.display === 'none'?'ph-corners-out':'ph-minus',action:'window-toggle',arg:type}] : []),
          {separator:true},
          {label:'Refresh desktop',icon:'ph-arrows-clockwise',action:'refresh-desktop'}
        ];
      } else if (appWindow) {
        const id = appWindow.id;
        items = [
          {label:'Minimize window',icon:'ph-minus',action:'window-minimize',arg:id},
          {label:appWindow.dataset.maximized === 'true' || appWindow.dataset.nexusOsGame === 'true'?'Restore window':'Maximize window',icon:'ph-corners-out',action:'window-maximize',arg:id},
          {separator:true},
          {label:'Close window',icon:'ph-x',action:'window-close',arg:id,danger:true}
        ];
      } else if (target.closest('#nexus-os-desktop-area, #nexus-os-wallpaper, #nexus-os-desktop-watermark')) {
        items = [
          {label:'Refresh desktop',icon:'ph-arrows-clockwise',action:'refresh-desktop'},
          {label:'Open App Store',icon:'ph-storefront',action:'open-store'},
          {label:'Desktop overview',icon:'ph-layout',action:'open-overview'},
          {separator:true},
          {label:'Settings & personalization',icon:'ph-sliders-horizontal',action:'open-settings'},
          {label:'Minimize windows',icon:'ph-minus',action:'minimize-all'}
        ];
      } else if (dock) {
        items = [
          {label:'Open App Store',icon:'ph-storefront',action:'open-store'},
          {label:'Settings',icon:'ph-sliders-horizontal',action:'open-settings'},
          {separator:true},
          {label:'Minimize windows',icon:'ph-minus',action:'minimize-all'},
          {label:'Refresh desktop',icon:'ph-arrows-clockwise',action:'refresh-desktop'}
        ];
      }
      if (!items) return;
      event.preventDefault();
      event.stopPropagation();
      window.nexusOsShowContextMenu(event.clientX, event.clientY, items);
    });

    document.addEventListener('input', (event) => {
      if (event.target?.id === 'nexus-os-store-search') window.nexusOsRenderStoreList();
      if (event.target?.id === 'nexus-os-start-search') {
        const q=String(event.target.value||'').trim().toLowerCase();
        document.querySelectorAll('[data-os-start-item]').forEach(item=>{item.classList.toggle('hidden',q && !String(item.dataset.osStartItem||'').includes(q));});
      }
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        window.nexusOsCloseContextMenu?.();
        if (!document.getElementById('nexus-os-uninstall-confirm')?.classList.contains('hidden')) window.nexusOsCancelUninstallApp?.();
      }
      if (event.key === 'Escape' && !document.getElementById('nexus-os-shell')?.classList.contains('hidden')) {
        const start=document.getElementById('nexus-os-start-menu');
        if(start && !start.classList.contains('hidden')) start.classList.add('hidden');
      }
      if (event.altKey && event.ctrlKey && event.key.toLowerCase() === 'd') { event.preventDefault(); window.toggleDesktopMode(); }
      if (event.ctrlKey && event.key.toLowerCase() === ' ') { if(!document.getElementById('nexus-os-shell')?.classList.contains('hidden')) {event.preventDefault();window.nexusOsToggleStart();} }
    });
    window.addEventListener('online', () => { window.nexusOsRefreshDesktopWidgets(); });
    window.addEventListener('offline', () => { window.nexusOsRefreshDesktopWidgets(); });
    setInterval(() => { if (!document.getElementById('nexus-os-shell')?.classList.contains('hidden')) window.nexusOsUpdateClock(); }, 30000);

    // Initial Render
    renderHome();
