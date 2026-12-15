/* Nexus Studio Pro – core: namespace, preferences, helpers, event bus, template catalogue.
 * Loaded after the main application scripts (shares their global scope). */
(function () {
  'use strict';

  const SP = (window.NexusStudioPro = window.NexusStudioPro || {});
  SP.version = '2.0.0';

  /* ---------- tiny utilities ---------- */
  SP.$ = (sel, root) => (root || document).querySelector(sel);
  SP.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  SP.escapeHtml = (value) => String(value == null ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  SP.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  SP.formatBytes = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(2) + ' MB');
  SP.toast = (title, message, icon, color) => {
    if (typeof window.showToast === 'function') window.showToast(title, message || '', icon || 'ph-check-circle', color || 'cyan');
  };
  SP.el = (tag, props, children) => {
    const node = document.createElement(tag);
    Object.entries(props || {}).forEach(([k, v]) => {
      if (k === 'class') node.className = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
    });
    (children || []).forEach((c) => c && node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c));
    return node;
  };

  /* ---------- event bus ---------- */
  const listeners = {};
  SP.on = (name, fn) => { (listeners[name] = listeners[name] || []).push(fn); return () => { listeners[name] = (listeners[name] || []).filter((f) => f !== fn); }; };
  SP.emit = (name, payload) => (listeners[name] || []).slice().forEach((fn) => { try { fn(payload); } catch (e) { console.warn('[StudioPro]', name, e); } });

  /* ---------- preferences (per browser) ---------- */
  const PREF_KEY = 'nexus_studio_pro_prefs_v2';
  const defaults = {
    theme: 'nexus-dark', fontSize: 14, wrap: 'off', minimap: true, ligatures: true,
    device: 'responsive', landscape: false, autoRun: true, preserveLog: false,
    orient: 'columns', split: 46, consoleOpen: false, lineNumbers: 'on'
  };
  let prefs = Object.assign({}, defaults);
  try { prefs = Object.assign(prefs, JSON.parse(localStorage.getItem(PREF_KEY) || '{}')); } catch (_) { /* ignore */ }
  SP.prefs = {
    get: (key) => prefs[key],
    all: () => Object.assign({}, prefs),
    set: (key, value) => {
      prefs[key] = value;
      try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (_) { /* storage full */ }
      SP.emit('pref:' + key, value);
      SP.emit('pref', { key, value });
    }
  };

  /* ---------- HTML snippets (also offered as editor completions) ---------- */
  SP.snippets = [
    { label: 'html5', detail: 'HTML5 boilerplate', body: '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>${1:Title}</title>\n<style>\n  $2\n</style>\n</head>\n<body>\n  $0\n<script>\n\n</script>\n</body>\n</html>' },
    { label: 'canvas-loop', detail: 'Canvas + requestAnimationFrame loop', body: '<canvas id="c"></canvas>\n<script>\nconst c = document.getElementById("c"), ctx = c.getContext("2d");\nfunction resize() { c.width = innerWidth; c.height = innerHeight; }\naddEventListener("resize", resize); resize();\nfunction frame(t) {\n  ctx.clearRect(0, 0, c.width, c.height);\n  $0\n  requestAnimationFrame(frame);\n}\nrequestAnimationFrame(frame);\n</script>' },
    { label: 'fetch-json', detail: 'fetch() JSON with error handling', body: 'async function ${1:load}() {\n  try {\n    const res = await fetch(${2:"https://api.example.com/data"});\n    if (!res.ok) throw new Error("HTTP " + res.status);\n    const data = await res.json();\n    console.log(data);\n    $0\n  } catch (err) {\n    console.error(err);\n  }\n}' },
    { label: 'flex-center', detail: 'Center content with flexbox', body: 'display: flex;\nalign-items: center;\njustify-content: center;' },
    { label: 'grid-auto', detail: 'Responsive auto-fit grid', body: 'display: grid;\ngap: ${1:16px};\ngrid-template-columns: repeat(auto-fit, minmax(${2:220px}, 1fr));' },
    { label: 'glass-card', detail: 'Glassmorphism card', body: 'background: rgba(255,255,255,.06);\nborder: 1px solid rgba(255,255,255,.12);\nborder-radius: 20px;\nbackdrop-filter: blur(14px);\nbox-shadow: 0 20px 50px rgba(0,0,0,.35);' },
    { label: 'keyframes-fade', detail: 'Fade-in keyframes', body: '@keyframes fadeIn {\n  from { opacity: 0; transform: translateY(8px); }\n  to { opacity: 1; transform: none; }\n}\n.${1:fade} { animation: fadeIn .4s ease both; }' },
    { label: 'localstorage-state', detail: 'Persisted state helper', body: 'const store = {\n  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },\n  set: (k, v) => localStorage.setItem(k, JSON.stringify(v))\n};' },
    { label: 'game-loop', detail: 'Fixed-timestep game loop', body: 'let last = 0, acc = 0; const STEP = 1000 / 60;\nfunction loop(now) {\n  acc += Math.min(100, now - last); last = now;\n  while (acc >= STEP) { update(STEP / 1000); acc -= STEP; }\n  render();\n  requestAnimationFrame(loop);\n}\nfunction update(dt) { $1 }\nfunction render() { $0 }\nrequestAnimationFrame(loop);' },
    { label: 'pointer-drag', detail: 'Pointer drag handler', body: 'let dragging = false, sx = 0, sy = 0;\n${1:el}.addEventListener("pointerdown", (e) => { dragging = true; sx = e.clientX; sy = e.clientY; e.target.setPointerCapture(e.pointerId); });\n${1:el}.addEventListener("pointermove", (e) => { if (!dragging) return; const dx = e.clientX - sx, dy = e.clientY - sy; $0 });\n${1:el}.addEventListener("pointerup", () => (dragging = false));' }
  ];

  /* ---------- templates ---------- */
  const FALLBACK_TEMPLATE = {
    id: 'starter', name: 'Starter', icon: 'ph-rocket-launch', category: 'basics',
    description: 'A clean page with a button and console logging.',
    code: '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>{{PROJECT_NAME}}</title>\n<style>\n  body { margin: 0; min-height: 100vh; display: grid; place-items: center; font: 16px system-ui, sans-serif; background: #0b1020; color: #e2e8f0; }\n</style>\n</head>\n<body>\n  <main><h1>{{PROJECT_NAME}}</h1><p>Your Nexus Studio project is ready.</p></main>\n<script>\n  console.log("Hello from Nexus Studio");\n</script>\n</body>\n</html>\n'
  };
  SP.templates = [FALLBACK_TEMPLATE];
  SP.templateCode = (id, projectName) => {
    const tpl = SP.templates.find((t) => t.id === id) || SP.templates[0];
    const safe = String(projectName || 'Nexus Project').replace(/[<>&"']/g, '').slice(0, 70);
    return String(tpl.code).replace(/\{\{PROJECT_NAME\}\}/g, safe);
  };
  SP.loadTemplates = async () => {
    try {
      const res = await fetch('/api/studio/templates', { credentials: 'same-origin' });
      const data = await res.json();
      if (Array.isArray(data.templates) && data.templates.length) {
        SP.templates = data.templates;
        SP.emit('templates', SP.templates);
      }
    } catch (error) {
      console.warn('[StudioPro] templates unavailable, using built-in starter', error);
    }
    return SP.templates;
  };

  /* Keep the "new project" template picker populated. */
  SP.populateTemplateSelect = () => {
    const select = document.getElementById('studio-new-project-template');
    if (!select) return;
    const current = select.value;
    select.innerHTML = SP.templates.map((t) => '<option value="' + SP.escapeHtml(t.id) + '">' + SP.escapeHtml(t.name) + '</option>').join('');
    if (current && SP.templates.some((t) => t.id === current)) select.value = current;
  };
  SP.on('templates', SP.populateTemplateSelect);

  /* ---------- helpers shared by other modules ---------- */
  SP.activeProject = () => (typeof nexusActiveStudio !== 'undefined' ? nexusActiveStudio : null);
  SP.textarea = () => document.getElementById('studio-code-editor');
  SP.getCode = () => { const ta = SP.textarea(); return ta ? ta.value : ''; };
  /** Replace the whole document as ONE undoable edit and trigger autosave/preview. */
  SP.setCode = (code, source) => {
    if (SP.editor) {
      const model = SP.editor.getModel();
      SP.editor.pushUndoStop();
      SP.editor.executeEdits(source || 'studio-pro', [{ range: model.getFullModelRange(), text: code, forceMoveMarkers: true }]);
      SP.editor.pushUndoStop();
    } else {
      const ta = SP.textarea();
      if (ta) { ta.value = code; ta.dispatchEvent(new Event('input', { bubbles: true })); }
    }
  };
  SP.canEdit = () => { const ta = SP.textarea(); return !!ta && !ta.disabled; };
  SP.safetySnapshot = (code, reason) => { try { if (typeof window.nexusStudioStoreSafetySnapshot === 'function') window.nexusStudioStoreSafetySnapshot(code, reason); } catch (_) { /* optional */ } };

  /* ---------- tiny modal helper ---------- */
  SP.modal = ({ title, icon, body, wide, onClose }) => {
    const backdrop = SP.el('div', { class: 'sp-modal-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': title });
    const panel = SP.el('div', { class: 'sp-modal' + (wide ? ' sp-modal-wide' : '') });
    const head = SP.el('div', { class: 'sp-modal-head' }, [
      SP.el('div', { class: 'sp-modal-title', html: '<i class="ph-fill ' + (icon || 'ph-sparkle') + '"></i> ' + SP.escapeHtml(title) }),
      SP.el('button', { class: 'sp-icon-btn', type: 'button', 'aria-label': 'Close', html: '<i class="ph-bold ph-x"></i>' })
    ]);
    const content = SP.el('div', { class: 'sp-modal-body' });
    if (typeof body === 'string') content.innerHTML = body; else if (body) content.appendChild(body);
    panel.append(head, content); backdrop.appendChild(panel);
    const close = () => { backdrop.remove(); document.removeEventListener('keydown', onKey, true); if (onClose) onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    head.querySelector('button').addEventListener('click', close);
    backdrop.addEventListener('mousedown', (e) => { if (e.target === backdrop) close(); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(backdrop);
    return { backdrop, panel, content, close };
  };

  SP.nexusOnReady = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn, { once: true }) : fn());
  SP.nexusOnReady(() => { SP.loadTemplates(); SP.populateTemplateSelect(); });
})();
