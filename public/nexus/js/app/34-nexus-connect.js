'use strict';
    // Nexus Connect is a local-first, explicit-action bridge between Store apps.
    // Messages are posted only to the selected Nexus Docs iframe; no private project data is broadcast to every app.
    const NEXUS_CONNECT_CHANNEL = 'nexus-connect-v1';
    const NEXUS_CONNECT_STUDIO_INBOX_KEY = 'nexus_connect_studio_inbox_v1';
    const nexusConnectRequestId = () => `nx-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,9)}`;
    const nexusConnectFindDocsApp = () => {
      const apps = Array.isArray(window.apps) ? window.apps : [];
      return apps.find(a => String(a.id) === 'nexus-docs' && a.visibility !== 'private') || apps.find(a => String(a.title || '').trim().toLowerCase() === 'nexus docs' && a.visibility !== 'private') || null;
    };
    window.nexusConnectRenderHub = () => {
      const host = document.getElementById('nexus-connect-installed-apps'); if (!host) return;
      const apps = nexusOsReadDesktopIds().map(nexusOsFindApp).filter(Boolean).slice(0, 24);
      host.innerHTML = apps.length ? apps.map(app => {
        const id = String(app.id);
        const icon = app.icon ? `<img src="${nexusOsEsc(app.icon)}" alt="" loading="lazy" class="w-full h-full rounded-xl object-cover">` : `<i class="ph-fill ${nexusOsEsc(nexusOsIconName(app.iconClass))}"></i>`;
        return `<article class="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[.025] p-3 min-w-0"><span class="grid h-10 w-10 place-items-center rounded-xl bg-white/5 text-cyan-100 text-lg shrink-0 overflow-hidden">${icon}</span><div class="min-w-0 flex-1"><p class="text-xs font-bold truncate">${nexusOsEsc(app.title || 'App')}</p><p class="text-[10px] text-slate-500 truncate">${nexusOsEsc(app.category || 'App')}</p></div><button data-click="nexusOsLaunchApp" data-arg="${nexusOsEsc(id)}" class="nexus-os-action shrink-0">Open</button></article>`;
      }).join('') : `<div class="sm:col-span-2 rounded-xl border border-dashed border-white/10 p-5 text-center"><p class="text-xs text-slate-400">No desktop apps yet.</p><button data-click="nexusOsOpenWindow" data-arg="store" class="nexus-os-action mt-3">Browse the Store</button></div>`;
    };
    window.nexusConnectOpenStudio = () => {
      window.nexusOsCloseShell();
      window.navigate('hub');
      setTimeout(() => { window.switchNexusHubTab?.('studio'); window.enterNexusStudio?.(); }, 220);
    };
    window.nexusConnectLaunchDocs = () => {
      const docs = nexusConnectFindDocsApp();
      if (!docs) { showModal('Nexus Docs not found', 'Publish or install a public app listing titled Nexus Docs (app ID nexus-docs is preferred), then try again.'); return; }
      window.nexusOsLaunchApp(docs.id);
    };
    window.nexusConnectSendToDocs = (documentData) => {
      const docs = nexusConnectFindDocsApp();
      if (!docs) { showModal('Nexus Docs not found', 'Publish Nexus Docs in the Store before sending documents to it.'); return; }
      if (!nexusOsHasAppAccess(docs)) { showModal('Nexus Docs access required', 'Open its Store listing and obtain access before connecting it.'); return; }
      const payload = {
        channel: NEXUS_CONNECT_CHANNEL,
        version: 1,
        type: 'open-document',
        requestId: nexusConnectRequestId(),
        sentAt: Date.now(),
        sender: { appId: 'nexus-store', title: 'Nexus Store', uid: currentUser?.uid || null },
        payload: {
          documentName: String(documentData?.documentName || 'Nexus document').slice(0,160),
          content: String(documentData?.content || '').slice(0,60000),
          projectName: String(documentData?.projectName || '').slice(0,100),
          source: documentData?.source && typeof documentData.source === 'object' ? { appId: String(documentData.source.appId || '').slice(0,80), title: String(documentData.source.title || '').slice(0,120) } : { appId: 'nexus-store', title: 'Nexus Store' }
        }
      };
      if (!payload.payload.content.trim()) { showToast('Nothing to send', 'Add some text to the document first.', 'ph-file-text', 'amber'); return; }
      // Never share document contents with unrelated external origins. Official same-origin Nexus apps and srcdoc previews are allowed.
      const build = nexusOsResolveBuild(docs);
      if (build.url) {
        let url; try { url = new URL(build.url, window.location.href); } catch (_) { url = null; }
        if (!url || url.origin !== window.location.origin) {
          showModal('Nexus Docs must be on the Nexus origin', 'For privacy, document contents are only sent to a Nexus Docs app hosted on the same origin as Nexus Store.'); return;
        }
      }
      window.nexusOsLaunchApp(docs.id);
      const encodedId = encodeURIComponent(String(docs.id));
      let tries = 0;
      const deliver = () => {
        const appWindow = document.getElementById(`nexus-os-window-app--${encodedId}`);
        const frame = appWindow?.querySelector('iframe.nexus-os-app-frame');
        if (!frame?.contentWindow) {
          if (tries++ < 18) { setTimeout(deliver, 180); return; }
          showToast('Nexus Docs opened', 'The Nexus Connect receiver is not ready yet. Install the receiver script in the Docs app and retry.', 'ph-warning-circle', 'amber'); return;
        }
        try {
          frame.contentWindow.postMessage(payload, '*');
          const status = document.getElementById('nexus-connect-status'); if (status) status.textContent = 'Sent a document to the Nexus Docs window. The receiver will ask before importing it.';
          showToast('Sent to Nexus Docs', 'Nexus Docs can preview the document and ask before importing it.', 'ph-share-network', 'cyan');
        } catch (err) { console.warn('Nexus Connect delivery failed:', err); }
      };
      // The receiver deduplicates requestId, so a second short retry covers frame startup races safely.
      setTimeout(deliver, 220); setTimeout(deliver, 650);
    };
    window.nexusConnectShareAppToDocs = (appId) => {
      const app = nexusOsFindApp(appId);
      if (!app) return;
      const build = nexusOsResolveBuild(app);
      const body = `# ${String(app.title || 'App')}\n\n${String(app.description || 'No description provided.')}\n\n- App ID: ${String(app.id)}\n- Developer: ${String(app.developer || 'Unknown')}\n- Category: ${String(app.category || 'Other')}\n- Version: ${String(app.version || '1.0.0')}\n- Type: ${build.type === 'url' ? 'Web app' : 'HTML app'}\n${build.url ? `- URL: ${build.url}\n` : ''}\nShared from Nexus Store by your choice.`;
      window.nexusConnectSendToDocs({ documentName: `${app.title || 'App'} — app notes`, content: body, source: { appId: String(app.id), title: String(app.title || 'App') } });
    };
    window.addEventListener('message', (event) => {
      const msg = event.data;
      if (!msg || msg.channel !== NEXUS_CONNECT_CHANNEL || msg.version !== 1) return;
      const docsApp = nexusConnectFindDocsApp();
      const docsFrame = docsApp ? document.getElementById(`nexus-os-window-app--${encodeURIComponent(String(docsApp.id))}`)?.querySelector('iframe.nexus-os-app-frame') : null;
      if (event.source !== docsFrame?.contentWindow) return;
      if (msg.type === 'ack') {
        if (msg.requestId) showToast('Nexus Connect ready', 'Nexus Docs received the connection request.', 'ph-check-circle', 'emerald');
        return;
      }
      if (msg.type === 'send-document-to-studio') {
        const content = String(msg.payload?.content || '').slice(0,60000);
        if (!content.trim()) return;
        if (!confirm(`Send “${String(msg.payload?.documentName || 'Nexus Docs document').slice(0,100)}” to Nexus Studio?`)) return;
        const item = { documentName: String(msg.payload?.documentName || 'Nexus Docs document').slice(0,160), content, receivedAt: Date.now(), sender: 'nexus-docs' };
        try { localStorage.setItem(NEXUS_CONNECT_STUDIO_INBOX_KEY, JSON.stringify(item)); } catch (_) { showModal('Could not receive document', 'Browser storage is full. Export the document from Nexus Docs and import it manually.'); return; }
        if (nexusActiveStudio && window.nexusStudioCanEdit?.()) {
          const area = document.getElementById('studio-docs-editor');
          if (area && confirm('A Studio project is already open. Import this content into its Project Docs editor now?')) {
            area.value = content; area.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
        showToast('Document ready for Studio', 'Open a Studio project and choose Import from Docs to review it.', 'ph-file-text', 'cyan');
      }
    });
