/* Nexus Studio Pro – Monaco editor.
 * Replaces the plain <textarea id="studio-code-editor"> with Monaco while keeping the textarea as a
 * compatibility facade: value / disabled / selection / focus / events all proxy to Monaco, so the
 * existing realtime sync, autosave, presence and conflict logic keeps working untouched. */
(function () {
  'use strict';
  const SP = window.NexusStudioPro;
  const MONACO_BASE = 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.2/min';

  /* ---------- loader ---------- */
  let monacoPromise = null;
  SP.loadMonaco = () => {
    if (window.monaco && window.monaco.editor) return Promise.resolve(window.monaco);
    if (monacoPromise) return monacoPromise;
    monacoPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = MONACO_BASE + '/vs/loader.js';
      script.onload = () => {
        const amdRequire = window.require;
        amdRequire.config({ paths: { vs: MONACO_BASE + '/vs' } });
        window.MonacoEnvironment = {
          getWorkerUrl: () => URL.createObjectURL(new Blob([
            'self.MonacoEnvironment={baseUrl:"' + MONACO_BASE + '/"};importScripts("' + MONACO_BASE + '/vs/base/worker/workerMain.js");'
          ], { type: 'text/javascript' }))
        };
        amdRequire(['vs/editor/editor.main'], () => resolve(window.monaco), reject);
      };
      script.onerror = () => { monacoPromise = null; reject(new Error('Monaco could not be downloaded (offline?).')); };
      document.head.appendChild(script);
    });
    return monacoPromise;
  };

  const nativeValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
  const nativeDisabled = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'disabled');
  let mounting = false;

  /* ---------- theme ---------- */
  function defineThemes(monaco) {
    monaco.editor.defineTheme('nexus-dark', {
      base: 'vs-dark', inherit: true,
      rules: [
        { token: 'comment', foreground: '5c7a99', fontStyle: 'italic' },
        { token: 'tag', foreground: '67e8f9' }, { token: 'attribute.name', foreground: 'c4b5fd' },
        { token: 'attribute.value', foreground: 'fcd34d' }, { token: 'keyword', foreground: 'f472b6' },
        { token: 'string', foreground: '86efac' }, { token: 'number', foreground: 'fdba74' }
      ],
      colors: {
        'editor.background': '#07111e', 'editor.lineHighlightBackground': '#0d1b2f',
        'editorLineNumber.foreground': '#3b5170', 'editorLineNumber.activeForeground': '#67e8f9',
        'editorCursor.foreground': '#67e8f9', 'editor.selectionBackground': '#22d3ee33',
        'editorIndentGuide.background1': '#14233a', 'editorWidget.background': '#0b1628',
        'editorSuggestWidget.background': '#0b1628', 'minimap.background': '#07111e'
      }
    });
  }

  /* ---------- snippet completions ---------- */
  function registerCompletions(monaco) {
    ['html', 'css', 'javascript'].forEach((lang) => {
      monaco.languages.registerCompletionItemProvider(lang, {
        provideCompletionItems(model, position) {
          const word = model.getWordUntilPosition(position);
          const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn };
          return {
            suggestions: SP.snippets.map((s) => ({
              label: 'nx-' + s.label, kind: monaco.languages.CompletionItemKind.Snippet, detail: s.detail,
              documentation: { value: '```\n' + s.body.replace(/\$\{\d+:?([^}]*)\}/g, '$1').replace(/\$\d/g, '') + '\n```' },
              insertText: s.body, insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet, range
            }))
          };
        }
      });
    });
  }

  /* ---------- remote collaborator cursors (replaces the textarea overlay) ---------- */
  let remoteDecorations = [];
  let remoteStyle = null;
  const remoteRules = new Map();
  function remoteClass(uid, name, color) {
    const key = String(uid).replace(/[^a-zA-Z0-9]/g, '').slice(0, 24) || 'u';
    const cls = 'sp-rc-' + key;
    const safeName = String(name || 'Teammate').replace(/["\\\n<>]/g, '').slice(0, 24);
    const rule = '.' + cls + '{border-left:2px solid ' + color + ';margin-left:-1px;position:relative}.' + cls + '::after{content:"' + safeName + '";position:absolute;top:-17px;left:-2px;font:700 10px system-ui;padding:1px 6px;border-radius:6px 6px 6px 0;background:' + color + ';color:#04141a;white-space:nowrap;pointer-events:none;z-index:5}';
    if (remoteRules.get(cls) !== rule) {
      remoteRules.set(cls, rule);
      if (!remoteStyle) { remoteStyle = document.createElement('style'); remoteStyle.id = 'sp-remote-cursor-styles'; document.head.appendChild(remoteStyle); }
      remoteStyle.textContent = Array.from(remoteRules.values()).join('\n');
    }
    return cls;
  }
  window.nexusStudioRenderRemoteCursors = function (value) {
    const editor = SP.editor;
    if (!editor) return;
    const presence = value || (typeof nexusStudioPresenceValue !== 'undefined' ? nexusStudioPresenceValue : {});
    const model = editor.getModel();
    const now = Date.now();
    const next = [];
    Object.entries(presence || {}).forEach(([uid, sessions]) => {
      if (!sessions || typeof sessions !== 'object') return;
      Object.entries(sessions).forEach(([clientId, s]) => {
        if (!s || clientId === (typeof nexusStudioPresenceClientId !== 'undefined' ? nexusStudioPresenceClientId : '')) return;
        if (!Number.isFinite(Number(s.line)) || !Number.isFinite(Number(s.column))) return;
        if (now - (Number(s.updatedAt) || Number(s.connectedAt) || now) > 10 * 60 * 1000) return;
        const line = Math.min(model.getLineCount(), Math.max(1, Number(s.line)));
        const col = Math.min(model.getLineMaxColumn(line), Math.max(1, Number(s.column)));
        const color = typeof nexusStudioCursorColor === 'function' ? nexusStudioCursorColor(uid) : '#22d3ee';
        const typing = s.typing === true && now - (Number(s.updatedAt) || 0) < 1800;
        const cls = remoteClass(uid, (s.name || 'Teammate') + (typing ? ' ✎' : ''), color);
        next.push({ range: new window.monaco.Range(line, col, line, col), options: { beforeContentClassName: cls, stickiness: 1, hoverMessage: { value: '**' + (s.name || 'Teammate') + '** · L' + line + ':C' + col } } });
      });
    });
    remoteDecorations = editor.deltaDecorations(remoteDecorations, next);
  };

  /* ---------- status bar ---------- */
  function buildStatusBar(area, editor, monaco) {
    const bar = SP.el('div', { class: 'sp-statusbar', 'aria-live': 'off' });
    const pos = SP.el('span', { class: 'sp-st-pos', text: 'Ln 1, Col 1' });
    const sel = SP.el('span', { class: 'sp-st-sel' });
    const size = SP.el('span', { class: 'sp-st-size' });
    const problems = SP.el('button', { class: 'sp-st-problems', type: 'button', title: 'Show problems (F8)' });
    const lang = SP.el('span', { text: 'HTML' });
    const readonly = SP.el('span', { class: 'sp-st-ro hidden', text: 'READ-ONLY' });
    bar.append(pos, sel, size, SP.el('span', { class: 'sp-st-spacer' }), readonly, problems, lang, SP.el('span', { text: 'Spaces: 2' }), SP.el('span', { text: 'UTF-8' }));
    area.insertAdjacentElement('afterend', bar);
    const update = () => {
      const p = editor.getPosition(); const s = editor.getSelection(); const model = editor.getModel();
      pos.textContent = 'Ln ' + p.lineNumber + ', Col ' + p.column;
      const chars = s && !s.isEmpty() ? model.getValueInRange(s).length : 0;
      sel.textContent = chars ? chars + ' selected' : '';
      const text = model.getValue();
      size.textContent = model.getLineCount() + ' lines · ' + SP.formatBytes(new Blob([text]).size) + (text.length > 250000 ? ' ⚠ over 250 KB limit' : '');
      readonly.classList.toggle('hidden', !editor.getOption(monaco.editor.EditorOption.readOnly));
    };
    const updateProblems = () => {
      const markers = monaco.editor.getModelMarkers({ resource: editor.getModel().uri });
      const errors = markers.filter((m) => m.severity === monaco.MarkerSeverity.Error).length;
      const warnings = markers.filter((m) => m.severity === monaco.MarkerSeverity.Warning).length;
      problems.innerHTML = '<i class="ph-bold ph-x-circle"></i> ' + errors + ' <i class="ph-bold ph-warning"></i> ' + warnings;
      problems.className = 'sp-st-problems' + (errors ? ' has-errors' : warnings ? ' has-warnings' : '');
    };
    problems.addEventListener('click', () => { editor.focus(); editor.trigger('sp', 'editor.action.marker.next', null); });
    editor.onDidChangeCursorSelection(update);
    editor.onDidChangeModelContent(update);
    editor.onDidChangeConfiguration(update);
    monaco.editor.onDidChangeMarkers(updateProblems);
    update(); updateProblems();
    return { update };
  }

  /* ---------- textarea facade ---------- */
  function installFacade(ta, editor, monaco, state) {
    const model = editor.getModel();
    Object.defineProperty(ta, 'value', {
      configurable: true,
      get() { return model.getValue(); },
      set(next) {
        const text = String(next == null ? '' : next);
        if (model.getValue() !== text) {
          state.applying = true;
          const prev = editor.getPosition();
          model.pushEditOperations([], [{ range: model.getFullModelRange(), text }], () => null);
          if (prev) editor.setPosition(model.validatePosition(prev));
          state.applying = false;
        }
        nativeValue.set.call(ta, text);
      }
    });
    Object.defineProperty(ta, 'disabled', {
      configurable: true,
      get() { return nativeDisabled.get.call(ta); },
      set(flag) {
        nativeDisabled.set.call(ta, !!flag);
        editor.updateOptions({ readOnly: !!flag, domReadOnly: !!flag });
        SP.emit('readonly', !!flag);
      }
    });
    const offsetAt = (pos) => model.getOffsetAt(pos);
    Object.defineProperty(ta, 'selectionStart', {
      configurable: true,
      get() { const s = editor.getSelection(); return s ? offsetAt(s.getStartPosition()) : 0; },
      set(n) { const p = model.getPositionAt(n); editor.setSelection(new monaco.Selection(p.lineNumber, p.column, p.lineNumber, p.column)); }
    });
    Object.defineProperty(ta, 'selectionEnd', {
      configurable: true,
      get() { const s = editor.getSelection(); return s ? offsetAt(s.getEndPosition()) : 0; },
      set() { /* handled with selectionStart/setSelectionRange */ }
    });
    ta.setSelectionRange = (a, b) => {
      const p1 = model.getPositionAt(a), p2 = model.getPositionAt(b);
      editor.setSelection(new monaco.Selection(p1.lineNumber, p1.column, p2.lineNumber, p2.column));
    };
    ta.focus = () => editor.focus();
    Object.defineProperty(ta, 'scrollTop', { configurable: true, get: () => editor.getScrollTop(), set: (v) => editor.setScrollTop(v) });
    Object.defineProperty(ta, 'scrollLeft', { configurable: true, get: () => editor.getScrollLeft(), set: (v) => editor.setScrollLeft(v) });
    // The legacy code uses `editor.matches(':focus')` to avoid clobbering what the user is typing.
    const nativeMatches = ta.matches.bind(ta);
    ta.matches = (selector) => (selector === ':focus' ? editor.hasTextFocus() : nativeMatches(selector));
  }

  /* ---------- mount ---------- */
  async function mount() {
    const ta = SP.textarea();
    if (!ta || SP.editor || mounting) return;
    const area = ta.closest('.nexus-studio-editor-area');
    if (!area) return;
    mounting = true;
    area.classList.add('sp-loading');
    try {
      const monaco = await SP.loadMonaco();
      if (SP.editor) return;
      defineThemes(monaco);
      registerCompletions(monaco);
      const host = SP.el('div', { class: 'sp-monaco-host', id: 'sp-monaco-host' });
      area.appendChild(host);
      const editor = monaco.editor.create(host, {
        value: ta.value || '', language: 'html', theme: SP.prefs.get('theme'),
        automaticLayout: true, fontSize: SP.prefs.get('fontSize'), lineNumbers: SP.prefs.get('lineNumbers'),
        fontFamily: "'JetBrains Mono','Fira Code',ui-monospace,SFMono-Regular,Menlo,monospace", fontLigatures: !!SP.prefs.get('ligatures'),
        wordWrap: SP.prefs.get('wrap'), minimap: { enabled: !!SP.prefs.get('minimap'), scale: 1, renderCharacters: false },
        tabSize: 2, insertSpaces: true, detectIndentation: false, scrollBeyondLastLine: false, smoothScrolling: true,
        cursorSmoothCaretAnimation: 'on', cursorBlinking: 'smooth', bracketPairColorization: { enabled: true },
        guides: { bracketPairs: true, indentation: true }, formatOnPaste: true, renderWhitespace: 'selection',
        padding: { top: 12, bottom: 12 }, readOnly: ta.disabled, domReadOnly: ta.disabled, mouseWheelZoom: true,
        quickSuggestions: { other: true, comments: false, strings: true }, suggestOnTriggerCharacters: true,
        linkedEditing: true, autoClosingBrackets: 'always', autoClosingQuotes: 'always', autoSurround: 'languageDefined',
        stickyScroll: { enabled: true }, accessibilitySupport: 'auto', fixedOverflowWidgets: true, renderLineHighlight: 'all'
      });
      const state = { applying: false };
      SP.editor = editor; SP.monaco = monaco; SP.editorState = state;
      installFacade(ta, editor, monaco, state);

      // Monaco -> legacy listeners (autosave, realtime sync, presence, cursor publishing)
      editor.onDidChangeModelContent(() => {
        if (state.applying) return;
        nativeValue.set.call(ta, editor.getValue());
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      });
      editor.onDidChangeCursorSelection((e) => { if (e.source !== 'api') ta.dispatchEvent(new Event('select')); });
      editor.onDidBlurEditorWidget(() => ta.dispatchEvent(new Event('blur')));

      // Shortcuts
      const KM = monaco.KeyMod, KC = monaco.KeyCode;
      const click = (action) => { const b = document.querySelector('[data-click="' + action + '"]'); if (b) b.click(); else if (typeof window[action] === 'function') window[action](); };
      editor.addCommand(KM.CtrlCmd | KC.KeyS, () => click('saveStudioCodeNow'));
      editor.addCommand(KM.CtrlCmd | KC.Enter, () => SP.preview && SP.preview.run(true));
      editor.addAction({ id: 'sp.wrap', label: 'Studio: Toggle word wrap', keybindings: [KM.Alt | KC.KeyZ], run: () => SP.prefs.set('wrap', SP.prefs.get('wrap') === 'on' ? 'off' : 'on') });
      editor.addAction({ id: 'sp.ai', label: 'Studio: Ask AI Copilot', keybindings: [KM.CtrlCmd | KM.Shift | KC.KeyI], run: () => SP.ai && SP.ai.open() });
      editor.addAction({ id: 'sp.share', label: 'Studio: Share preview link', run: () => SP.workbench && SP.workbench.share() });
      editor.addAction({ id: 'sp.templates', label: 'Studio: Browse templates', run: () => SP.workbench && SP.workbench.openTemplates() });
      editor.addAction({ id: 'sp.changes', label: 'Studio: Show changes since last save', run: () => SP.workbench && SP.workbench.showChanges() });
      editor.addAction({ id: 'sp.download', label: 'Studio: Download as .html', run: () => SP.workbench && SP.workbench.download() });

      SP.status = buildStatusBar(area, editor, monaco);
      ta.classList.add('sp-ta-hidden');
      area.classList.remove('sp-loading'); area.classList.add('sp-ready');

      // React to preference changes
      SP.on('pref:theme', (v) => monaco.editor.setTheme(v));
      SP.on('pref:fontSize', (v) => editor.updateOptions({ fontSize: v }));
      SP.on('pref:wrap', (v) => editor.updateOptions({ wordWrap: v }));
      SP.on('pref:minimap', (v) => editor.updateOptions({ minimap: { enabled: !!v } }));
      SP.on('pref:ligatures', (v) => editor.updateOptions({ fontLigatures: !!v }));

      // Pick up code that arrived before Monaco finished loading, then refresh remote carets.
      if (SP.activeProject()) { const code = String(SP.activeProject().code || ''); if (!editor.hasTextFocus() && editor.getValue() !== code && !(typeof nexusStudioLocalDirty !== 'undefined' && nexusStudioLocalDirty)) ta.value = code; }
      window.nexusStudioRenderRemoteCursors();
      SP.emit('editor:ready', editor);
    } catch (error) {
      console.warn('[StudioPro] Falling back to the plain editor:', error);
      area.classList.remove('sp-loading');
      SP.toast('Plain editor active', 'Monaco could not load, so the basic editor is being used.', 'ph-warning', 'amber');
    } finally {
      mounting = false;
    }
  }
  SP.mountEditor = mount;

  /* ---------- diff viewer (AI edits, version compare) ---------- */
  SP.showDiff = async ({ title, original, modified, acceptLabel, onAccept, readOnly }) => {
    const monaco = await SP.loadMonaco();
    const host = SP.el('div', { class: 'sp-diff-host' });
    const actions = SP.el('div', { class: 'sp-diff-actions' });
    const wrap = SP.el('div', { class: 'sp-diff-wrap' }, [host, actions]);
    const modal = SP.modal({ title: title || 'Review changes', icon: 'ph-git-diff', body: wrap, wide: true, onClose: () => diff.dispose() });
    const diff = monaco.editor.createDiffEditor(host, {
      theme: SP.prefs.get('theme'), automaticLayout: true, renderSideBySide: window.innerWidth > 900,
      readOnly: true, originalEditable: false, fontSize: 13, minimap: { enabled: false }, scrollBeyondLastLine: false
    });
    diff.setModel({ original: monaco.editor.createModel(original, 'html'), modified: monaco.editor.createModel(modified, 'html') });
    const changes = () => (diff.getLineChanges() || []).length;
    const summary = SP.el('span', { class: 'sp-diff-summary', text: 'Computing…' });
    actions.appendChild(summary);
    let sideBySide = window.innerWidth > 900;
    const toggle = SP.el('button', { class: 'sp-btn', type: 'button', html: '<i class="ph-bold ph-columns"></i> Side by side / inline' });
    toggle.addEventListener('click', () => { sideBySide = !sideBySide; diff.updateOptions({ renderSideBySide: sideBySide }); });
    actions.appendChild(toggle);
    if (!readOnly && onAccept) {
      const reject = SP.el('button', { class: 'sp-btn', type: 'button', text: 'Discard' });
      const accept = SP.el('button', { class: 'sp-btn sp-btn-primary', type: 'button', html: '<i class="ph-bold ph-check"></i> ' + SP.escapeHtml(acceptLabel || 'Apply changes') });
      reject.addEventListener('click', modal.close);
      accept.addEventListener('click', () => { modal.close(); onAccept(); });
      actions.append(reject, accept);
    }
    diff.onDidUpdateDiff(() => { const n = changes(); summary.textContent = n ? n + ' change block' + (n === 1 ? '' : 's') : 'No differences'; });
    return modal;
  };

  /* ---------- lifecycle: mount lazily when the editor becomes visible ---------- */
  SP.nexusOnReady(() => {
    const shell = document.getElementById('studio-editor-shell');
    if (!shell) return;
    const check = () => { if (!shell.classList.contains('hidden') && SP.textarea() && !SP.editor) mount(); };
    new MutationObserver(check).observe(shell, { attributes: true, attributeFilter: ['class'] });
    check();
  });
})();
