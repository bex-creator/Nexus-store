/* Nexus Studio Pro – live preview.
 * - Replaces window.runStudioPreview with an instrumented version (console + error capture)
 * - Device presets, rotate, fit-to-pane zoom, open in new tab, auto-run toggle
 * - Console panel with level filters and a JavaScript REPL that evaluates inside the sandbox */
(function () {
  'use strict';
  const SP = window.NexusStudioPro;

  const DEVICES = [
    { id: 'responsive', label: 'Responsive', w: 0, h: 0 },
    { id: 'phone-se', label: 'iPhone SE · 375×667', w: 375, h: 667 },
    { id: 'phone', label: 'Phone · 393×852', w: 393, h: 852 },
    { id: 'android', label: 'Android · 412×915', w: 412, h: 915 },
    { id: 'tablet', label: 'Tablet · 768×1024', w: 768, h: 1024 },
    { id: 'laptop', label: 'Laptop · 1280×800', w: 1280, h: 800 },
    { id: 'desktop', label: 'Desktop · 1920×1080', w: 1920, h: 1080 }
  ];
  const EMPTY = '<!doctype html><html><body style="font:16px system-ui;padding:24px;color:#475569">Empty project</body></html>';

  /* Script injected into the previewed page. It reports console output/errors to the parent. */
  const INSTRUMENT = '<script data-nexus-studio>(function(){' +
    'var seen=[];function fmt(v,d){d=d||0;try{if(v===undefined)return"undefined";if(v===null)return"null";' +
    'if(typeof v==="function")return"ƒ "+(v.name||"anonymous")+"()";if(v instanceof Error)return v.stack||v.name+": "+v.message;' +
    'if(typeof v==="symbol")return v.toString();if(typeof v!=="object")return String(v);' +
    'if(seen.indexOf(v)>-1)return"[Circular]";if(d>3)return Array.isArray(v)?"[…]":"{…}";seen.push(v);' +
    'var out=Array.isArray(v)?"["+v.slice(0,50).map(function(x){return fmt(x,d+1)}).join(", ")+(v.length>50?", …":"")+"]":' +
    '"{"+Object.keys(v).slice(0,40).map(function(k){return k+": "+fmt(v[k],d+1)}).join(", ")+"}";seen.pop();return out}catch(e){return"[unprintable]"}}' +
    'function send(level,args){try{parent.postMessage({__nexusStudio:1,level:level,args:args},"*")}catch(e){}}' +
    '["log","info","warn","error","debug"].forEach(function(k){var o=console[k];console[k]=function(){var a=[].slice.call(arguments);seen=[];send(k,a.map(function(x){return fmt(x,0)}));return o.apply(console,a)}});' +
    'addEventListener("error",function(e){send("error",[(e.message||"Script error")+(e.lineno?" (line "+e.lineno+":"+(e.colno||0)+")":"")])});' +
    'addEventListener("unhandledrejection",function(e){seen=[];send("error",["Unhandled promise rejection: "+fmt(e.reason,0)])});' +
    'addEventListener("message",function(e){var d=e.data;if(d&&d.__nexusStudioEval){try{var r=(0,eval)(d.code);seen=[];send("result",[fmt(r,0)])}catch(x){send("error",[String(x&&x.message||x)])}}});' +
    'send("ready",[]);})();<\/script>';

  function instrument(code) {
    const html = String(code || '') || EMPTY;
    let m = html.match(/<head[^>]*>/i);
    if (m) return html.slice(0, m.index + m[0].length) + INSTRUMENT + html.slice(m.index + m[0].length);
    m = html.match(/<html[^>]*>/i);
    if (m) return html.slice(0, m.index + m[0].length) + '<head>' + INSTRUMENT + '</head>' + html.slice(m.index + m[0].length);
    m = html.match(/<!doctype[^>]*>/i);
    if (m) return html.slice(0, m.index + m[0].length) + INSTRUMENT + html.slice(m.index + m[0].length);
    return INSTRUMENT + html;
  }

  const state = { logs: [], filter: 'all', manualUntil: 0, errors: 0, warns: 0 };
  const P = (SP.preview = { state, DEVICES, instrument });

  function frame() { return document.getElementById('studio-live-preview'); }

  /* ---------- run ---------- */
  P.run = (manual) => {
    const f = frame();
    const project = SP.activeProject();
    if (!f || !project) return;
    const isManual = manual === true || Date.now() < state.manualUntil;
    if (!SP.prefs.get('autoRun') && !isManual) { markStale(true); return; }
    markStale(false);
    if (!SP.prefs.get('preserveLog')) clearConsole();
    f.srcdoc = instrument(SP.getCode());
    SP.emit('preview:run');
  };
  window.runStudioPreview = () => P.run(false);
  // Legacy Preview buttons: treat explicit clicks as manual runs even when auto-run is off.
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-click="runStudioPreview"]')) state.manualUntil = Date.now() + 400; }, true);

  function markStale(flag) {
    const btn = document.getElementById('sp-pv-reload');
    if (btn) btn.classList.toggle('sp-stale', !!flag);
  }

  /* ---------- console ---------- */
  function fmtTime(ts) { const d = new Date(ts); return [d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join(':'); }
  function renderConsole() {
    const list = document.getElementById('sp-console-list');
    if (!list) return;
    const rows = state.logs.filter((l) => state.filter === 'all' || (state.filter === 'error' && l.level === 'error') || (state.filter === 'warn' && l.level === 'warn') || (state.filter === 'log' && ['log', 'info', 'debug', 'result', 'input'].includes(l.level)));
    list.innerHTML = rows.length ? rows.map((l) => '<div class="sp-log sp-log-' + l.level + '"><span class="sp-log-time">' + fmtTime(l.ts) + '</span><span class="sp-log-msg">' + SP.escapeHtml(l.text) + '</span></div>').join('') : '<div class="sp-console-empty">No console output yet. <code>console.log()</code> in your code shows up here.</div>';
    list.scrollTop = list.scrollHeight;
    const badge = document.getElementById('sp-console-badge');
    if (badge) {
      badge.textContent = state.errors ? String(state.errors) : state.warns ? String(state.warns) : '';
      badge.className = 'sp-badge' + (state.errors ? ' err' : state.warns ? ' warn' : '');
    }
  }
  function clearConsole() { state.logs = []; state.errors = 0; state.warns = 0; renderConsole(); }
  function pushLog(level, text) {
    state.logs.push({ level, text, ts: Date.now() });
    if (state.logs.length > 500) state.logs.shift();
    if (level === 'error') state.errors++; else if (level === 'warn') state.warns++;
    if (level === 'error' && !SP.prefs.get('consoleOpen')) P.setConsole(true);
    renderConsole();
  }
  P.clearConsole = clearConsole;
  P.setConsole = (open) => {
    SP.prefs.set('consoleOpen', !!open);
    const panel = document.getElementById('sp-console');
    if (panel) panel.classList.toggle('open', !!open);
    const btn = document.getElementById('sp-pv-console');
    if (btn) btn.classList.toggle('active', !!open);
  };

  window.addEventListener('message', (event) => {
    const f = frame();
    const data = event.data;
    if (!f || event.source !== f.contentWindow || !data || data.__nexusStudio !== 1) return;
    if (data.level === 'ready') return;
    pushLog(String(data.level || 'log'), (data.args || []).join(' '));
  });

  /* ---------- device stage ---------- */
  function applyDevice() {
    const f = frame();
    const stage = document.getElementById('sp-stage');
    const box = document.getElementById('sp-device-box');
    if (!f || !stage || !box) return;
    const dev = DEVICES.find((d) => d.id === SP.prefs.get('device')) || DEVICES[0];
    const label = document.getElementById('sp-pv-size');
    if (!dev.w) {
      box.removeAttribute('style'); box.classList.remove('sp-device');
      ['width', 'height', 'transform', 'transform-origin'].forEach((p) => f.style.removeProperty(p));
      f.style.removeProperty('border-radius');
      if (label) label.textContent = Math.round(stage.clientWidth) + ' × ' + Math.round(stage.clientHeight);
      return;
    }
    const land = !!SP.prefs.get('landscape');
    const w = land ? dev.h : dev.w, h = land ? dev.w : dev.h;
    const pad = 28;
    const scale = Math.min(1, (stage.clientWidth - pad) / w, (stage.clientHeight - pad) / h);
    box.classList.add('sp-device');
    box.style.width = Math.round(w * scale) + 'px'; box.style.height = Math.round(h * scale) + 'px';
    f.style.setProperty('width', w + 'px', 'important'); f.style.setProperty('height', h + 'px', 'important');
    f.style.setProperty('transform', 'scale(' + scale + ')', 'important'); f.style.setProperty('transform-origin', 'top left', 'important');
    f.style.setProperty('border-radius', dev.w < 800 ? '22px' : '8px', 'important');
    if (label) label.textContent = w + ' × ' + h + (scale < 1 ? ' · ' + Math.round(scale * 100) + '%' : '');
  }
  P.applyDevice = applyDevice;

  /* ---------- build UI ---------- */
  function build() {
    const f = frame();
    if (!f || document.getElementById('sp-stage')) return;
    const panel = f.parentElement; // preview card
    if (!panel) return;
    panel.classList.add('sp-preview-panel');

    const iconBtn = (id, icon, title) => '<button type="button" id="' + id + '" class="sp-icon-btn" title="' + title + '" aria-label="' + title + '"><i class="ph-bold ' + icon + '"></i></button>';
    const bar = SP.el('div', { class: 'sp-pv-toolbar', html:
      iconBtn('sp-pv-reload', 'ph-arrow-clockwise', 'Reload preview (Ctrl+Enter)') +
      '<select id="sp-pv-device" class="sp-select" aria-label="Device">' + DEVICES.map((d) => '<option value="' + d.id + '">' + d.label + '</option>').join('') + '</select>' +
      iconBtn('sp-pv-rotate', 'ph-device-rotate', 'Rotate device') +
      '<span id="sp-pv-size" class="sp-pv-size"></span><span class="sp-st-spacer"></span>' +
      '<label class="sp-switch" title="Re-run the preview as you type"><input type="checkbox" id="sp-pv-auto"><span>Auto</span></label>' +
      iconBtn('sp-pv-newtab', 'ph-arrow-square-out', 'Open in new tab') +
      '<button type="button" id="sp-pv-console" class="sp-btn sp-btn-sm" title="Toggle console"><i class="ph-bold ph-terminal-window"></i> Console <span id="sp-console-badge" class="sp-badge"></span></button>' });

    const stage = SP.el('div', { id: 'sp-stage', class: 'sp-stage' });
    const box = SP.el('div', { id: 'sp-device-box', class: 'sp-device-box' });
    f.replaceWith(stage); stage.appendChild(box); box.appendChild(f);
    f.classList.remove('h-[420px]');

    const consolePanel = SP.el('div', { id: 'sp-console', class: 'sp-console', html:
      '<div class="sp-console-head"><strong><i class="ph-bold ph-terminal-window"></i> Console</strong>' +
      '<div class="sp-chips" id="sp-console-filters"><button data-f="all" class="on">All</button><button data-f="error">Errors</button><button data-f="warn">Warnings</button><button data-f="log">Logs</button></div>' +
      '<span class="sp-st-spacer"></span><label class="sp-switch"><input type="checkbox" id="sp-pv-preserve"><span>Preserve</span></label>' +
      '<button type="button" class="sp-icon-btn" id="sp-console-clear" title="Clear console" aria-label="Clear console"><i class="ph-bold ph-trash"></i></button></div>' +
      '<div id="sp-console-list" class="sp-console-list" role="log" aria-live="polite"></div>' +
      '<form id="sp-console-form" class="sp-console-form" autocomplete="off"><span>›</span><input id="sp-console-input" spellcheck="false" placeholder="Evaluate JavaScript in the preview…" aria-label="Evaluate JavaScript in the preview"></form>' });

    const header = panel.firstElementChild;
    header.insertAdjacentElement('afterend', bar);
    stage.insertAdjacentElement('afterend', consolePanel);

    // wire
    const $ = (id) => document.getElementById(id);
    $('sp-pv-reload').addEventListener('click', () => P.run(true));
    $('sp-pv-device').value = SP.prefs.get('device');
    $('sp-pv-device').addEventListener('change', (e) => { SP.prefs.set('device', e.target.value); applyDevice(); });
    $('sp-pv-rotate').addEventListener('click', () => { SP.prefs.set('landscape', !SP.prefs.get('landscape')); applyDevice(); });
    $('sp-pv-auto').checked = !!SP.prefs.get('autoRun');
    $('sp-pv-auto').addEventListener('change', (e) => { SP.prefs.set('autoRun', e.target.checked); if (e.target.checked) P.run(true); });
    $('sp-pv-preserve').checked = !!SP.prefs.get('preserveLog');
    $('sp-pv-preserve').addEventListener('change', (e) => SP.prefs.set('preserveLog', e.target.checked));
    $('sp-pv-console').addEventListener('click', () => P.setConsole(!SP.prefs.get('consoleOpen')));
    $('sp-console-clear').addEventListener('click', clearConsole);
    $('sp-pv-newtab').addEventListener('click', () => {
      const blob = new Blob([SP.getCode() || EMPTY], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    });
    $('sp-console-filters').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-f]'); if (!b) return;
      state.filter = b.dataset.f;
      $('sp-console-filters').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
      renderConsole();
    });
    const history = []; let hi = 0;
    $('sp-console-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = $('sp-console-input'); const code = input.value.trim(); if (!code) return;
      history.push(code); hi = history.length; input.value = '';
      pushLog('input', '› ' + code);
      const f2 = frame();
      if (f2 && f2.contentWindow) f2.contentWindow.postMessage({ __nexusStudioEval: true, code }, '*');
    });
    $('sp-console-input').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' && hi > 0) { e.preventDefault(); e.target.value = history[--hi] || ''; }
      if (e.key === 'ArrowDown') { e.preventDefault(); e.target.value = history[++hi] || ''; if (hi >= history.length) hi = history.length; }
    });

    if (typeof ResizeObserver === 'function') new ResizeObserver(SP.debounce(applyDevice, 60)).observe(stage);
    P.setConsole(!!SP.prefs.get('consoleOpen'));
    applyDevice(); renderConsole();
  }

  SP.nexusOnReady(() => {
    build();
    // Re-run once Monaco is ready so the first frame already has console capture.
    SP.on('editor:ready', () => P.run(true));
  });
})();
