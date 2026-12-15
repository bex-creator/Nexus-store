/* Nexus quality-of-life layer: deep links, offline awareness and small safety nets. */
(function () {
  'use strict';

  /* ---- deep links: /?open=studio | upload | hub | events | leaderboard | faq | profile ---- */
  function handleDeepLink() {
    let target = '';
    try { target = new URLSearchParams(location.search).get('open') || (location.hash.match(/^#\/?([a-z-]+)/) || [])[1] || ''; } catch (_) { return; }
    if (!target || typeof window.navigate !== 'function') return;
    const views = ['home', 'events', 'leaderboard', 'faq', 'profile', 'upload', 'hub'];
    setTimeout(() => {
      if (target === 'studio') {
        window.navigate('hub');
        setTimeout(() => { if (typeof window.switchNexusHubTab === 'function') window.switchNexusHubTab('studio'); }, 80);
      } else if (views.includes(target)) {
        window.navigate(target);
      }
    }, 500);
  }
  handleDeepLink();

  /* ---- connectivity feedback (the legacy banner is only visible when offline caching is enabled) ---- */
  let wasOffline = !navigator.onLine;
  const toast = (t, m, i, c) => { if (typeof window.showToast === 'function') window.showToast(t, m, i, c); };
  window.addEventListener('offline', () => { wasOffline = true; toast('You are offline', 'Cached apps keep working. Changes sync when you reconnect.', 'ph-wifi-slash', 'amber'); });
  window.addEventListener('online', () => { if (wasOffline) toast('Back online', 'Connection restored.', 'ph-wifi-high', 'emerald'); wasOffline = false; });

  /* ---- surface unexpected script failures instead of failing silently ---- */
  let reported = 0;
  window.addEventListener('error', (e) => {
    if (!e.message || /ResizeObserver|Script error/i.test(e.message) || reported > 2) return;
    reported++;
    console.warn('[Nexus] Unexpected error:', e.message, e.filename + ':' + e.lineno);
  });

  /* ---- prefetch Monaco when the user is likely heading to Studio ---- */
  const warm = () => {
    if (window.NexusStudioPro && window.NexusStudioPro.loadMonaco && !window.__spWarm) {
      window.__spWarm = true;
      (window.requestIdleCallback || setTimeout)(() => window.NexusStudioPro.loadMonaco().catch(() => {}), 1500);
    }
  };
  document.addEventListener('pointerover', (e) => {
    const t = e.target.closest && e.target.closest('#nav-btn-hub, [data-arg="hub"], #nexus-hub-btn-studio');
    if (t) warm();
  }, { passive: true });
})();
