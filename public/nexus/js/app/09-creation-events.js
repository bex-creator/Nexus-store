'use strict';
    // --- NEXUS CREATION EVENTS / GAME JAM ---
    // Reads are one-shot and occur only when the Events page or admin Events tab is opened.
    let nexusCreationEvents = [];
    let nexusAdminCreationEvents = [];
    let nexusAdminEventEntries = {};
    let nexusPublicEventEntries = {};
    let nexusEventsLastLoadedAt = 0;
    const nexusCreationEventsPath = () => collection(db, 'artifacts', appId, 'public', 'data', 'creation_events');
    const nexusCreationEntriesPath = () => collection(db, 'artifacts', appId, 'public', 'data', 'creation_event_entries');
    let nexusGameJamBannerEvents = [];
    let nexusGameJamBannerLastLoadedAt = 0;
    let nexusGameJamBannerTimer = null;
    const nexusEventMs = (value) => {
      if (value && typeof value.toMillis === 'function') return value.toMillis();
      if (value instanceof Date) return value.getTime();
      const n = Number(value);
      return Number.isFinite(n) ? n : 0;
    };
    const nexusEventDate = (value) => {
      const ms = nexusEventMs(value);
      if (!ms) return 'Not scheduled';
      try { return new Date(ms).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }); }
      catch (_) { return 'Not scheduled'; }
    };
    const nexusPaintGameJamBanner = () => {
      const banner = document.getElementById('nexus-game-jam-banner');
      if (!banner) return;
      const now = Date.now();
      const liveEvents = nexusGameJamBannerEvents
        .filter(ev => ev && ev.status === 'active' && nexusEventMs(ev.startsAt) <= now && nexusEventMs(ev.endsAt) > now)
        .sort((a, b) => nexusEventMs(a.endsAt) - nexusEventMs(b.endsAt));
      banner.classList.toggle('hidden', !liveEvents.length);
      if (!liveEvents.length) {
        banner.innerHTML = '';
      } else {
        const ev = liveEvents[0];
        const prize = ev.prizeLabel || `${Math.max(0, Number(ev.prizeCoins) || 0).toLocaleString()} Nexus Coins`;
        banner.innerHTML = `<section class="relative overflow-hidden rounded-3xl border border-cyan-400/30 bg-gradient-to-r from-cyan-950 via-blue-950 to-violet-950 px-4 py-4 sm:px-6 sm:py-5 shadow-lg"><div class="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-cyan-300/10 blur-3xl"></div><div class="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4"><div class="min-w-0"><div class="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-300/10 px-2.5 py-1 text-[10px] font-black uppercase tracking-[.18em] text-emerald-200"><span class="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse"></span> Live now · Game Jam</div><h2 class="mt-2 text-xl sm:text-2xl font-black text-white break-words">${sanitizeHTML(ev.title || 'Nexus Game Jam')}</h2><p class="mt-1 text-xs sm:text-sm text-slate-300">${sanitizeHTML(ev.description || 'Submit your published game to this live Nexus challenge.')}</p><p class="mt-2 text-xs font-bold text-cyan-100"><i class="ph-fill ph-trophy mr-1 text-amber-300"></i> ${sanitizeHTML(prize)} <span class="mx-1 text-white/30">·</span> Closes ${sanitizeHTML(nexusEventDate(ev.endsAt))}</p></div><button type="button" data-click="navigate" data-arg="events" class="relative shrink-0 inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-300 px-5 py-3 text-sm font-black text-slate-950 shadow-lg transition hover:bg-cyan-200 focus:outline-none focus:ring-2 focus:ring-cyan-100"><i class="ph-fill ph-flag-checkered text-lg"></i> Enter Game Jam <i class="ph-bold ph-arrow-up-right"></i></button></div></section>`;
      }
      // If a scheduled event starts or a live event ends while the page remains open,
      // update the banner from the already-fetched data without a new Firestore read.
      if (nexusGameJamBannerTimer) clearTimeout(nexusGameJamBannerTimer);
      const nextBoundary = nexusGameJamBannerEvents
        .flatMap(ev => [nexusEventMs(ev.startsAt), nexusEventMs(ev.endsAt)])
        .filter(ms => ms > now)
        .sort((a, b) => a - b)[0];
      if (nextBoundary) nexusGameJamBannerTimer = setTimeout(nexusPaintGameJamBanner, Math.min(Math.max(500, nextBoundary - now + 250), 2147483000));
    };
    window.refreshNexusGameJamBanner = async (force = false) => {
      const banner = document.getElementById('nexus-game-jam-banner');
      if (!banner) return;
      if (!db || !navigator.onLine) { nexusPaintGameJamBanner(); return; }
      if (!force && nexusGameJamBannerLastLoadedAt && Date.now() - nexusGameJamBannerLastLoadedAt < 60000) {
        nexusPaintGameJamBanner();
        return;
      }
      try {
        const snap = await getDocs(query(nexusCreationEventsPath(), where('status', '==', 'active'), limit(10)));
        nexusGameJamBannerEvents = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        nexusGameJamBannerLastLoadedAt = Date.now();
        nexusPaintGameJamBanner();
      } catch (error) {
        // The banner is optional and should never block catalogue rendering or user navigation.
        console.warn('Live Game Jam banner could not load:', error?.code || error?.message || error);
        if (!nexusGameJamBannerEvents.length) { banner.classList.add('hidden'); banner.innerHTML = ''; }
      }
    };
    const nexusEventAdminVerified = () => !!(
      currentUser && currentUser.emailVerified && nexusIsAdminEmail(currentUser.email) && window.isAuthorizedAdmin
    );
    const nexusEventSetStatus = (message, isError = false) => {
      const el = document.getElementById('creation-events-status');
      if (!el) return;
      if (!message) { el.classList.add('hidden'); el.textContent = ''; return; }
      el.classList.remove('hidden');
      el.className = `rounded-2xl border px-4 py-3 text-sm ${isError ? 'border-red-500/30 bg-red-500/10 text-red-200' : 'border-cyan-500/20 bg-cyan-500/5 text-cyan-100'}`;
      el.textContent = message;
    };
    const nexusOwnPublishedApps = () => (Array.isArray(window.apps) ? window.apps : []).filter(a =>
      a && String(a.authorId || '') === String(currentUser?.uid || '') && a.visibility !== 'private' && a.releaseStatus !== 'comingSoon'
    );
    window.renderCreationEvents = async (force = false) => {
      const list = document.getElementById('creation-events-list');
      const count = document.getElementById('creation-events-count');
      const adminBtn = document.getElementById('events-admin-manage-btn');
      if (!list) return;
      if (adminBtn) adminBtn.classList.toggle('hidden', !nexusEventAdminVerified());
      // Keep rapid navigation from repeatedly reading the same small event list.
      if (!force && nexusEventsLastLoadedAt && Date.now() - nexusEventsLastLoadedAt < 30000 && nexusCreationEvents.length) {
        window.nexusRenderCreationEventsUI?.();
        return;
      }
      if (!db) { nexusEventSetStatus('Firebase is not ready, so creation events cannot be loaded yet.', true); return; }
      list.innerHTML = '<div class="rounded-3xl border border-slate-700/60 bg-slate-900/40 p-8 text-center text-slate-400"><i class="ph ph-spinner-gap animate-spin text-2xl"></i><p class="mt-2 text-sm">Loading creation events…</p></div>';
      nexusEventSetStatus('');
      try {
        const snap = await getDocs(query(nexusCreationEventsPath(), where('status', 'in', ['active', 'completed', 'closed']), limit(10)));
        nexusCreationEvents = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => nexusEventMs(b.updatedAt || b.createdAt) - nexusEventMs(a.updatedAt || a.createdAt));
        nexusEventsLastLoadedAt = Date.now();
        window.nexusRenderCreationEventsUI?.();
      } catch (error) {
        console.error('Nexus creation events load failed:', error);
        list.innerHTML = '<div class="rounded-3xl border border-red-500/20 bg-red-500/5 p-6"><h3 class="font-black text-red-200">Events could not load</h3><p class="text-sm text-red-100/70 mt-2">Check that the creation_events read rule is deployed and that Firebase is connected.</p><p class="text-xs text-red-200/60 mt-2">' + sanitizeHTML(String(error?.code || error?.message || 'Unknown error')) + '</p></div>';
        if (count) count.textContent = '';
      }
    };
    window.nexusRenderCreationEventsUI = () => {
      const list = document.getElementById('creation-events-list');
      const count = document.getElementById('creation-events-count');
      if (!list) return;
      const now = Date.now();
      const events = nexusCreationEvents;
      if (count) count.textContent = `${events.length} ${events.length === 1 ? 'event' : 'events'}`;
      if (!events.length) {
        list.innerHTML = '<div class="xl:col-span-2 rounded-3xl border border-slate-800 bg-slate-900/40 p-10 text-center"><div class="mx-auto w-14 h-14 rounded-2xl bg-cyan-400/10 text-cyan-300 flex items-center justify-center"><i class="ph-fill ph-flag-checkered text-2xl"></i></div><h3 class="text-lg font-black text-white mt-4">No active creation event yet</h3><p class="text-sm text-slate-400 max-w-md mx-auto mt-2">When a Nexus admin activates the next game creation event, its challenge and prize will appear here.</p></div>';
        nexusEventSetStatus('');
        return;
      }
      const ownedApps = nexusOwnPublishedApps();
      list.innerHTML = events.map(ev => {
        const starts = nexusEventMs(ev.startsAt), ends = nexusEventMs(ev.endsAt);
        const upcoming = ev.status === 'active' && starts > now;
        const accepting = ev.status === 'active' && starts <= now && ends > now;
        const ended = ev.status === 'closed' || (ev.status === 'active' && ends <= now);
        const completed = ev.status === 'completed';
        const statusLabel = completed ? 'Winner selected' : ev.status === 'closed' || ended ? 'Submissions closed' : upcoming ? 'Starts soon' : 'Live';
        const statusClass = completed ? 'border-amber-400/25 bg-amber-400/10 text-amber-200' : (accepting ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200' : 'border-slate-600 bg-slate-800/70 text-slate-300');
        const prize = ev.prizeLabel || `${Math.max(0, Number(ev.prizeCoins) || 0).toLocaleString()} Nexus Coins`;
        const winner = completed ? `<div class="mt-4 rounded-2xl border border-amber-400/25 bg-amber-400/5 p-3"><div class="text-[10px] uppercase font-black tracking-widest text-amber-300">Winning game</div><div class="font-black text-white mt-1">${sanitizeHTML(ev.winnerAppTitle || 'Winning entry')}</div><div class="text-xs text-slate-400 mt-1">By ${sanitizeHTML(ev.winnerDeveloper || 'Nexus creator')}</div>${Number(ev.prizeCoins) > 0 ? `<div class="text-xs text-amber-200 mt-2"><i class="ph-fill ph-clock mr-1"></i> Prize payout status: ${sanitizeHTML(ev.rewardStatus || 'pending')}</div>` : ''}</div>` : '';
        const appOptions = ownedApps.length ? ownedApps.map(a => `<option value="${sanitizeHTML(String(a.id))}">${sanitizeHTML(a.title)}${a.category ? ' · ' + sanitizeHTML(a.category) : ''}</option>`).join('') : '';
        const entryForm = accepting ? `<div class="mt-5 rounded-2xl border border-cyan-500/20 bg-slate-950/35 p-4"><h4 class="font-black text-white text-sm"><i class="ph-fill ph-upload-simple text-cyan-300 mr-1"></i> Enter your game</h4>${!currentUser ? '<p class="text-xs text-amber-200 mt-2">Sign in to submit your game.</p>' : !ownedApps.length ? '<p class="text-xs text-slate-400 mt-2">You need a published app in your account before entering. Publish your game, then return here.</p>' : `<form data-submit="submitCreationEventEntry" data-arg="${sanitizeHTML(ev.id)}" class="space-y-3 mt-3"><div><label class="block text-[11px] text-slate-400 font-bold mb-1">Your published game</label><select name="appId" required class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"><option value="">Choose a game you published…</option>${appOptions}</select></div><div><label class="block text-[11px] text-slate-400 font-bold mb-1">What makes it special?</label><textarea name="pitch" maxlength="500" rows="3" required placeholder="Explain what you built and what judges should try." class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-white"></textarea></div><button type="submit" class="w-full rounded-xl bg-cyan-300 py-2.5 text-sm font-black text-slate-950 hover:bg-cyan-200"><i class="ph-bold ph-flag-checkered mr-1"></i> Submit entry</button><p class="text-[10px] text-slate-500">One entry per published app for this event. The app listing must remain available during judging.</p></form>`}</div>` : `<div class="mt-5 rounded-2xl border border-slate-700/70 bg-slate-950/30 p-3 text-xs text-slate-400">${upcoming ? `Entries open ${sanitizeHTML(nexusEventDate(ev.startsAt))}.` : ended ? 'The submission window is closed. Admins can now choose the winning game.' : completed ? '' : 'Entry submission is not currently open.'}</div>`;
        return `<article class="rounded-3xl border border-slate-700/70 bg-slate-900/60 overflow-hidden shadow-xl"><div class="h-1.5 bg-gradient-to-r from-cyan-400 via-blue-500 to-violet-500"></div><div class="p-5 sm:p-6"><div class="flex items-start justify-between gap-3"><div class="min-w-0"><div class="flex flex-wrap gap-2 mb-3"><span class="rounded-full border px-2.5 py-1 text-[10px] uppercase tracking-widest font-black ${statusClass}">${statusLabel}</span><span class="rounded-full bg-slate-800 px-2.5 py-1 text-[10px] uppercase tracking-widest font-black text-slate-400">Game creation</span></div><h3 class="text-xl sm:text-2xl font-black text-white break-words">${sanitizeHTML(ev.title || 'Nexus Game Jam')}</h3></div><div class="w-12 h-12 rounded-2xl bg-amber-400/10 text-amber-300 flex items-center justify-center shrink-0"><i class="ph-fill ph-trophy text-2xl"></i></div></div><p class="text-sm text-slate-300 mt-3 whitespace-pre-line break-words">${sanitizeHTML(ev.description || 'Build the best game you can.')}</p><div class="mt-4 rounded-2xl border border-amber-400/20 bg-gradient-to-r from-amber-400/10 to-orange-400/5 p-4"><p class="text-[10px] uppercase tracking-[.2em] font-black text-amber-300">Prize</p><p class="text-base sm:text-lg font-black text-white mt-1 break-words">${sanitizeHTML(prize)}</p></div><div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4"><div class="rounded-xl bg-slate-950/40 p-3"><div class="text-[10px] font-black uppercase tracking-widest text-slate-500">Opens</div><div class="text-xs font-bold text-slate-200 mt-1">${sanitizeHTML(nexusEventDate(ev.startsAt))}</div></div><div class="rounded-xl bg-slate-950/40 p-3"><div class="text-[10px] font-black uppercase tracking-widest text-slate-500">Deadline</div><div class="text-xs font-bold text-slate-200 mt-1">${sanitizeHTML(nexusEventDate(ev.endsAt))}</div></div></div>${winner}${entryForm}<div class="mt-4 flex flex-wrap gap-2"><button data-click="viewCreationEventEntries" data-arg="${sanitizeHTML(ev.id)}" class="rounded-xl border border-slate-700 px-3 py-2 text-xs font-bold text-slate-300 hover:border-cyan-400"><i class="ph-bold ph-list-bullets mr-1"></i> View submitted games</button>${nexusEventAdminVerified() ? `<button data-click="loadAdminCreationEventEntries" data-arg="${sanitizeHTML(ev.id)}" class="rounded-xl border border-violet-400/20 bg-violet-400/5 px-3 py-2 text-xs font-bold text-violet-200 hover:bg-violet-400/10">Review as admin</button>` : ''}</div><div id="creation-event-entries-${sanitizeHTML(ev.id)}" class="hidden mt-4 space-y-2"></div></div></article>`;
      }).join('');
      nexusEventSetStatus('');
    };
    window.refreshCreationEvents = () => { nexusEventsLastLoadedAt = 0; return window.renderCreationEvents(true); };
    window.openAdminCreationEvents = () => {
      if (!nexusEventAdminVerified()) { showModal('Admin access required', 'Sign in with an authorized, verified Nexus admin account to manage creation events.'); return; }
      window.navigate('admin');
      setTimeout(() => window.switchAdminTab('events'), 0);
    };
    window.viewCreationEventEntries = async (eventId) => {
      const target = document.getElementById(`creation-event-entries-${eventId}`);
      if (!target || !db) return;
      if (!target.classList.contains('hidden') && nexusPublicEventEntries[eventId]) { target.classList.add('hidden'); return; }
      target.classList.remove('hidden');
      target.innerHTML = '<p class="text-xs text-slate-400">Loading submitted games…</p>';
      try {
        const snap = await getDocs(query(nexusCreationEntriesPath(), where('eventId', '==', eventId), limit(40)));
        const entries = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => nexusEventMs(a.submittedAt) - nexusEventMs(b.submittedAt));
        nexusPublicEventEntries[eventId] = entries;
        target.innerHTML = entries.length ? entries.map(en => `<div class="rounded-xl border border-slate-700/70 bg-slate-950/40 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"><div class="min-w-0"><div class="font-black text-sm text-white">${sanitizeHTML(en.appTitle || en.gameTitle || 'Submitted game')}</div><div class="text-[11px] text-slate-500 mt-1">By ${sanitizeHTML(en.developerName || 'Nexus creator')}</div><p class="text-xs text-slate-300 mt-2 whitespace-pre-line break-words">${sanitizeHTML(en.pitch || '')}</p></div><button data-click="navigate" data-arg="details" data-arg2="${sanitizeHTML(en.appId)}" class="shrink-0 rounded-lg border border-cyan-500/20 px-3 py-2 text-xs font-bold text-cyan-300 hover:bg-cyan-500/10">View game</button></div>`).join('') : '<p class="text-xs text-slate-500">No games submitted yet.</p>';
      } catch(error) {
        target.innerHTML = `<p class="text-xs text-red-300">Entries could not load: ${sanitizeHTML(String(error?.code || error?.message || 'unknown error'))}</p>`;
      }
    };
    window.submitCreationEventEntry = async (e, eventId) => {
      e.preventDefault();
      if (!currentUser || !db) { showModal('Sign in required', 'Sign in to enter a Nexus game creation event.'); return; }
      if (!checkRateLimit('creationEventEntry', 2500)) return;
      const form = e.target instanceof HTMLFormElement ? e.target : e.target?.closest?.('form[data-submit="submitCreationEventEntry"]');
      if (!form) { showModal('Entry form unavailable', 'Reload the Events page and try submitting the game again.'); return; }
      const appIdEl = form.querySelector('[name="appId"]');
      const pitchEl = form.querySelector('[name="pitch"]');
      const app = (window.apps || []).find(a => String(a.id) === String(appIdEl?.value) && String(a.authorId || '') === String(currentUser.uid));
      const pitch = String(pitchEl?.value || '').trim();
      if (!app) { showToast('Choose your own published game', 'Only a game published by your account can be entered.', 'ph-warning-circle', 'amber'); return; }
      if (pitch.length < 10 || pitch.length > 500) { showToast('Add a short pitch', 'Describe your game in 10–500 characters.', 'ph-warning-circle', 'amber'); return; }
      const event = nexusCreationEvents.find(ev => ev.id === eventId);
      const now = Date.now();
      if (!event || event.status !== 'active' || now < nexusEventMs(event.startsAt) || now >= nexusEventMs(event.endsAt)) {
        showToast('Submissions are closed', 'This event is not currently accepting entries. Refresh the Events page.', 'ph-clock', 'amber'); return;
      }
      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = 'Submitting…'; }
      const safeDocId = `${encodeURIComponent(String(eventId))}__${encodeURIComponent(String(app.id))}`;
      const entryRef = doc(db, 'artifacts', appId, 'public', 'data', 'creation_event_entries', safeDocId);
      const entry = {
        eventId: String(eventId), appId: String(app.id), appTitle: String(app.title || '').slice(0,160),
        developerName: String(app.developer || currentUser.customDisplayName || currentUser.email || 'Nexus creator').slice(0,120),
        developerUid: currentUser.uid, submittedBy: currentUser.uid,
        pitch, status: 'submitted', submittedAt: Date.now(), updatedAt: Date.now()
      };
      try {
        await setDoc(entryRef, entry, { merge: true });
        showToast('Game submitted!', 'Your entry is now in the event submissions.', 'ph-flag-checkered', 'emerald');
        form.reset();
        delete nexusPublicEventEntries[eventId];
        const out = document.getElementById(`creation-event-entries-${eventId}`);
        if (out && !out.classList.contains('hidden')) window.viewCreationEventEntries(eventId);
      } catch(error) {
        console.error('Nexus event entry submission failed:', error);
        showModal('Entry could not be submitted', `Firebase denied or could not complete the submission. Check the creation_event_entries rules.\n\n${error?.code || error?.message || 'Unknown error'}`);
      } finally {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.innerHTML = '<i class="ph-bold ph-flag-checkered mr-1"></i> Submit entry'; }
      }
    };

    // Event administration is one-shot; no live listener is kept open.
    window.renderAdminCreationEvents = async (force = false) => {
      if (!nexusEventAdminVerified()) { showModal('Admin access required', 'Only an authorized, verified admin can manage or activate creation events.'); return; }
      const list = document.getElementById('admin-creation-events-list');
      const status = document.getElementById('admin-creation-event-status');
      if (!list || !db) return;
      if (status) status.textContent = 'Loading…';
      list.innerHTML = '<p class="text-sm text-slate-400">Loading event records…</p>';
      try {
        const snap = await getDocs(query(nexusCreationEventsPath(), limit(30)));
        nexusAdminCreationEvents = snap.docs.map(d => ({ id: d.id, ...d.data() })).sort((a,b) => nexusEventMs(b.updatedAt || b.createdAt) - nexusEventMs(a.updatedAt || a.createdAt));
        window.nexusRenderAdminCreationEventsUI();
        if (status) status.textContent = `${nexusAdminCreationEvents.length} loaded · on-demand read`;
      } catch(error) {
        console.error('Admin creation events load failed:', error);
        list.innerHTML = `<p class="text-sm text-red-300">Could not load events: ${sanitizeHTML(String(error?.code || error?.message || 'unknown error'))}. Check the creation_events rules.</p>`;
        if (status) status.textContent = 'Load failed';
      }
      const start = document.getElementById('admin-event-start');
      const end = document.getElementById('admin-event-end');
      if (start && !start.value) start.value = new Date(Date.now() + 5*60*1000 - (new Date().getTimezoneOffset()*60000)).toISOString().slice(0,16);
      if (end && !end.value) end.value = new Date(Date.now() + 7*24*60*60*1000 - (new Date().getTimezoneOffset()*60000)).toISOString().slice(0,16);
    };
    window.nexusRenderAdminCreationEventsUI = () => {
      const list = document.getElementById('admin-creation-events-list');
      if (!list) return;
      if (!nexusAdminCreationEvents.length) { list.innerHTML = '<div class="rounded-xl border border-slate-700 p-4 text-sm text-slate-400">No events yet. Create a draft or activate the first Game Jam above.</div>'; return; }
      list.innerHTML = nexusAdminCreationEvents.map(ev => {
        const statusClass = ev.status === 'active' ? 'text-emerald-300 bg-emerald-400/10 border-emerald-400/20' : ev.status === 'completed' ? 'text-amber-200 bg-amber-400/10 border-amber-400/20' : 'text-slate-300 bg-slate-700/40 border-slate-600';
        const actions = ev.status === 'draft' ? `<button data-click="activateCreationEvent" data-arg="${sanitizeHTML(ev.id)}" class="rounded-lg bg-emerald-400/10 border border-emerald-400/20 px-3 py-2 text-xs font-black text-emerald-200">Activate</button>` : ev.status === 'active' ? `<button data-click="closeCreationEvent" data-arg="${sanitizeHTML(ev.id)}" class="rounded-lg border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-xs font-black text-amber-200">Close submissions</button>` : '';
        const payout = ev.status === 'completed' && Number(ev.prizeCoins) > 0 ? `<p class="text-[11px] text-amber-200 mt-2">Reward status: ${sanitizeHTML(ev.rewardStatus || 'pending')} — coin balance is not edited from this browser.</p>` : '';
        return `<article class="rounded-2xl border border-slate-700/70 bg-slate-950/40 p-4"><div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3"><div class="min-w-0"><div class="flex flex-wrap items-center gap-2"><span class="rounded-full border px-2 py-1 text-[9px] uppercase tracking-widest font-black ${statusClass}">${sanitizeHTML(ev.status)}</span><span class="text-[10px] text-slate-500">${sanitizeHTML(nexusEventDate(ev.startsAt))} – ${sanitizeHTML(nexusEventDate(ev.endsAt))}</span></div><h5 class="font-black text-white mt-2">${sanitizeHTML(ev.title || 'Nexus Game Jam')}</h5><p class="text-xs text-slate-400 mt-1">Prize: ${sanitizeHTML(ev.prizeLabel || `${Number(ev.prizeCoins)||0} Nexus Coins`)}</p><p class="text-xs text-slate-500 mt-2">${sanitizeHTML(ev.description || '')}</p>${ev.winnerAppTitle ? `<p class="text-xs text-emerald-200 mt-2">Winner: ${sanitizeHTML(ev.winnerAppTitle)} · ${sanitizeHTML(ev.winnerDeveloper || '')}</p>` : ''}${payout}</div><div class="flex flex-wrap gap-2 shrink-0">${actions}<button data-click="loadAdminCreationEventEntries" data-arg="${sanitizeHTML(ev.id)}" class="rounded-lg border border-violet-400/20 bg-violet-400/5 px-3 py-2 text-xs font-black text-violet-200">Load entries</button></div></div></article>`;
      }).join('');
    };
    window.refreshAdminCreationEvents = () => window.renderAdminCreationEvents(true);
    window.adminSaveCreationEvent = async (e) => {
      e.preventDefault();
      if (!nexusEventAdminVerified()) { showModal('Admin access required', 'Only authorized admins can create or activate events.'); return; }
      if (!db || !currentUser) return;
      if (!checkRateLimit('adminCreationEventSave', 1000)) return;
      const form = e.target instanceof HTMLFormElement ? e.target : e.target?.closest?.('form[data-submit="adminSaveCreationEvent"]');
      if (!form) { showModal('Event form unavailable', 'Reload the Events manager and try again.'); return; }
      const mode = e.submitter?.value === 'active' ? 'active' : 'draft';
      const title = String(document.getElementById('admin-event-title')?.value || '').trim();
      const description = String(document.getElementById('admin-event-description')?.value || '').trim();
      const prizeLabel = String(document.getElementById('admin-event-prize-label')?.value || '').trim();
      const prizeCoins = Number(document.getElementById('admin-event-prize-coins')?.value || 0);
      const startValue = document.getElementById('admin-event-start')?.value;
      const endValue = document.getElementById('admin-event-end')?.value;
      const startsAt = startValue ? new Date(startValue) : null;
      const endsAt = endValue ? new Date(endValue) : null;
      if (title.length < 4 || title.length > 100 || description.length < 10 || description.length > 1200 || !prizeLabel || prizeLabel.length > 220 || !Number.isInteger(prizeCoins) || prizeCoins < 0 || prizeCoins > 100000000 || !startsAt || !endsAt || Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || startsAt >= endsAt) {
        showToast('Check the event form', 'Add a title, challenge brief, prize, valid dates, and a non-negative whole-number coin amount.', 'ph-warning-circle', 'amber'); return;
      }
      if (mode === 'active' && endsAt.getTime() <= Date.now()) { showToast('Deadline must be in the future', 'An event cannot be activated after its deadline.', 'ph-warning-circle', 'amber'); return; }
      const button = e.submitter;
      if (button) { button.disabled = true; button.textContent = mode === 'active' ? 'Activating…' : 'Saving…'; }
      try {
        await addDoc(nexusCreationEventsPath(), {
          title, description, prizeLabel, prizeCoins, startsAt, endsAt, status: mode,
          createdByUid: currentUser.uid, createdByEmail: String(currentUser.email || '').toLowerCase(),
          createdAt: Date.now(), updatedAt: Date.now(),
          winnerEntryId: '', winnerAppId: '', winnerAppTitle: '', winnerDeveloper: '', winnerUid: '', winnerSelectedAt: 0,
          rewardStatus: prizeCoins > 0 ? 'unawarded' : 'not-applicable'
        });
        form.reset();
        const coinsInput = document.getElementById('admin-event-prize-coins'); if (coinsInput) coinsInput.value = '25000';
        const prizeInput = document.getElementById('admin-event-prize-label'); if (prizeInput) prizeInput.value = '25,000 Nexus Coins + featured game badge';
        const s = document.getElementById('admin-event-start'); if (s) s.value = '';
        const en = document.getElementById('admin-event-end'); if (en) en.value = '';
        showToast(mode === 'active' ? 'Creation event activated' : 'Draft saved', mode === 'active' ? 'The event is now visible to Store users.' : 'Your event draft was saved.', 'ph-flag-checkered', 'emerald');
        await window.renderAdminCreationEvents(true);
        nexusEventsLastLoadedAt = 0;
      } catch(error) {
        console.error('Could not save creation event:', error);
        showModal('Event could not be saved', `Firebase rejected the event. Verify the creation_events Firestore rules and that this account is authorized as an admin.\n\n${error?.code || error?.message || 'Unknown error'}`);
      } finally {
        if (button) { button.disabled = false; button.innerHTML = mode === 'active' ? '<i class="ph-fill ph-rocket-launch mr-1"></i> Create &amp; Activate' : 'Save draft'; }
      }
    };
    window.activateCreationEvent = async (eventId) => {
      if (!nexusEventAdminVerified()) return showModal('Admin access required', 'Only admins can activate an event.');
      const ev = nexusAdminCreationEvents.find(x => x.id === eventId);
      if (!ev || ev.status !== 'draft') return;
      if (nexusEventMs(ev.endsAt) <= Date.now() || nexusEventMs(ev.startsAt) >= nexusEventMs(ev.endsAt)) return showModal('Invalid event dates', 'Edit the event dates so the deadline is still in the future. Then create a new event with the corrected dates.');
      try { await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'creation_events', eventId), { status:'active', updatedAt:Date.now() }); showToast('Event activated', 'The contest is now visible in Nexus Events.', 'ph-flag-checkered', 'emerald'); nexusEventsLastLoadedAt=0; await window.renderAdminCreationEvents(true); }
      catch(error) { showModal('Could not activate event', `${error?.code || error?.message || 'Unknown error'}\n\nCheck the creation_events rules.`); }
    };
    window.closeCreationEvent = async (eventId) => {
      if (!nexusEventAdminVerified()) return showModal('Admin access required', 'Only admins can close an event.');
      const ev = nexusAdminCreationEvents.find(x => x.id === eventId);
      if (!ev || ev.status !== 'active') return;
      if (!confirm(`Close submissions for “${ev.title}”? Users will no longer be able to enter.`)) return;
      try { await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'creation_events', eventId), { status:'closed', updatedAt:Date.now() }); showToast('Submissions closed', 'You can now review entries and pick the winner.', 'ph-lock', 'amber'); nexusEventsLastLoadedAt=0; await window.renderAdminCreationEvents(true); }
      catch(error) { showModal('Could not close event', `${error?.code || error?.message || 'Unknown error'}\n\nCheck the creation_events rules.`); }
    };
    window.loadAdminCreationEventEntries = async (eventId) => {
      if (!nexusEventAdminVerified()) return showModal('Admin access required', 'Only admins can review submissions.');
      const out = document.getElementById('admin-creation-event-entries');
      const count = document.getElementById('admin-event-entry-count');
      if (!out || !db) return;
      out.innerHTML = '<p class="text-xs text-slate-400">Loading submitted games…</p>';
      try {
        const snap = await getDocs(query(nexusCreationEntriesPath(), where('eventId','==',eventId), limit(100)));
        const entries = snap.docs.map(d => ({ id:d.id, ...d.data() }));
        nexusAdminEventEntries[eventId] = entries;
        if (count) count.textContent = `${entries.length} entries · limited to 100 per load`;
        const ev = nexusAdminCreationEvents.find(x => x.id === eventId);
        if (!entries.length) { out.innerHTML = '<p class="text-xs text-slate-500">No games have been submitted for this event.</p>'; return; }
        out.innerHTML = `<p class="text-[10px] uppercase tracking-widest text-slate-500 font-black mb-2">Reviewing: ${sanitizeHTML(ev?.title || 'Creation event')}</p>` + entries.map(en => {
          const winnerAlready = ev?.winnerEntryId === en.id;
          const canChoose = ev && ['active','closed'].includes(ev.status) && !winnerAlready;
          return `<article class="rounded-xl border ${winnerAlready ? 'border-amber-400/40 bg-amber-400/5' : 'border-slate-700 bg-slate-900/50'} p-3"><div class="flex flex-col sm:flex-row sm:items-start justify-between gap-3"><div class="min-w-0"><div class="flex items-center gap-2 flex-wrap"><h5 class="font-black text-sm text-white">${sanitizeHTML(en.appTitle || 'Submitted game')}</h5>${winnerAlready ? '<span class="rounded-full bg-amber-400/10 text-amber-200 px-2 py-1 text-[9px] uppercase font-black">Winner</span>' : ''}</div><p class="text-[11px] text-slate-500 mt-1">${sanitizeHTML(en.developerName || '')} · ${sanitizeHTML(nexusEventDate(en.submittedAt))}</p><p class="text-xs text-slate-300 mt-2 whitespace-pre-line break-words">${sanitizeHTML(en.pitch || '')}</p><button data-click="navigate" data-arg="details" data-arg2="${sanitizeHTML(en.appId)}" class="text-xs font-bold text-cyan-300 hover:underline mt-2">Open game listing</button></div><div class="flex gap-2 shrink-0">${canChoose ? `<button data-click="selectCreationEventWinner" data-arg="${sanitizeHTML(eventId)}" data-arg2="${sanitizeHTML(en.id)}" class="rounded-lg bg-amber-300 px-3 py-2 text-xs font-black text-slate-950"><i class="ph-fill ph-trophy mr-1"></i> Pick winner</button>` : ''}</div></div></article>`;
        }).join('');
      } catch(error) {
        console.error('Could not load event entries:', error);
        out.innerHTML = `<p class="text-xs text-red-300">Submissions could not load: ${sanitizeHTML(String(error?.code || error?.message || 'unknown error'))}</p>`;
      }
    };
    window.selectCreationEventWinner = async (eventId, entryId) => {
      if (!nexusEventAdminVerified()) return showModal('Admin access required', 'Only admins can choose an event winner.');
      const ev = nexusAdminCreationEvents.find(x => x.id === eventId);
      const entry = (nexusAdminEventEntries[eventId] || []).find(x => x.id === entryId);
      if (!ev || !entry || !['active','closed'].includes(ev.status)) return;
      const confirmed = confirm(`Choose “${entry.appTitle}” by ${entry.developerName} as the winner of “${ev.title}”? The event will be marked completed. Any coin reward will be marked pending; this browser will not edit balances.`);
      if (!confirmed) return;
      try {
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'creation_events', eventId), {
          status:'completed', winnerEntryId:entry.id, winnerAppId:entry.appId, winnerAppTitle:entry.appTitle,
          winnerDeveloper:entry.developerName, winnerUid:entry.developerUid, winnerSelectedAt:Date.now(),
          rewardStatus: Number(ev.prizeCoins) > 0 ? 'pending-secure-payout' : 'not-applicable', updatedAt:Date.now()
        });
        showToast('Winner selected', `${entry.appTitle} is recorded as the winning game.`, 'ph-fill ph-trophy', 'amber');
        nexusEventsLastLoadedAt = 0;
        await window.renderAdminCreationEvents(true);
        await window.loadAdminCreationEventEntries(eventId);
      } catch(error) {
        console.error('Could not select event winner:', error);
        showModal('Winner could not be saved', `${error?.code || error?.message || 'Unknown error'}\n\nCheck the creation_events rules.`);
      }
    };
