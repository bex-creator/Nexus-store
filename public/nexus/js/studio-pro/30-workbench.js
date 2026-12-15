/* Nexus Studio Pro – workbench UI.
 * Editor toolbar, layout modes (code / split / preview, columns / rows, draggable gutter),
 * template gallery, share links, export, change review and keyboard shortcuts. */
(function () {
  'use strict';
  const SP = window.NexusStudioPro;
  const W = (SP.workbench = {});

  const panelEl = () => document.getElementById('nexus-hub-panel-studio');
  const gridEl = () => document.querySelector('.nexus-studio-editor-preview-grid');
  const projectName = () => { const p = SP.activeProject(); return (p && p.projectName) || 'nexus-project'; };
  const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'project';
  const needEditor = () => { if (!SP.editor) { SP.toast('Editor is still loading', 'Give it a second…', 'ph-hourglass', 'amber'); return false; } return true; };

  /* ---------- actions ---------- */
  W.format = async () => {
    if (!needEditor()) return;
    if (!SP.canEdit()) return SP.toast('Read-only', 'You have view-only access to this project.', 'ph-lock', 'amber');
    await SP.editor.getAction('editor.action.formatDocument').run();
    SP.toast('Formatted', 'Document formatted.', 'ph-magic-wand', 'cyan');
  };
  W.download = () => {
    const blob = new Blob([SP.getCode()], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = slug(projectName()) + '.html';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  W.copy = async () => {
    try { await navigator.clipboard.writeText(SP.getCode()); SP.toast('Copied', 'Source copied to clipboard.', 'ph-copy', 'cyan'); }
    catch (_) { SP.toast('Copy failed', 'Your browser blocked clipboard access.', 'ph-warning', 'amber'); }
  };
  W.showChanges = () => {
    if (!needEditor()) return;
    const saved = typeof nexusStudioLastSavedCode !== 'undefined' ? String(nexusStudioLastSavedCode || '') : '';
    SP.showDiff({ title: 'Changes since last save', original: saved, modified: SP.getCode(), readOnly: true });
  };

  W.share = () => {
    const code = SP.getCode();
    if (!code.trim()) return SP.toast('Nothing to share', 'Write some code first.', 'ph-warning', 'amber');
    const body = SP.el('div', { class: 'sp-share' }, [
      SP.el('p', { class: 'sp-muted', text: 'Creates a public link that runs your project in an isolated sandbox. Anyone with the link can view it — it cannot access your Nexus account.' }),
      SP.el('label', { class: 'sp-field', html: '<span>Link expires after</span><select id="sp-share-ttl" class="sp-select"><option value="7">7 days</option><option value="30" selected>30 days</option><option value="90">90 days</option><option value="365">1 year</option></select>' }),
      SP.el('div', { id: 'sp-share-result', class: 'sp-share-result' }),
      SP.el('div', { class: 'sp-modal-actions' }, [SP.el('button', { id: 'sp-share-go', class: 'sp-btn sp-btn-primary', type: 'button', html: '<i class="ph-bold ph-link"></i> Create link' })])
    ]);
    const modal = SP.modal({ title: 'Share preview', icon: 'ph-share-network', body });
    const go = body.querySelector('#sp-share-go'); const out = body.querySelector('#sp-share-result');
    go.addEventListener('click', async () => {
      go.disabled = true; go.innerHTML = '<i class="ph ph-spinner-gap animate-spin"></i> Creating…';
      try {
        const res = await fetch('/api/studio/share', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ html: code, title: projectName(), ttlDays: Number(body.querySelector('#sp-share-ttl').value) }) });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Could not create link');
        const url = location.origin + data.path;
        out.innerHTML = '<div class="sp-linkrow"><input readonly value="' + SP.escapeHtml(url) + '" aria-label="Share link"><button type="button" class="sp-btn" id="sp-share-copy">Copy</button><a class="sp-btn sp-btn-primary" target="_blank" rel="noopener" href="' + SP.escapeHtml(url) + '">Open</a></div><p class="sp-muted">Expires ' + new Date(data.expiresAt).toLocaleDateString() + '.</p>';
        out.querySelector('input').select();
        out.querySelector('#sp-share-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(url); SP.toast('Link copied', url, 'ph-link', 'cyan'); } catch (_) { out.querySelector('input').select(); } });
        go.remove();
      } catch (error) {
        out.innerHTML = '<p class="sp-error">' + SP.escapeHtml(error.message) + '</p>';
        go.disabled = false; go.innerHTML = '<i class="ph-bold ph-link"></i> Try again';
      }
    });
    return modal;
  };

  /* ---------- template gallery ---------- */
  W.openTemplates = () => {
    const wrap = SP.el('div', { class: 'sp-gallery' });
    const cats = ['all'].concat(Array.from(new Set(SP.templates.map((t) => t.category).filter(Boolean))));
    const chips = SP.el('div', { class: 'sp-chips sp-gallery-chips', html: cats.map((c, i) => '<button data-c="' + c + '" class="' + (i ? '' : 'on') + '">' + SP.escapeHtml(c) + '</button>').join('') });
    const grid = SP.el('div', { class: 'sp-gallery-grid' });
    wrap.append(chips, grid);
    const modal = SP.modal({ title: 'Template gallery', icon: 'ph-squares-four', body: wrap, wide: true });
    const draw = (cat) => {
      grid.innerHTML = '';
      SP.templates.filter((t) => cat === 'all' || t.category === cat).forEach((t) => {
        const card = SP.el('div', { class: 'sp-tpl' }, [
          SP.el('div', { class: 'sp-tpl-ico', html: '<i class="ph-fill ' + SP.escapeHtml(t.icon || 'ph-code') + '"></i>' }),
          SP.el('div', { class: 'sp-tpl-name', text: t.name }),
          SP.el('p', { class: 'sp-muted', text: t.description || '' }),
          SP.el('div', { class: 'sp-tpl-actions' }, [
            SP.el('button', { class: 'sp-btn sp-btn-sm', type: 'button', text: 'Preview', onclick: () => SP.showDiff({ title: t.name + ' · template source', original: '', modified: SP.templateCode(t.id, 'My Project'), readOnly: true }) }),
            SP.el('button', { class: 'sp-btn sp-btn-sm', type: 'button', text: 'Use for new project', onclick: () => { modal.close(); W.useForNewProject(t.id); } }),
            SP.el('button', { class: 'sp-btn sp-btn-sm sp-btn-primary', type: 'button', text: 'Replace current code', onclick: () => W.applyTemplate(t.id, modal) })
          ])
        ]);
        grid.appendChild(card);
      });
    };
    chips.addEventListener('click', (e) => { const b = e.target.closest('button[data-c]'); if (!b) return; chips.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b)); draw(b.dataset.c); });
    draw('all');
  };
  W.useForNewProject = (id) => {
    const select = document.getElementById('studio-new-project-template');
    if (select) select.value = id;
    if (typeof window.nexusStudioShowDrawer === 'function') window.nexusStudioShowDrawer('projects');
    setTimeout(() => { const input = document.getElementById('studio-new-project-name'); if (input) input.focus(); }, 200);
    SP.toast('Template selected', 'Name your project and press Create.', 'ph-squares-four', 'cyan');
  };
  W.applyTemplate = (id, modal) => {
    if (!SP.activeProject()) return SP.toast('Open a project first', 'Pick a project, or use the template for a new one.', 'ph-info', 'amber');
    if (!SP.canEdit()) return SP.toast('Read-only', 'You cannot edit this project.', 'ph-lock', 'amber');
    if (!confirm('Replace the current code with this template? A safety snapshot is saved first and you can undo with Ctrl+Z.')) return;
    SP.safetySnapshot(SP.getCode(), 'Before applying template');
    SP.setCode(SP.templateCode(id, projectName()), 'template');
    if (modal) modal.close();
    SP.toast('Template applied', 'Use Ctrl+Z to undo.', 'ph-check-circle', 'emerald');
  };

  /* ---------- editor toolbar ---------- */
  function buildEditorToolbar() {
    const grid = gridEl(); if (!grid) return;
    const codePanel = grid.querySelector('.nexus-studio-code-panel');
    if (!codePanel || codePanel.querySelector('.sp-toolbar')) return;
    const btn = (id, icon, title, extra) => '<button type="button" class="sp-icon-btn' + (extra || '') + '" id="' + id + '" title="' + title + '" aria-label="' + title + '"><i class="ph-bold ' + icon + '"></i></button>';
    const bar = SP.el('div', { class: 'sp-toolbar', role: 'toolbar', 'aria-label': 'Editor tools', html:
      btn('sp-t-format', 'ph-magic-wand', 'Format document (Shift+Alt+F)') +
      btn('sp-t-wrap', 'ph-text-align-left', 'Toggle word wrap (Alt+Z)') +
      btn('sp-t-minimap', 'ph-map-trifold', 'Toggle minimap') +
      btn('sp-t-fdown', 'ph-text-aa', 'Smaller font') + '<span id="sp-t-fsize" class="sp-fsize">14</span>' + btn('sp-t-fup', 'ph-text-a-underline', 'Larger font') +
      '<select id="sp-t-theme" class="sp-select" aria-label="Editor theme"><option value="nexus-dark">Nexus Dark</option><option value="vs-dark">VS Dark</option><option value="hc-black">High Contrast</option><option value="vs">Light</option></select>' +
      '<span class="sp-sep"></span>' + btn('sp-t-find', 'ph-magnifying-glass', 'Find & replace (Ctrl+F / Ctrl+H)') + btn('sp-t-palette', 'ph-command', 'Command palette (F1)') + btn('sp-t-changes', 'ph-git-diff', 'Review changes since last save') +
      '<span class="sp-st-spacer"></span>' +
      btn('sp-t-templates', 'ph-squares-four', 'Template gallery') + btn('sp-t-copy', 'ph-copy', 'Copy source') + btn('sp-t-download', 'ph-download-simple', 'Download .html') + btn('sp-t-share', 'ph-share-network', 'Share preview link') +
      '<button type="button" class="sp-btn sp-btn-sm sp-btn-ai" id="sp-t-ai" title="AI Copilot (Ctrl+Shift+I)"><i class="ph-fill ph-sparkle"></i> Copilot</button>' });
    codePanel.firstElementChild.insertAdjacentElement('afterend', bar);

    const $ = (id) => document.getElementById(id);
    const run = (fn) => () => { if (needEditor()) fn(SP.editor); };
    $('sp-t-format').addEventListener('click', W.format);
    $('sp-t-wrap').addEventListener('click', () => SP.prefs.set('wrap', SP.prefs.get('wrap') === 'on' ? 'off' : 'on'));
    $('sp-t-minimap').addEventListener('click', () => SP.prefs.set('minimap', !SP.prefs.get('minimap')));
    $('sp-t-fdown').addEventListener('click', () => SP.prefs.set('fontSize', Math.max(10, SP.prefs.get('fontSize') - 1)));
    $('sp-t-fup').addEventListener('click', () => SP.prefs.set('fontSize', Math.min(28, SP.prefs.get('fontSize') + 1)));
    $('sp-t-theme').value = SP.prefs.get('theme');
    $('sp-t-theme').addEventListener('change', (e) => SP.prefs.set('theme', e.target.value));
    $('sp-t-find').addEventListener('click', run((ed) => { ed.focus(); ed.getAction('actions.find').run(); }));
    $('sp-t-palette').addEventListener('click', run((ed) => { ed.focus(); ed.trigger('sp', 'editor.action.quickCommand', null); }));
    $('sp-t-changes').addEventListener('click', W.showChanges);
    $('sp-t-templates').addEventListener('click', W.openTemplates);
    $('sp-t-copy').addEventListener('click', W.copy);
    $('sp-t-download').addEventListener('click', W.download);
    $('sp-t-share').addEventListener('click', W.share);
    $('sp-t-ai').addEventListener('click', () => SP.ai && SP.ai.open());
    const sync = () => {
      $('sp-t-fsize').textContent = SP.prefs.get('fontSize');
      $('sp-t-wrap').classList.toggle('active', SP.prefs.get('wrap') === 'on');
      $('sp-t-minimap').classList.toggle('active', !!SP.prefs.get('minimap'));
      $('sp-t-theme').value = SP.prefs.get('theme');
    };
    SP.on('pref', sync); sync();
  }

  /* ---------- layout (code / split / preview, columns / rows, gutter) ---------- */
  function currentMode() {
    const grid = gridEl(), panel = panelEl();
    if (panel && panel.classList.contains('studio-preview-focus')) return 'preview';
    if (grid && grid.classList.contains('nx-preview-off')) return 'code';
    return 'split';
  }
  function setMode(mode) {
    const grid = gridEl(), panel = panelEl(); if (!grid || !panel) return;
    grid.classList.toggle('nx-preview-off', mode === 'code');
    panel.classList.toggle('studio-preview-focus', mode === 'preview');
    try { localStorage.setItem('nexus_studio_preview_hidden', mode === 'code' ? '1' : '0'); } catch (_) { /* ignore */ }
    syncLayout();
    if (SP.preview) setTimeout(SP.preview.applyDevice, 60);
  }
  W.setMode = setMode;
  function syncLayout() {
    const mode = currentMode();
    document.querySelectorAll('#sp-seg button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    const orient = SP.prefs.get('orient');
    const grid = gridEl();
    if (grid) { grid.dataset.spOrient = orient; grid.style.setProperty('--sp-left', SP.prefs.get('split') + '%'); }
    const o = document.getElementById('sp-orient');
    if (o) o.innerHTML = '<i class="ph-bold ' + (orient === 'rows' ? 'ph-rows' : 'ph-columns') + '"></i>';
  }
  function buildLayoutControls() {
    const toolbar = document.getElementById('studio-fullscreen-toolbar');
    if (!toolbar || document.getElementById('sp-seg')) return;
    const group = SP.el('div', { class: 'sp-toolbar-group', html:
      '<div id="sp-seg" class="sp-seg" role="group" aria-label="Layout"><button type="button" data-mode="code" title="Code only (Alt+1)"><i class="ph-bold ph-code"></i></button><button type="button" data-mode="split" title="Split view (Alt+2)"><i class="ph-bold ph-squares-four"></i></button><button type="button" data-mode="preview" title="Preview only (Alt+3)"><i class="ph-bold ph-browser"></i></button></div>' +
      '<button type="button" id="sp-orient" class="studio-toolbar-icon" title="Switch split direction" aria-label="Switch split direction"><i class="ph-bold ph-columns"></i></button>' +
      '<button type="button" id="sp-tb-templates" class="studio-toolbar-icon" title="Template gallery" aria-label="Template gallery"><i class="ph-bold ph-squares-four"></i></button>' +
      '<button type="button" id="sp-tb-share" class="studio-toolbar-icon" title="Share preview link" aria-label="Share preview link"><i class="ph-bold ph-share-network"></i></button>' +
      '<button type="button" id="sp-tb-ai" class="studio-toolbar-icon sp-ai-tb" title="AI Copilot (Ctrl+Shift+I)" aria-label="AI Copilot"><i class="ph-fill ph-sparkle"></i></button>' });
    const anchor = toolbar.querySelector('[data-click="nexusStudioShowDrawer"][data-arg="team"]');
    toolbar.insertBefore(group, anchor || toolbar.lastElementChild);
    group.querySelector('#sp-seg').addEventListener('click', (e) => { const b = e.target.closest('button[data-mode]'); if (b) setMode(b.dataset.mode); });
    group.querySelector('#sp-orient').addEventListener('click', () => { SP.prefs.set('orient', SP.prefs.get('orient') === 'rows' ? 'columns' : 'rows'); syncLayout(); });
    group.querySelector('#sp-tb-templates').addEventListener('click', W.openTemplates);
    group.querySelector('#sp-tb-share').addEventListener('click', W.share);
    group.querySelector('#sp-tb-ai').addEventListener('click', () => SP.ai && SP.ai.open());
    const grid = gridEl(), panel = panelEl();
    const mo = new MutationObserver(syncLayout);
    if (grid) mo.observe(grid, { attributes: true, attributeFilter: ['class'] });
    if (panel) mo.observe(panel, { attributes: true, attributeFilter: ['class'] });
    syncLayout();
  }

  function buildGutter() {
    const grid = gridEl(); if (!grid || grid.querySelector('.sp-gutter')) return;
    const gutter = SP.el('div', { class: 'sp-gutter', role: 'separator', 'aria-label': 'Resize editor and preview', tabindex: '0' });
    // Keep it BETWEEN the two panels so legacy `>div:last-child` / `:first-child` selectors still match them.
    grid.insertBefore(gutter, grid.lastElementChild);
    let dragging = false;
    const apply = (clientX, clientY) => {
      const r = grid.getBoundingClientRect();
      const rows = SP.prefs.get('orient') === 'rows';
      const pct = rows ? ((clientY - r.top) / r.height) * 100 : ((clientX - r.left) / r.width) * 100;
      const v = Math.round(Math.min(80, Math.max(20, pct)));
      SP.prefs.set('split', v); grid.style.setProperty('--sp-left', v + '%');
    };
    gutter.addEventListener('pointerdown', (e) => { dragging = true; gutter.setPointerCapture(e.pointerId); grid.classList.add('sp-dragging'); e.preventDefault(); });
    gutter.addEventListener('pointermove', (e) => { if (dragging) apply(e.clientX, e.clientY); });
    const end = () => { dragging = false; grid.classList.remove('sp-dragging'); if (SP.preview) SP.preview.applyDevice(); };
    gutter.addEventListener('pointerup', end); gutter.addEventListener('pointercancel', end);
    gutter.addEventListener('dblclick', () => { SP.prefs.set('split', 46); grid.style.setProperty('--sp-left', '46%'); });
    gutter.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -3 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 3 : 0;
      if (!step) return; e.preventDefault();
      const v = Math.min(80, Math.max(20, SP.prefs.get('split') + step)); SP.prefs.set('split', v); grid.style.setProperty('--sp-left', v + '%');
    });
  }

  /* ---------- keyboard + safety ---------- */
  function wireKeys() {
    document.addEventListener('keydown', (e) => {
      const panel = panelEl();
      if (!panel || panel.classList.contains('hidden') || !gridEl() || gridEl().offsetParent === null) return;
      if (e.altKey && !e.ctrlKey && !e.metaKey && ['1', '2', '3'].includes(e.key)) { e.preventDefault(); setMode({ 1: 'code', 2: 'split', 3: 'preview' }[e.key]); }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'i') { e.preventDefault(); if (SP.ai) SP.ai.open(); }
    });
    window.addEventListener('beforeunload', (e) => {
      if (typeof nexusStudioLocalDirty !== 'undefined' && nexusStudioLocalDirty && SP.activeProject() && SP.canEdit()) { e.preventDefault(); e.returnValue = ''; }
    });
  }

  /* ---------- "new project" template picker ---------- */
  function wireNewProject() {
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('#studio-browse-templates')) { e.preventDefault(); W.openTemplates(); } });
    SP.populateTemplateSelect();
  }

  SP.nexusOnReady(() => {
    buildEditorToolbar(); buildLayoutControls(); buildGutter(); wireKeys(); wireNewProject();
  });
})();
