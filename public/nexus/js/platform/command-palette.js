/* Nexus Command Palette – press Ctrl/Cmd+K anywhere (or use the launcher menu) to jump to any page,
 * run common actions, search the catalogue, or drive Studio without touching the mouse. */
(function () {
  'use strict';

  const call = (name, ...args) => { const fn = window[name]; if (typeof fn === 'function') return fn(...args); };
  const has = (name) => typeof window[name] === 'function';
  const go = (view, arg) => () => call('navigate', view, arg);
  const hubTab = (tab) => () => { call('navigate', 'hub'); setTimeout(() => call('switchNexusHubTab', tab), 60); };
  const studioOpen = () => { const p = document.getElementById('nexus-hub-panel-studio'); return !!(p && p.classList.contains('nexus-studio-fullscreen-active')); };
  const SP = () => window.NexusStudioPro || {};

  function buildCommands() {
    const cmds = [];
    const add = (group, title, icon, run, keywords, hint) => cmds.push({ group, title, icon, run, keywords: keywords || '', hint: hint || '' });

    add('Go to', 'Home', 'ph-house', go('home'), 'store browse apps');
    add('Go to', 'Creation events', 'ph-calendar-star', go('events'), 'game jam challenge');
    add('Go to', 'Leaderboard', 'ph-trophy', go('leaderboard'), 'top ranking');
    add('Go to', 'Help & FAQ', 'ph-question', go('faq'), 'support feedback');
    add('Go to', 'My profile', 'ph-user-circle', go('profile'), 'account analytics');
    add('Go to', 'Publish an app', 'ph-upload-simple', go('upload'), 'upload create submit');
    add('Go to', 'My Nexus Hub', 'ph-squares-four', hubTab('library'), 'library workspace');
    add('Go to', 'Hub · Gifts', 'ph-gift', hubTab('gifts'));
    add('Go to', 'Hub · Beta testing', 'ph-flask', hubTab('beta'));
    add('Go to', 'Hub · Backups', 'ph-cloud-arrow-up', hubTab('backups'));
    add('Go to', 'Hub · App notifications', 'ph-bell-ringing', hubTab('notifications'));
    if (window.isAuthorizedAdmin) add('Go to', 'Admin panel', 'ph-shield-check', go('admin'), 'moderation users');

    add('Studio', 'Open Studio', 'ph-code', () => { hubTab('studio')(); setTimeout(() => call('enterNexusStudio'), 220); }, 'code editor workspace projects');
    if (studioOpen()) {
      const sp = SP();
      add('Studio', 'Run preview', 'ph-play', () => sp.preview && sp.preview.run(true), 'reload refresh', 'Ctrl+Enter');
      add('Studio', 'Save now', 'ph-floppy-disk', () => call('saveStudioCodeNow'), '', 'Ctrl+S');
      add('Studio', 'Format document', 'ph-magic-wand', () => sp.workbench && sp.workbench.format(), 'prettier beautify', 'Shift+Alt+F');
      add('Studio', 'AI Copilot', 'ph-sparkle', () => sp.ai && sp.ai.open(), 'assistant chat generate', 'Ctrl+Shift+I');
      add('Studio', 'Share preview link', 'ph-share-network', () => sp.workbench && sp.workbench.share(), 'publish url');
      add('Studio', 'Template gallery', 'ph-squares-four', () => sp.workbench && sp.workbench.openTemplates(), 'starter examples');
      add('Studio', 'Review changes since last save', 'ph-git-diff', () => sp.workbench && sp.workbench.showChanges(), 'diff');
      add('Studio', 'Download as .html', 'ph-download-simple', () => sp.workbench && sp.workbench.download(), 'export');
      add('Studio', 'Layout: code only', 'ph-code', () => sp.workbench && sp.workbench.setMode('code'), '', 'Alt+1');
      add('Studio', 'Layout: split view', 'ph-squares-four', () => sp.workbench && sp.workbench.setMode('split'), '', 'Alt+2');
      add('Studio', 'Layout: preview only', 'ph-browser', () => sp.workbench && sp.workbench.setMode('preview'), '', 'Alt+3');
      add('Studio', 'Toggle console', 'ph-terminal-window', () => sp.preview && sp.preview.setConsole(!sp.prefs.get('consoleOpen')));
      add('Studio', 'Toggle word wrap', 'ph-text-align-left', () => sp.prefs && sp.prefs.set('wrap', sp.prefs.get('wrap') === 'on' ? 'off' : 'on'), '', 'Alt+Z');
      add('Studio', 'Toggle minimap', 'ph-map-trifold', () => sp.prefs && sp.prefs.set('minimap', !sp.prefs.get('minimap')));
      add('Studio', 'Exit Studio', 'ph-sign-out', () => call('exitNexusStudio'));
    }

    if (has('showThemeModal')) add('Actions', 'Change theme & accent', 'ph-palette', () => call('showThemeModal'), 'dark light colour seasonal');
    if (has('openStorageManager')) add('Actions', 'Storage & offline manager', 'ph-hard-drives', () => call('openStorageManager'), 'cache offline');
    if (has('toggleNewsPanel')) add('Actions', 'News', 'ph-newspaper', () => call('toggleNewsPanel'));
    if (has('toggleInboxPanel')) add('Actions', 'Inbox', 'ph-envelope-simple', () => call('toggleInboxPanel'), 'messages');
    if (has('toggleConsoleMode')) add('Actions', 'Console mode', 'ph-game-controller', () => call('toggleConsoleMode'), 'controller gamepad cinematic');
    if (has('toggleDesktopMode')) add('Actions', 'Nexus OS desktop', 'ph-desktop', () => call('toggleDesktopMode'), 'windows os');
    if (has('installPwa')) add('Actions', 'Install Nexus as an app', 'ph-download', () => call('installPwa'), 'pwa');
    add('Actions', 'Focus search', 'ph-magnifying-glass', () => { const s = document.getElementById('search-input'); if (s) { s.focus(); s.select(); } }, '', '/');
    add('Actions', 'Keyboard shortcuts', 'ph-keyboard', () => openHelp(), 'help keys', '?');
    return cmds;
  }

  function score(text, q) {
    text = text.toLowerCase();
    if (!q) return 1;
    const i = text.indexOf(q);
    if (i === 0) return 100;
    if (i > 0) return text[i - 1] === ' ' ? 80 : 60;
    let ti = 0;
    for (const ch of q) { ti = text.indexOf(ch, ti); if (ti < 0) return 0; ti++; }
    return 20;
  }

  let root = null, input = null, list = null, items = [], active = 0, lastFocus = null;

  function render() {
    const q = input.value.trim().toLowerCase();
    let results = buildCommands().map((c) => ({ c, s: Math.max(score(c.title, q), score(c.keywords, q) * 0.7, score(c.group, q) * 0.5) })).filter((r) => r.s > 0);
    if (q) results.sort((a, b) => b.s - a.s);
    results = results.slice(0, 40).map((r) => r.c);

    if (q.length >= 2 && Array.isArray(window.apps)) {
      window.apps.filter((a) => a && a.title && (String(a.title).toLowerCase().includes(q) || String(a.developer || '').toLowerCase().includes(q))).slice(0, 8)
        .forEach((a) => results.push({ group: 'Apps', title: a.title, icon: 'ph-app-window', hint: a.category || '', run: () => call('navigate', 'details', a.id) }));
    }
    items = results; active = 0;
    if (!results.length) { list.innerHTML = '<div class="cp-empty">No matches for “' + escapeHtml(input.value) + '”</div>'; return; }
    let html = '', group = '';
    results.forEach((c, i) => {
      if (c.group !== group) { group = c.group; html += '<div class="cp-group">' + escapeHtml(group) + '</div>'; }
      html += '<button type="button" role="option" class="cp-item" data-i="' + i + '"><i class="ph-bold ' + c.icon + '"></i><span class="cp-title">' + escapeHtml(c.title) + '</span>' + (c.hint ? '<kbd>' + escapeHtml(c.hint) + '</kbd>' : '') + '</button>';
    });
    list.innerHTML = html; mark();
  }
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  function mark() {
    list.querySelectorAll('.cp-item').forEach((el) => el.classList.toggle('active', Number(el.dataset.i) === active));
    const el = list.querySelector('.cp-item.active'); if (el) el.scrollIntoView({ block: 'nearest' });
  }
  function run(i) { const c = items[i]; if (!c) return; close(); setTimeout(() => { try { c.run(); } catch (e) { console.error(e); } }, 30); }

  function open() {
    if (root) return;
    lastFocus = document.activeElement;
    root = document.createElement('div');
    root.className = 'cp-backdrop';
    root.innerHTML = '<div class="cp-box" role="dialog" aria-modal="true" aria-label="Command palette"><div class="cp-search"><i class="ph-bold ph-magnifying-glass"></i><input class="cp-input" placeholder="Type a command or search apps…" aria-label="Command palette search" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="cp-list" role="listbox"></div><div class="cp-foot"><span><kbd>↑</kbd><kbd>↓</kbd> navigate</span><span><kbd>Enter</kbd> run</span><span><kbd>Esc</kbd> close</span></div></div>';
    document.body.appendChild(root);
    input = root.querySelector('.cp-input'); list = root.querySelector('.cp-list');
    root.addEventListener('mousedown', (e) => { if (e.target === root) close(); });
    list.addEventListener('click', (e) => { const b = e.target.closest('.cp-item'); if (b) run(Number(b.dataset.i)); });
    list.addEventListener('mousemove', (e) => { const b = e.target.closest('.cp-item'); if (b && Number(b.dataset.i) !== active) { active = Number(b.dataset.i); mark(); } });
    input.addEventListener('input', render);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); active = Math.min(items.length - 1, active + 1); mark(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); active = Math.max(0, active - 1); mark(); }
      else if (e.key === 'Enter') { e.preventDefault(); run(active); }
      else if (e.key === 'Escape') { e.preventDefault(); close(); }
    });
    render(); input.focus();
  }
  function close() {
    if (!root) return;
    root.remove(); root = null;
    if (lastFocus && lastFocus.focus) try { lastFocus.focus(); } catch (_) { /* ignore */ }
  }

  function openHelp() {
    const rows = [['Ctrl/⌘ + K', 'Command palette'], ['/', 'Focus search'], ['?', 'This help'], ['Esc', 'Close dialogs'], ['Ctrl/⌘ + S', 'Save (in Studio)'], ['Ctrl/⌘ + Enter', 'Run preview (in Studio)'], ['Ctrl/⌘ + Shift + I', 'AI Copilot (in Studio)'], ['Alt + 1 / 2 / 3', 'Code / split / preview layout'], ['F1', 'Editor command palette'], ['Shift + Alt + F', 'Format code']];
    const p = window.NexusStudioPro;
    const body = '<table class="cp-help">' + rows.map((r) => '<tr><td><kbd>' + escapeHtml(r[0]) + '</kbd></td><td>' + escapeHtml(r[1]) + '</td></tr>').join('') + '</table>';
    if (p && p.modal) p.modal({ title: 'Keyboard shortcuts', icon: 'ph-keyboard', body });
  }

  const typing = (t) => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || (t.closest && t.closest('.monaco-editor')));
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
      if (e.target.closest && e.target.closest('.monaco-editor')) return; // Monaco uses Ctrl+K chords
      e.preventDefault(); root ? close() : open(); return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (e.key === '/') { const s = document.getElementById('search-input'); if (s && s.offsetParent !== null) { e.preventDefault(); s.focus(); s.select(); } }
    else if (e.key === '?') { e.preventDefault(); openHelp(); }
  });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#quick-launcher-palette')) { call('toggleLauncherMenu'); setTimeout(open, 40); } });

  window.NexusPalette = { open, close, help: openHelp };
})();
