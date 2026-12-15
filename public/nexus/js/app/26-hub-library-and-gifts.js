'use strict';
    window.renderNexusHub = () => {
      const needsAuth = document.getElementById('nexus-hub-auth-required');
      const content = document.getElementById('nexus-hub-content');
      if (!currentUser) {
        needsAuth?.classList.remove('hidden');
        content?.classList.add('hidden');
        return;
      }
      needsAuth?.classList.add('hidden');
      content?.classList.remove('hidden');
      window.switchNexusHubTab(nexusHubTab || 'library');
    };

    window.switchNexusHubTab = (tab) => {
      if (!['library', 'gifts', 'studio', 'beta', 'backups', 'notifications'].includes(tab)) tab = 'library';
      nexusHubTab = tab;
      ['library', 'gifts', 'studio', 'beta', 'backups', 'notifications'].forEach(key => {
        document.getElementById(`nexus-hub-panel-${key}`)?.classList.toggle('hidden', key !== tab);
        const btn = document.getElementById(`nexus-hub-btn-${key}`);
        if (btn) {
          btn.className = `rounded-full px-4 py-2.5 text-sm font-${key === tab ? 'black' : 'bold'} whitespace-nowrap ${key === tab ? 'bg-cyan-300 text-slate-950' : 'border border-slate-700 text-slate-300 hover:bg-slate-800'}`;
        }
      });
      if (!currentUser) { window.renderNexusHub(); return; }
      if (tab === 'library') window.renderHubLibrary();
      if (tab === 'gifts') window.renderHubGifts();
      if (tab === 'notifications') window.renderHubNotifications();
      if (tab === 'studio') { window.refreshStudioWorkspaceList(); nexusPopulateStudioImportApps(); }
      if (tab === 'beta') window.renderBetaTesterHub();
      if (tab === 'backups') { window.renderAppBackups(); nexusPopulateBackupApps(); }
    };

    window.filterHubLibrary = (filter) => {
      nexusLibraryFilter = ['all','owned','installed','favorites','recent'].includes(filter) ? filter : 'all';
      document.querySelectorAll('.hub-library-filter').forEach(btn => {
        const active = btn.dataset.arg === nexusLibraryFilter;
        btn.className = `hub-library-filter rounded-full px-3 py-1.5 text-xs font-bold ${active ? 'bg-slate-700 text-white' : 'border border-slate-700 text-slate-300'}`;
      });
      window.renderHubLibrary();
    };

    window.renderHubLibrary = () => {
      const grid = document.getElementById('nexus-hub-library-grid');
      if (!grid) return;
      if (!currentUser) { grid.innerHTML = '<p class="text-sm text-slate-500">Sign in to view your library.</p>'; return; }
      const me = systemUsers.find(u => u.uid === currentUser.uid) || {};
      const owned = new Set(Array.isArray(me.purchasedApps) ? me.purchasedApps.map(String) : []);
      const installed = new Set([...(installedApps || [])].map(String));
      const favorites = new Set([...(myFavorites || [])].map(String));
      const recent = new Set(Array.isArray(me.recentApps) ? me.recentApps.map(String) : []);
      const authored = new Set((window.apps || []).filter(a => a.authorId === currentUser.uid).map(a => String(a.id)));
      const allIds = new Set([...owned, ...installed, ...favorites, ...recent, ...authored]);
      const libraryApps = (window.apps || []).filter(a => allIds.has(String(a.id))).filter(a => {
        if (nexusLibraryFilter === 'owned') return owned.has(String(a.id)) || authored.has(String(a.id)) || Number(a.price || 0) === 0;
        if (nexusLibraryFilter === 'installed') return installed.has(String(a.id));
        if (nexusLibraryFilter === 'favorites') return favorites.has(String(a.id));
        if (nexusLibraryFilter === 'recent') return recent.has(String(a.id));
        return true;
      }).sort((a,b) => {
        const score = app => (recent.has(String(app.id)) ? 8 : 0) + (owned.has(String(app.id)) ? 4 : 0) + (installed.has(String(app.id)) ? 2 : 0) + (favorites.has(String(app.id)) ? 1 : 0);
        return score(b) - score(a) || String(a.title).localeCompare(String(b.title));
      });
      if (!libraryApps.length) {
        grid.innerHTML = '<div class="col-span-full rounded-2xl border border-dashed border-slate-700 p-8 text-center"><i class="ph-fill ph-books text-4xl text-slate-500"></i><h3 class="font-black mt-2">Your library is empty for this filter</h3><p class="text-sm text-slate-500 mt-1">Open apps, add favorites, or browse the Store to get started.</p><button data-click="navigate" data-arg="home" class="mt-4 rounded-full bg-cyan-300 px-4 py-2 text-sm font-black text-slate-950">Browse apps</button></div>';
        return;
      }
      grid.innerHTML = libraryApps.map(app => {
        const id = String(app.id);
        const hasAccess = Number(app.price || 0) === 0 || owned.has(id) || authored.has(id) || (me.isNexusPlus && Number(app.price || 0) > 0) || window.isAuthorizedAdmin;
        const tags = [owned.has(id) ? 'Purchased' : '', installed.has(id) ? 'Installed' : '', favorites.has(id) ? 'Favorite' : '', authored.has(id) ? 'Your app' : ''].filter(Boolean);
        const icon = app.icon ? `<img src="${sanitizeHTML(app.icon)}" alt="" class="w-14 h-14 rounded-2xl object-cover border border-slate-700">` : `<div class="w-14 h-14 rounded-2xl ${sanitizeHTML(app.bgClass || 'bg-slate-800')} flex items-center justify-center"><i class="${sanitizeHTML(app.iconClass || 'ph-fill ph-app-window')} text-2xl text-white"></i></div>`;
        return `<article class="rounded-2xl border border-slate-700 bg-slate-900/60 p-4 flex flex-col gap-3"><div class="flex items-start gap-3">${icon}<div class="min-w-0 flex-1"><h3 class="font-black text-white break-words">${sanitizeHTML(app.title || 'Untitled app')}</h3><p class="text-xs text-slate-500 mt-1">${sanitizeHTML(app.developer || 'Nexus developer')} · ${sanitizeHTML(app.category || 'App')}</p><div class="flex flex-wrap gap-1 mt-2">${tags.map(t => `<span class="rounded-full border border-slate-700 px-2 py-0.5 text-[10px] text-slate-300">${sanitizeHTML(t)}</span>`).join('')}</div></div></div><p class="text-xs text-slate-400 line-clamp-2">${sanitizeHTML(app.description || '')}</p><div class="flex flex-wrap gap-2 mt-auto"><button data-click="navigate" data-arg="details" data-arg2="${sanitizeHTML(id)}" class="rounded-xl border border-slate-700 px-3 py-2 text-xs font-bold text-slate-200">Store page</button>${hasAccess && ['code','url'].includes(app.payloadType) && !app.isBroken ? `<button data-click="runApp" data-arg="${sanitizeHTML(id)}" class="rounded-xl bg-cyan-300 px-3 py-2 text-xs font-black text-slate-950"><i class="ph-fill ph-play mr-1"></i> Open</button>` : ''}<button data-click="openBackupForApp" data-arg="${sanitizeHTML(id)}" class="rounded-xl border border-cyan-500/30 px-3 py-2 text-xs font-bold text-cyan-200"><i class="ph-bold ph-cloud-arrow-up mr-1"></i> Backup</button></div></article>`;
      }).join('');
    };

    const nexusPopulateGiftApps = (preferredId = '') => {
      const select = document.getElementById('nexus-gift-app');
      if (!select) return;
      const apps = (window.apps || []).filter(a => a.__storeDoc && Number(a.price || 0) > 0 && a.releaseStatus !== 'comingSoon' && a.releaseStatus !== 'betaOnly' && a.visibility !== 'private' && a.authorId !== currentUser?.uid && !a.isBroken).sort((a,b)=>String(a.title).localeCompare(String(b.title)));
      select.innerHTML = '<option value="">Choose a paid app…</option>' + apps.map(a => `<option value="${sanitizeHTML(String(a.id))}">${sanitizeHTML(a.title)} · ${calculateAppPrice(a).toLocaleString()} coins</option>`).join('');
      if (preferredId && apps.some(a => String(a.id) === String(preferredId))) select.value = String(preferredId);
      const picked = apps.find(a => String(a.id) === String(select.value));
      const price = document.getElementById('nexus-gift-price');
      if (price) price.textContent = picked ? `Current price: ${calculateAppPrice(picked).toLocaleString()} Nexus Coins. The recipient must have an existing Nexus Store account and must not already own the app.` : 'Select an app to see its current price.';
      select.onchange = () => {
        const a = apps.find(x => String(x.id) === String(select.value));
        if (price) price.textContent = a ? `Current price: ${calculateAppPrice(a).toLocaleString()} Nexus Coins. The recipient must have an existing Nexus Store account and must not already own the app.` : 'Select an app to see its current price.';
      };
    };

    window.promptGiftApp = (targetAppId) => {
      if (!currentUser) { showModal('Sign In Required', 'Sign in before sending an app gift.'); return; }
      window._preferredGiftAppId = String(targetAppId || '');
      window.navigate('hub');
      window.switchNexusHubTab('gifts');
      nexusPopulateGiftApps(targetAppId);
    };

    window.sendAppGift = async (e) => {
      e.preventDefault();
      if (!currentUser || !db || currentUserStatus !== 'active') { showModal('Account Required', 'Sign in with an active account to send an app gift.'); return; }
      if (!checkRateLimit('appGift', 5000)) return;
      const appIdToGift = String(document.getElementById('nexus-gift-app')?.value || '');
      const email = String(document.getElementById('nexus-gift-email')?.value || '').trim().toLowerCase();
      const note = String(document.getElementById('nexus-gift-note')?.value || '').trim().slice(0, 180);
      const app = (window.apps || []).find(a => String(a.id) === appIdToGift);
      if (!app || !app.__storeDoc || Number(app.price || 0) <= 0 || app.isBroken) { showModal('Cannot Gift This App', 'Choose an available paid app published in Nexus Store.'); return; }
      if (!email || email === String(currentUser.email || '').toLowerCase()) { showModal('Invalid Recipient', "Enter another person's exact account email."); return; }
      const recipient = await nexusFindUserByEmail(email);
      if (!recipient) { showModal('Account Not Found', 'No existing non-guest Nexus Store account matched that exact email. Ask the recipient to create an account first.'); return; }
      if (recipient.uid === currentUser.uid || recipient.uid === app.authorId || app.authorId === currentUser.uid) { showModal('Cannot Gift This App', 'You cannot gift an app to yourself, its publisher, or from your own published app.'); return; }
      const submit = e.submitter || e.target.querySelector('button[type="submit"]');
      if (submit) { submit.disabled = true; submit.textContent = 'Processing gift…'; }
      try {
        const giftPrice = calculateAppPrice(app);
        if (!Number.isFinite(giftPrice) || giftPrice <= 0) throw new Error('This app does not have a valid paid price.');
        const senderRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
        const recipientRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', recipient.uid);
        const storeAppRef = doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', appIdToGift);
        const creatorRef = app.authorId ? doc(db, 'artifacts', appId, 'public', 'data', 'users', app.authorId) : null;
        const giftId = `${Date.now()}_${currentUser.uid.replace(/[^A-Za-z0-9_-]/g,'').slice(0,24)}`;
        const giftRef = doc(nexusAppGiftCollection(), giftId);
        await runTransaction(db, async (tx) => {
          const [senderSnap, recipientSnap, appSnap] = await Promise.all([tx.get(senderRef), tx.get(recipientRef), tx.get(storeAppRef)]);
          let creatorSnap = null;
          if (creatorRef && app.authorId !== currentUser.uid && app.authorId !== recipient.uid) creatorSnap = await tx.get(creatorRef);
          if (!senderSnap.exists() || !recipientSnap.exists() || !appSnap.exists()) throw new Error('The app or one of the account records no longer exists. Refresh and try again.');
          const actualApp = appSnap.data();
          if (actualApp.visibility === 'private' || actualApp.releaseTrack === 'beta' || actualApp.isBroken) throw new Error('This app is not eligible for public gifting.');
          const price = calculateAppPrice(actualApp);
          if (!Number.isFinite(price) || price <= 0) throw new Error('This app is no longer available at a paid price.');
          const senderData = senderSnap.data();
          const recipientData = recipientSnap.data();
          const senderBalance = Number(senderData.balance || 0);
          if (senderBalance < price) throw new Error(`Not enough coins. You need ${price.toLocaleString()} coins and have ${senderBalance.toLocaleString()}.`);
          if ((recipientData.purchasedApps || []).map(String).includes(appIdToGift)) throw new Error('That account already owns this app.');
          tx.update(senderRef, { balance: senderBalance - price });
          // The recipient accepts the gift later; this avoids one account writing another account's purchase entitlements.
          const currentRev = Number(actualApp.revenue || 0);
          const currentDownloads = Number(actualApp.downloads || 0);
          tx.update(storeAppRef, { revenue: currentRev + price, downloads: currentDownloads + 1 });
          if (creatorSnap && creatorSnap.exists()) tx.update(creatorRef, { balance: Number(creatorSnap.data().balance || 0) + price });
          tx.set(giftRef, { fromUid: currentUser.uid, toUid: recipient.uid, fromName: currentUser.customDisplayName || currentUser.displayName || 'Nexus User', toName: recipient.customDisplayName || recipient.username || recipient.displayName || 'Nexus User', targetAppId: appIdToGift, targetAppTitle: actualApp.title || app.title, price, note, status: 'pending', createdAt: Date.now() });
        });
        try { await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'user_messages'), { recipientId: recipient.uid, text: `🎁 ${currentUser.customDisplayName || currentUser.displayName || 'A Nexus user'} sent you ${app.title}${note ? `: “${note}”` : ''}. Open My Hub → Gift Apps to accept it.`, timestamp: Date.now(), read: false, sender: 'Nexus Gifts', senderId: currentUser.uid }); } catch (notifyErr) { console.warn('Gift notification could not be sent:', notifyErr); }
        document.getElementById('nexus-gift-form')?.reset();
        nexusPopulateGiftApps();
        showToast('Gift sent', `${app.title} was sent to ${recipient.customDisplayName || recipient.username || recipient.email}. They can accept it in My Hub.`, 'ph-gift', 'pink');
        logActivity('GIFT', app.title, `Gifted a Store app to another user for ${giftPrice} coins.`);
        window.renderHubGifts(true);
      } catch (err) {
        console.error('App gift failed:', err);
        showModal('Could Not Send Gift', err.message || 'The gift transaction was rejected. Check Firestore rules for app_gifts and account/app updates.');
      } finally { if (submit) { submit.disabled = false; submit.innerHTML = '<i class="ph-fill ph-gift mr-1"></i> Purchase & Send Gift'; } }
    };

    window.acceptAppGift = async (giftId) => {
      if (!currentUser || !db) { showModal('Sign In Required', 'Sign in to accept an app gift.'); return; }
      try {
        const giftRef = doc(nexusAppGiftCollection(), String(giftId));
        const recipientRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
        let title = 'App gift';
        await runTransaction(db, async (tx) => {
          const [giftSnap, recipientSnap] = await Promise.all([tx.get(giftRef), tx.get(recipientRef)]);
          if (!giftSnap.exists() || !recipientSnap.exists()) throw new Error('This gift or your profile no longer exists.');
          const gift = giftSnap.data();
          if (gift.toUid !== currentUser.uid) throw new Error('Only the intended recipient can accept this gift.');
          if (gift.status !== 'pending') throw new Error('This gift has already been accepted or is no longer available.');
          const appIdToAccept = String(gift.targetAppId || '');
          const alreadyOwned = (recipientSnap.data().purchasedApps || []).map(String).includes(appIdToAccept);
          if (!alreadyOwned) tx.update(recipientRef, { purchasedApps: arrayUnion(appIdToAccept) });
          tx.update(giftRef, { status: 'accepted', acceptedAt: Date.now() });
          title = String(gift.targetAppTitle || 'App gift');
        });
        showToast('Gift accepted', `${title} is now in your library.`, 'ph-check-circle', 'emerald');
        logActivity('GIFT', title, 'Accepted an app gift.');
        await window.renderHubGifts(true);
        await window.renderHubLibrary();
      } catch (err) {
        console.error('Accept app gift failed:', err);
        showModal('Could Not Accept Gift', err.message || 'Check the recipient access rules for app_gifts and your own user profile document.');
      }
    };

    window.renderHubGifts = async (forceHistory = false) => {
      if (!currentUser || !db) return;
      nexusPopulateGiftApps(window._preferredGiftAppId || '');
      window._preferredGiftAppId = '';
      const container = document.getElementById('nexus-gift-history');
      if (!container) return;
      container.innerHTML = '<p class="text-sm text-slate-500">Loading gifts…</p>';
      try {
        const [sentSnap, receivedSnap] = await Promise.all([
          getDocs(query(nexusAppGiftCollection(), where('fromUid', '==', currentUser.uid))),
          getDocs(query(nexusAppGiftCollection(), where('toUid', '==', currentUser.uid)))
        ]);
        const all = new Map();
        [...sentSnap.docs, ...receivedSnap.docs].forEach(d => all.set(d.id, { id: d.id, ...d.data() }));
        const gifts = [...all.values()].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0, 30);
        container.innerHTML = gifts.length ? gifts.map(g => {
          const outgoing = g.fromUid === currentUser.uid;
          return `<article class="rounded-xl border border-slate-700 bg-slate-900/60 p-3 flex items-start gap-3"><div class="w-10 h-10 shrink-0 rounded-xl bg-pink-500/10 text-pink-300 flex items-center justify-center"><i class="ph-fill ph-gift text-xl"></i></div><div class="flex-1 min-w-0"><div class="font-bold text-sm">${outgoing ? `Sent to ${sanitizeHTML(g.toName || 'another user')}` : `Received from ${sanitizeHTML(g.fromName || 'another user')}`}: ${sanitizeHTML(g.targetAppTitle || 'App gift')}</div><p class="text-xs text-slate-500 mt-1">${new Date(g.createdAt || Date.now()).toLocaleString()} · ${Number(g.price || 0).toLocaleString()} coins · ${sanitizeHTML(g.status || 'pending')}</p>${g.note ? `<p class="text-xs text-slate-300 mt-1">${sanitizeHTML(g.note)}</p>` : ''}${!outgoing && g.status === 'pending' ? `<button data-click="acceptAppGift" data-arg="${sanitizeHTML(g.id)}" class="mt-3 rounded-full bg-pink-400 px-3 py-1.5 text-xs font-black text-slate-950">Accept gift</button>` : ''}</div></article>`;
        }).join('') : '<p class="rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-500">No app gifts yet.</p>';
      } catch (err) {
        console.error('Gift history read failed:', err);
        container.innerHTML = '<p class="rounded-xl border border-amber-500/20 bg-amber-500/5 p-4 text-sm text-amber-200">Gift history needs read access to the private app_gifts collection for the sender or recipient. Sending a gift may still work even if history rules have not been added yet.</p>';
      }
    };

    const nexusPopulateStudioImportApps = () => {
      const select = document.getElementById('studio-import-app');
      if (!select || !currentUser) return;
      const owned = (window.apps || []).filter(a => a.authorId === currentUser.uid && a.payloadType === 'code' && typeof a.code === 'string');
      select.innerHTML = '<option value="">Choose one of your published HTML apps…</option>' + owned.map(a => `<option value="${sanitizeHTML(String(a.id))}">${sanitizeHTML(a.title)}</option>`).join('');
    };
    const nexusPopulateBackupApps = () => {
      const select = document.getElementById('nexus-backup-app');
      if (!select) return;
      const prior = select.value;
      const apps = (window.apps || []).filter(a => a.price === 0 || a.authorId === currentUser?.uid || (systemUsers.find(u=>u.uid===currentUser?.uid)?.purchasedApps || []).map(String).includes(String(a.id)));
      select.innerHTML = '<option value="">General / not linked to an app</option>' + apps.map(a => `<option value="${sanitizeHTML(String(a.id))}">${sanitizeHTML(a.title)}</option>`).join('');
      if ([...select.options].some(o => o.value === prior)) select.value = prior;
    };
