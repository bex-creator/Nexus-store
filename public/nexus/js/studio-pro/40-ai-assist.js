/* Nexus Studio Pro – AI Copilot.
 * Context-aware assistant docked beside the editor. Edits are always shown as a diff first and are
 * applied as a single undoable change (with a safety snapshot), so AI can never silently overwrite work. */
(function () {
  'use strict';
  const SP = window.NexusStudioPro;
  const MAX_DOC = 48000;

  const QUICK = [
    { label: 'Explain', icon: 'ph-chat-circle-text', mode: 'explain', prompt: 'Explain what this code does, how it is structured, and anything notable or risky.' },
    { label: 'Fix bugs', icon: 'ph-bug', mode: 'edit', prompt: 'Find and fix bugs in this code, including every error shown in the console output. Keep the behaviour and look otherwise identical.' },
    { label: 'Responsive', icon: 'ph-device-mobile', mode: 'edit', prompt: 'Make the layout fully responsive from 320px phones to wide desktops, with touch-friendly controls.' },
    { label: 'Polish UI', icon: 'ph-paint-brush', mode: 'edit', prompt: 'Polish the visual design: spacing, typography, colour harmony, subtle animations and hover/focus states. Do not change functionality.' },
    { label: 'Accessibility', icon: 'ph-wheelchair', mode: 'edit', prompt: 'Improve accessibility: semantic HTML, labels, ARIA where needed, keyboard support, focus styles and colour contrast.' },
    { label: 'Clean up', icon: 'ph-broom', mode: 'edit', prompt: 'Refactor for readability and performance, add concise comments, and remove dead code without changing behaviour.' }
  ];

  const SYSTEM = [
    'You are Nexus Studio Copilot, an expert front-end engineer inside a browser code studio.',
    'The project is ONE self-contained HTML file (HTML + CSS + JavaScript, no build tools, no server).',
    'Rules for code changes: reply with (1) a short summary of at most 5 bullet points, then (2) the COMPLETE updated file inside a single ```html fenced block.',
    'Never truncate, never write placeholders like "...rest of code", keep unrelated code exactly as it was, and never invent API keys.',
    'Prefer vanilla JS; use well-known CDN libraries only when really needed.'
  ].join(' ');
  const SYSTEM_SELECTION = [
    'You are Nexus Studio Copilot, an expert front-end engineer inside a browser code studio.',
    'The user selected a snippet of their single-file HTML project. Reply with (1) a one or two sentence summary, then (2) ONLY the replacement for the selected snippet inside a single fenced block.',
    'Do not repeat code outside the selection. Never use placeholders.'
  ].join(' ');
  const SYSTEM_EXPLAIN = 'You are Nexus Studio Copilot. Explain the code clearly and concisely using short paragraphs and bullet points. Do NOT return the whole file; quote only small snippets when helpful.';

  const A = (SP.ai = { busy: false, histories: {} });
  let drawer = null;

  const md = (text) => {
    const safe = SP.escapeHtml(text)
      .replace(/```[a-z]*\n?([\s\S]*?)```/g, '<pre><code>$1</code></pre>')
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
    const lines = safe.split('\n'); const out = []; let inList = false;
    lines.forEach((l) => {
      const m = l.match(/^\s*[-*•]\s+(.*)$/);
      if (m) { if (!inList) { out.push('<ul>'); inList = true; } out.push('<li>' + m[1] + '</li>'); }
      else { if (inList) { out.push('</ul>'); inList = false; } out.push(l.trim() ? '<p>' + l + '</p>' : ''); }
    });
    if (inList) out.push('</ul>');
    return out.join('');
  };

  function history() {
    const p = SP.activeProject();
    const key = (p && p.id) || '_';
    return (A.histories[key] = A.histories[key] || []);
  }

  function selectionInfo() {
    if (!SP.editor) return null;
    const sel = SP.editor.getSelection();
    if (!sel || sel.isEmpty()) return null;
    const model = SP.editor.getModel();
    const text = model.getValueInRange(sel);
    return { text, start: model.getOffsetAt(sel.getStartPosition()), end: model.getOffsetAt(sel.getEndPosition()) };
  }

  function extractCode(reply) {
    const closed = reply.match(/```[a-zA-Z]*\n([\s\S]*?)```/);
    if (closed) return { code: closed[1].replace(/\s+$/, '') + '\n', summary: reply.replace(closed[0], '').trim(), truncated: false };
    const open = reply.match(/```[a-zA-Z]*\n([\s\S]*)$/);
    if (open) return { code: open[1], summary: reply.slice(0, open.index).trim(), truncated: true };
    return { code: null, summary: reply.trim(), truncated: false };
  }

  function consoleErrors() {
    const st = SP.preview && SP.preview.state;
    if (!st) return '';
    return st.logs.filter((l) => l.level === 'error').slice(-8).map((l) => '- ' + l.text.slice(0, 300)).join('\n');
  }

  /* ---------- UI ---------- */
  function ensureDrawer() {
    if (drawer) return drawer;
    drawer = SP.el('aside', { id: 'sp-ai', class: 'sp-ai', 'aria-label': 'AI Copilot', html:
      '<div class="sp-ai-head"><div class="sp-ai-title"><i class="ph-fill ph-sparkle"></i> AI Copilot</div><span id="sp-ai-ctx" class="sp-ai-ctx"></span>' +
      '<button type="button" id="sp-ai-clear" class="sp-icon-btn" title="Clear conversation" aria-label="Clear conversation"><i class="ph-bold ph-eraser"></i></button>' +
      '<button type="button" id="sp-ai-close" class="sp-icon-btn" title="Close" aria-label="Close"><i class="ph-bold ph-x"></i></button></div>' +
      '<div class="sp-ai-quick" id="sp-ai-quick">' + QUICK.map((q, i) => '<button type="button" data-i="' + i + '"><i class="ph-bold ' + q.icon + '"></i> ' + q.label + '</button>').join('') + '</div>' +
      '<div class="sp-ai-log" id="sp-ai-log" aria-live="polite"></div>' +
      '<form class="sp-ai-form" id="sp-ai-form"><textarea id="sp-ai-input" rows="2" placeholder="Describe a change, e.g. “add a score counter and a restart button”" aria-label="Ask the AI Copilot"></textarea>' +
      '<button type="submit" class="sp-btn sp-btn-primary" id="sp-ai-send"><i class="ph-bold ph-paper-plane-tilt"></i></button></form>' +
      '<p class="sp-ai-note">Changes are previewed as a diff before anything is applied. Select code first to edit just that part.</p>' });
    document.body.appendChild(drawer);
    drawer.querySelector('#sp-ai-close').addEventListener('click', A.close);
    drawer.querySelector('#sp-ai-clear').addEventListener('click', () => { history().length = 0; renderLog(); });
    drawer.querySelector('#sp-ai-quick').addEventListener('click', (e) => {
      const b = e.target.closest('button[data-i]'); if (!b) return;
      const q = QUICK[Number(b.dataset.i)]; A.ask(q.prompt, q.mode);
    });
    drawer.querySelector('#sp-ai-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = drawer.querySelector('#sp-ai-input'); const text = input.value.trim(); if (!text) return;
      input.value = ''; A.ask(text, /^(explain|what|why|how)\b/i.test(text) ? 'explain' : 'edit');
    });
    drawer.querySelector('#sp-ai-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); drawer.querySelector('#sp-ai-form').requestSubmit(); }
      if (e.key === 'Escape') A.close();
    });
    return drawer;
  }

  function renderLog() {
    if (!drawer) return;
    const log = drawer.querySelector('#sp-ai-log');
    const items = history();
    if (!items.length) {
      log.innerHTML = '<div class="sp-ai-empty"><i class="ph-fill ph-sparkle"></i><strong>What should we build?</strong><span>Ask for features, fixes or explanations. Your code and console errors are included automatically.</span></div>';
      return;
    }
    log.innerHTML = '';
    items.forEach((m, idx) => {
      const bubble = SP.el('div', { class: 'sp-msg sp-msg-' + m.role + (m.error ? ' err' : '') });
      bubble.innerHTML = m.role === 'user' ? '<p>' + SP.escapeHtml(m.text) + '</p>' : md(m.text || '');
      if (m.pending) bubble.innerHTML = '<span class="sp-typing"><i></i><i></i><i></i></span>';
      if (m.proposal) {
        const row = SP.el('div', { class: 'sp-msg-actions' });
        const review = SP.el('button', { class: 'sp-btn sp-btn-sm sp-btn-primary', type: 'button', html: '<i class="ph-bold ph-git-diff"></i> Review &amp; apply' });
        review.addEventListener('click', () => A.review(idx));
        row.appendChild(review);
        if (m.truncated) row.appendChild(SP.el('span', { class: 'sp-muted', text: 'Reply looked cut off — review carefully.' }));
        bubble.appendChild(row);
      }
      log.appendChild(bubble);
    });
    log.scrollTop = log.scrollHeight;
  }

  function updateContext() {
    if (!drawer) return;
    const sel = selectionInfo();
    const ctx = drawer.querySelector('#sp-ai-ctx');
    ctx.textContent = sel ? 'Selection · ' + sel.text.length + ' chars' : 'Whole file';
    ctx.classList.toggle('sel', !!sel);
  }

  A.open = () => {
    ensureDrawer(); renderLog(); updateContext();
    drawer.classList.add('open');
    setTimeout(() => drawer.querySelector('#sp-ai-input').focus(), 120);
  };
  A.close = () => { if (drawer) drawer.classList.remove('open'); };

  A.review = (idx) => {
    const m = history()[idx]; if (!m || !m.proposal) return;
    const current = SP.getCode();
    let next = m.proposal.full;
    if (m.proposal.selection) {
      const s = m.proposal.selection;
      const at = current.slice(s.start, s.end) === s.text ? s.start : current.indexOf(s.text);
      if (at < 0) return SP.toast('Selection changed', 'The selected code was edited meanwhile. Select it again and re-run.', 'ph-warning', 'amber');
      next = current.slice(0, at) + m.proposal.code + current.slice(at + s.text.length);
    }
    SP.showDiff({
      title: 'AI proposal', original: current, modified: next, acceptLabel: 'Apply to project',
      onAccept: () => {
        if (!SP.canEdit()) return SP.toast('Read-only', 'You cannot edit this project.', 'ph-lock', 'amber');
        SP.safetySnapshot(current, 'Before AI edit');
        SP.setCode(next, 'ai');
        SP.toast('AI changes applied', 'Press Ctrl+Z to undo.', 'ph-sparkle', 'emerald');
      }
    });
  };

  A.ask = async (prompt, mode) => {
    if (A.busy) return;
    if (!SP.activeProject()) return SP.toast('Open a project first', 'The Copilot works on the project open in Studio.', 'ph-info', 'amber');
    if (typeof window.nexusAIRequest !== 'function') return SP.toast('AI unavailable', 'Nexus AI is not loaded.', 'ph-warning', 'amber');
    ensureDrawer(); if (!drawer.classList.contains('open')) A.open();
    const doc = SP.getCode();
    const sel = mode === 'edit' ? selectionInfo() : null;
    if (!sel && doc.length > MAX_DOC) {
      const items = history();
      items.push({ role: 'user', text: prompt }, { role: 'assistant', text: 'This file is ' + doc.length.toLocaleString() + ' characters, which is over the ' + MAX_DOC.toLocaleString() + ' character limit for whole-file AI edits. Select the section you want changed and ask again.', error: true });
      return renderLog();
    }
    const items = history();
    items.push({ role: 'user', text: prompt });
    const pending = { role: 'assistant', pending: true };
    items.push(pending); renderLog();
    A.busy = true; drawer.querySelector('#sp-ai-send').disabled = true;

    const errs = consoleErrors();
    const context = [
      'Request: ' + prompt,
      errs ? '\nConsole errors from the live preview:\n' + errs : '',
      sel ? '\nSelected snippet:\n```\n' + sel.text + '\n```\n\nFull file for context (do not return it):\n```html\n' + doc + '\n```' : '\nCurrent file:\n```html\n' + doc + '\n```'
    ].join('\n');
    const prior = items.slice(0, -2).filter((m) => !m.error && !m.pending).slice(-4).map((m) => ({ role: m.role, content: m.role === 'assistant' ? (m.text || '').slice(0, 1200) : m.text }));
    const messages = [{ role: 'system', content: mode === 'explain' ? SYSTEM_EXPLAIN : sel ? SYSTEM_SELECTION : SYSTEM }, ...prior, { role: 'user', content: context }];

    try {
      const reply = await window.nexusAIRequest(messages, { maxOutputTokens: mode === 'explain' ? 1400 : 12000, temperature: mode === 'explain' ? 0.4 : 0.25, timeoutMs: 120000 });
      const idx = items.indexOf(pending);
      if (mode === 'explain') {
        items[idx] = { role: 'assistant', text: reply };
      } else {
        const parsed = extractCode(reply);
        if (!parsed.code) items[idx] = { role: 'assistant', text: parsed.summary || reply };
        else {
          items[idx] = { role: 'assistant', text: parsed.summary || 'Here is the updated code.', truncated: parsed.truncated, proposal: { code: parsed.code.replace(/\n$/, sel ? '' : '\n'), full: parsed.code, selection: sel } };
          renderLog(); A.review(idx);
        }
      }
    } catch (error) {
      const idx = items.indexOf(pending);
      items[idx] = { role: 'assistant', text: String((error && error.message) || error), error: true };
    } finally {
      A.busy = false;
      if (drawer) drawer.querySelector('#sp-ai-send').disabled = false;
      renderLog();
    }
  };

  SP.nexusOnReady(() => {
    SP.on('editor:ready', (editor) => editor.onDidChangeCursorSelection(SP.debounce(updateContext, 120)));
    SP.on('readonly', () => updateContext());
  });
})();
