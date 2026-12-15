'use strict';
    window.toggleFollow = async (targetUid, developerName = 'developer') => {
        if (!currentUser || !db) return;
        const followId = String(targetUid || '').trim();
        const followName = String(developerName || 'developer').trim();
        if (!followId || followId === currentUser.uid) return;
        const meRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
        let me = systemUsers.find(u => u.uid === currentUser.uid) || null;
        try {
            // Read the signed-in user's current follow list before replacing it, so a
            // fast click during initial profile hydration cannot erase older follows.
            if (!me || !Array.isArray(me.following)) {
                const meSnap = await getDoc(meRef);
                me = meSnap.exists() ? nexusRememberUser(meSnap.data(), meSnap.id) : {};
            }
            const currentFollowing = Array.isArray(me?.following) ? me.following.map(String) : [];
            const isFollowing = currentFollowing.includes(followId) || currentFollowing.includes(followName);
            // Store stable UIDs going forward. Remove a legacy display-name entry too,
            // so existing follows continue to work after a developer changes their name.
            let nextFollowing;
            if (isFollowing) {
                nextFollowing = currentFollowing.filter(value => value !== followId && value !== followName);
            } else {
                nextFollowing = [...new Set([...currentFollowing.filter(value => value !== followName), followId])];
            }
            await updateDoc(meRef, { following: nextFollowing });
            nexusRememberUser({ ...me, uid: currentUser.uid, following: nextFollowing }, currentUser.uid);
            showToast(isFollowing ? 'Unfollowed' : 'Followed!', isFollowing ? `You are no longer following ${followName}.` : `You will now receive updates from ${followName}.`, isFollowing ? 'ph-user-minus' : 'ph-check-circle', isFollowing ? 'slate' : 'indigo');
            renderProfile(followId);
        } catch(err) {
            console.error('Follow sync error:', err);
            showModal('Error', 'Could not update follow status. Check your Firestore users-document permissions.');
        }
    };

    function renderProfile(targetData, fromLiveProfile = false) {
      if (!targetData) return;

      const searchStr = String(targetData).trim();
      const searchLower = searchStr.toLowerCase();
      const targetLooksLikeUid = nexusLooksLikeUid(searchStr);

      // Prefer the user's auth UID/document ID. Profile documents may not be in the
      // ordinary in-memory directory, so a targeted live listener fills that gap.
      let devUser = systemUsers.find(u => String(u.uid || '') === searchStr || String(u.id || '') === searchStr);
      const myName = currentUser?.customDisplayName || currentUser?.displayName || '';
      if (!devUser && currentUser && myName.trim().toLowerCase() === searchLower) {
          devUser = systemUsers.find(u => String(u.uid || '') === String(currentUser.uid));
      }
      if (!devUser) {
          devUser = systemUsers.find(u =>
             (u.customDisplayName || '').trim().toLowerCase() === searchLower ||
             (u.username || '').trim().toLowerCase() === searchLower ||
             (u.displayName || '').trim().toLowerCase() === searchLower
          );
      }

      const profileUid = String(devUser?.uid || (targetLooksLikeUid ? searchStr : '') || '').trim();
      if (profileUid) {
        nexusWatchViewedProfile(profileUid);
      } else if (!devUser && db && navigator.onLine && !fromLiveProfile) {
        void nexusFindUserByName(searchStr).then(found => {
          if (found && currentView === 'profile' && String(selectedAppId) === String(targetData)) renderProfile(targetData, true);
        });
      }

      // The published-app catalogue already carries authorId + developer. Use it as a
      // public fallback so a temporary profile-read delay never turns the page title
      // into a raw Firebase UID or incorrectly reports zero apps.
      const appsByAuthorId = profileUid
        ? window.apps.filter(app => String(app.authorId || '') === profileUid)
        : [];
      const catalogueDeveloperName = appsByAuthorId.find(app => String(app.developer || '').trim())?.developer || '';
      const rawDeveloperName = devUser?.customDisplayName || devUser?.username || devUser?.displayName || catalogueDeveloperName || '';
      const developerName = String(rawDeveloperName || (targetLooksLikeUid ? 'Nexus Developer' : searchStr)).trim();

      const devApps = window.apps.filter(a => {
          const matchesAuthor = !!profileUid && String(a.authorId || '') === profileUid;
          const matchesName = (a.developer || '').trim().toLowerCase() === developerName.trim().toLowerCase();
          return matchesAuthor || matchesName;
      }).filter(a => a.visibility !== 'private' || (currentUser && a.authorId === currentUser.uid) || window.isAuthorizedAdmin);
      
      let bannerUrl = '';
      if (devUser) {
          const bStyle = devUser.bannerStyle || 'default';
          if (bStyle === 'custom' && devUser.customBannerUrl) {
              bannerUrl = devUser.customBannerUrl;
          } else if (bStyle !== 'default' && BANNER_URLS[bStyle]) {
              bannerUrl = BANNER_URLS[bStyle];
          }
      }

      const headerCard = document.getElementById('profile-header-card');
      if (headerCard) {
          let bannerHTML = '';
          if (bannerUrl) {
              bannerHTML = `
              <div class="w-full h-48 sm:h-64 relative z-0 flex-shrink-0 bg-slate-900 border-b border-slate-800">
                  <img src="${bannerUrl}" class="w-full h-full object-cover" />
                  <div class="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent"></div>
              </div>`;
          } else {
              bannerHTML = `
              <div class="w-full h-32 sm:h-48 relative z-0 flex-shrink-0 bg-gradient-to-r from-indigo-600 via-purple-600 to-fuchsia-600 border-b border-slate-800">
                  <div class="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent"></div>
              </div>`;
          }

          headerCard.innerHTML = `
            ${bannerHTML}
            <div class="relative z-10 px-8 pb-8 sm:px-12 sm:pb-12 flex flex-col sm:flex-row items-center sm:items-start gap-6 sm:gap-8 w-full">
              <div id="profile-header-avatar" class="relative z-10 flex-shrink-0 -mt-16 sm:-mt-24">
                <img src="${getAvatarUrl(devUser || { customDisplayName: developerName })}" class="w-32 h-32 sm:w-40 sm:h-40 rounded-[2.5rem] shadow-2xl border-4 sm:border-[8px] ${devUser?.isNexusPlus ? 'border-fuchsia-500 shadow-[0_0_30px_rgba(217,70,239,0.6)]' : 'border-white dark:border-slate-900'} object-cover bg-slate-100 dark:bg-slate-800" />
              </div>
              <div class="flex-1 relative z-10 w-full mt-2 sm:mt-6">
                <div class="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-4 mb-2">
                  <div class="flex items-center justify-center sm:justify-start gap-3 w-full sm:w-auto flex-wrap">
                    <h1 id="profile-header-name" class="text-4xl sm:text-5xl font-black text-slate-900 dark:text-white tracking-tight break-all">${sanitizeHTML(developerName)}</h1>
                    <button id="edit-profile-btn" data-click="showEditProfile" class="hidden p-2.5 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-full text-slate-500 hover:text-indigo-500 dark:text-slate-400 dark:hover:text-indigo-400 transition-colors shadow-sm" title="Edit Profile & Bio">
                      <i class="ph-bold ph-pencil-simple text-sm"></i>
                    </button>
                  </div>
                  <!-- Developer Follow Button -->
                  <div id="developer-actions" class="flex-shrink-0"></div>
                </div>
                <p id="profile-header-stats" class="text-lg font-black text-amber-500 mb-3">${devApps.length} App${devApps.length !== 1 ? 's' : ''} Published</p>
                <p id="profile-header-bio" class="text-slate-600 dark:text-slate-400 font-medium mb-6 text-base sm:text-lg max-w-2xl">${devUser?.bio ? sanitizeHTML(devUser.bio) : "This developer prefers to keep an air of mystery and hasn't written a bio yet."}</p>
                <div class="flex flex-wrap justify-center sm:justify-start gap-4">
                  ${devUser?.isNexusPlus ? `
                  <span class="bg-gradient-to-r from-purple-600 to-pink-500 text-white px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 shadow-[0_0_15px_rgba(168,85,247,0.4)] border border-purple-400/50">
                    <i class="ph-fill ph-sparkle text-lg animate-pulse"></i> Nexus+ Member
                  </span>` : ''}
                  ${devUser && allowedDevs.some(d => d.id === devUser.uid) ? `
                  <span class="bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 shadow-sm border border-slate-200 dark:border-slate-700/50">
                    <i class="ph-fill ph-check-circle text-emerald-500 text-lg"></i> Verified Developer
                  </span>` : ''}
                </div>
              </div>
            </div>
          `;
      }

      const editBtn = document.getElementById('edit-profile-btn');
      const devActions = document.getElementById('developer-actions');
      const isMyProfile = !!(currentUser && profileUid && String(profileUid) === String(currentUser.uid));

      // Developer Studio: public announcement, links to outside work, and a compact release/status timeline.
      const studioSection = document.getElementById('developer-studio-section');
      if (studioSection) {
        const publicStudioApps = devApps.filter(a => a.visibility !== 'private' && a.releaseTrack !== 'beta');
        const studioLinks = Array.isArray(devUser?.studioLinks) ? devUser.studioLinks.slice(0, 5) : [];
        const studioAnnouncement = String(devUser?.studioAnnouncement || '').trim();
        const studioDomainUrl = normalizeHttpUrl(devUser?.studioDomainUrl || '');
        const timeline = [];
        publicStudioApps.forEach(a => {
          const appStatus = a.statusPageState || 'operational';
          const issues = Array.isArray(a.statusKnownIssues) ? a.statusKnownIssues : [];
          if ((appStatus !== 'operational' || a.statusPageMessage || issues.length) && a.statusUpdatedAt) {
            const sm = getAppStatusMeta(a);
            const statusBody = [a.statusPageMessage || '', ...issues.map(x => `Known issue: ${x}`)].filter(Boolean).join('\n');
            timeline.push({ type: 'status', title: `${a.title} · ${sm.label}`, body: statusBody || 'The developer updated this app’s service status.', timestamp: Number(a.statusUpdatedAt || 0), appId: a.id });
          }
          const versions = (Array.isArray(a.versionHistory) ? a.versionHistory : []).filter(v => v && v.releaseTrack !== 'beta').slice().sort((x, y) => Number(y.timestamp || 0) - Number(x.timestamp || 0));
          const latest = versions[0] || {};
          const notes = String(latest.changelog || a.changelog || '').trim();
          const releaseTime = Number(latest.timestamp || a.updatedAt || a.createdAt || 0);
          if (notes && releaseTime) timeline.push({ type: 'release', title: `${a.title} · v${latest.version || a.version || '1.0.0'}`, body: notes, timestamp: releaseTime, appId: a.id });
        });
        timeline.sort((a, b) => b.timestamp - a.timestamp);
        const timelineHtml = timeline.slice(0, 8).map(item => {
          const icon = item.type === 'release' ? 'ph-rocket-launch' : item.type === 'status' ? 'ph-heartbeat' : 'ph-megaphone';
          const tint = item.type === 'status' ? 'border-amber-500/30 bg-amber-500/5' : item.type === 'release' ? 'border-indigo-500/25 bg-indigo-500/5' : 'border-cyan-500/25 bg-cyan-500/5';
          const dateLabel = item.timestamp ? new Date(item.timestamp).toLocaleDateString() : 'Announcement';
          const openBtn = item.appId ? `<button data-click="navigate" data-arg="details" data-arg2="${sanitizeHTML(item.appId)}" class="mt-2 text-xs font-black text-theme-accent hover:underline">View app <i class="ph-bold ph-arrow-right"></i></button>` : '';
          return `<article class="rounded-2xl border ${tint} p-4"><div class="flex items-start gap-3"><div class="w-10 h-10 rounded-xl bg-slate-800 text-theme-accent flex items-center justify-center shrink-0"><i class="ph-fill ${icon} text-xl"></i></div><div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-2"><h4 class="font-black text-sm text-slate-900 dark:text-white">${sanitizeHTML(item.title)}</h4><span class="text-[10px] uppercase tracking-wider font-bold text-slate-500">${sanitizeHTML(dateLabel)}</span></div><p class="text-sm text-slate-600 dark:text-slate-300 mt-1 whitespace-pre-line break-words">${sanitizeHTML(item.body)}</p>${openBtn}</div></div></article>`;
        }).join('');
        const linksHtml = studioLinks.map(link => {
          const href = normalizeHttpUrl(link?.url);
          if (!href) return '';
          return `<a href="${sanitizeHTML(href)}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2 rounded-xl border border-cyber-border bg-slate-900/30 px-3 py-2 text-sm font-bold text-indigo-500 dark:text-indigo-300 hover:bg-indigo-500/10 break-all"><i class="ph-bold ph-arrow-square-out shrink-0"></i>${sanitizeHTML(String(link.label || new URL(href).hostname).slice(0, 48))}</a>`;
        }).filter(Boolean).join('');
        studioSection.innerHTML = `
          <section class="glass-panel rounded-3xl border border-cyber-border p-5 sm:p-6 shadow-lg">
            <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-4">
              <div><p class="text-[10px] uppercase tracking-[.2em] font-black text-theme-accent mb-1">Nexus Store · Creator page</p><h2 class="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2"><i class="ph-fill ph-buildings text-theme-accent"></i> ${sanitizeHTML(developerName)} Studio</h2><p class="text-sm text-slate-500 dark:text-slate-400 mt-1">Apps, release notes, service updates, and the creator’s other work in one place.</p></div>
              ${isMyProfile ? '<button data-click="openStudioSettings" class="shrink-0 rounded-xl bg-theme-accent text-black px-4 py-2.5 text-sm font-black hover:brightness-110"><i class="ph-bold ph-sliders-horizontal mr-1"></i> Customize Studio</button>' : ''}
            </div>
            ${studioAnnouncement ? `<div class="rounded-2xl border border-cyan-500/20 bg-cyan-500/5 p-4 mb-4"><p class="text-[10px] uppercase tracking-widest font-black text-cyan-500 mb-1"><i class="ph-fill ph-megaphone mr-1"></i> From the studio</p><p class="whitespace-pre-line text-sm text-slate-700 dark:text-slate-200">${sanitizeHTML(studioAnnouncement)}</p></div>` : (isMyProfile ? '<p class="text-sm text-slate-500 mb-4">Add a studio announcement so visitors know what you are working on.</p>' : '')}
            <div class="flex flex-wrap gap-2 mb-4">${studioDomainUrl ? `<a href="${sanitizeHTML(studioDomainUrl)}" target="_blank" rel="noopener noreferrer" class="flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3 py-2 text-sm font-black text-cyan-600 dark:text-cyan-300 hover:bg-cyan-500/20 break-all"><i class="ph-bold ph-globe-hemisphere-west"></i> Studio Website · ${sanitizeHTML(new URL(studioDomainUrl).hostname)} <i class="ph-bold ph-arrow-square-out"></i></a>` : ''}${linksHtml || (!studioDomainUrl ? '<span class="text-xs text-slate-500">No external projects linked yet.</span>' : '')}</div>
            <div class="grid grid-cols-3 gap-2 pt-4 border-t border-cyber-border"><div class="rounded-xl bg-slate-500/5 p-3"><p class="text-xl font-black">${publicStudioApps.length}</p><p class="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Public apps</p></div><div class="rounded-xl bg-slate-500/5 p-3"><p class="text-xl font-black">${publicStudioApps.filter(a => a.statusPageState && a.statusPageState !== 'operational').length}</p><p class="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Needs attention</p></div><div class="rounded-xl bg-slate-500/5 p-3"><p class="text-xl font-black">${studioLinks.filter(l => normalizeHttpUrl(l?.url)).length}</p><p class="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Other links</p></div></div>
          </section>
          <section class="glass-panel rounded-3xl border border-cyber-border p-5 sm:p-6 shadow-lg"><div class="flex items-center justify-between gap-3 mb-4"><div><h3 class="text-lg font-black text-slate-900 dark:text-white">Studio updates</h3><p class="text-xs text-slate-500 mt-1">Recent release notes and service-status updates from public apps.</p></div><i class="ph-fill ph-clock-counter-clockwise text-2xl text-theme-accent"></i></div><div class="space-y-3">${timelineHtml || '<div class="rounded-2xl border border-dashed border-cyber-border p-6 text-center"><i class="ph ph-notebook text-3xl text-slate-500"></i><p class="font-bold mt-2">No studio updates yet</p><p class="text-xs text-slate-500 mt-1">Published release notes and status changes will appear here.</p></div>'}</div></section>`;
      }

      if (isMyProfile) {
        if(editBtn) editBtn.classList.remove('hidden');
        if(devActions) devActions.innerHTML = '';
      } else {
        if(editBtn) editBtn.classList.add('hidden');
        
        if (currentUser) {
            const me = systemUsers.find(u => u.uid === currentUser.uid);
            const followingValues = Array.isArray(me?.following) ? me.following.map(String) : [];
            const followTargetId = profileUid || developerName;
            const isFollowing = followingValues.includes(String(followTargetId)) || followingValues.includes(developerName);
            if(devActions) devActions.innerHTML = `
                <div class="flex items-center gap-2">
                    <button data-click="toggleFollow" data-arg="${sanitizeHTML(followTargetId)}" data-arg2="${sanitizeHTML(developerName)}" class="px-6 py-2.5 rounded-2xl font-bold transition-all duration-300 shadow-sm flex items-center gap-2 ${isFollowing ? 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700' : 'bg-indigo-600 text-white hover:bg-indigo-500 hover:shadow-indigo-500/30'}">
                        ${isFollowing ? '<i class="ph-bold ph-check"></i> Following' : '<i class="ph-bold ph-plus"></i> Follow'}
                    </button>
                    ${devUser ? `
                    <button data-click="sendCoinsToUser" data-arg="${devUser.uid}" data-arg2="${sanitizeHTML(developerName)}" class="px-4 py-2.5 rounded-2xl font-bold transition-all duration-300 shadow-sm flex items-center gap-2 bg-yellow-100 text-yellow-700 hover:bg-yellow-200 dark:bg-yellow-900/30 dark:text-yellow-400 dark:hover:bg-yellow-900/50" title="Gift Coins">
                        <i class="ph-fill ph-gift text-lg"></i>
                    </button>
                    ` : ''}
                </div>
            `;
        } else {
            if(devActions) devActions.innerHTML = '';
        }
      }

      const gridContainer = document.getElementById('profile-grid-container');
      if (devApps.length > 0) {
        gridContainer.innerHTML = generateGridHtml(devApps);
      } else {
        gridContainer.innerHTML = `<div class="col-span-full py-20 text-center flex flex-col items-center">
            <div class="w-20 h-20 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 mb-4 text-slate-400">
                <i class="ph ph-package text-3xl"></i>
            </div>
            <h3 class="text-xl font-bold text-slate-900 dark:text-white mb-2">No public apps</h3>
            <p class="text-slate-500 font-medium">This developer hasn't published any public apps yet.</p>
        </div>`;
      }

      const favSection = document.getElementById('favorites-section');
      const favGridContainer = document.getElementById('favorites-grid-container');
      
      if (isMyProfile) {
        favSection.classList.remove('hidden');
        const favApps = window.apps.filter(a => myFavorites.has(a.id));
        if (favApps.length > 0) {
          favGridContainer.innerHTML = generateGridHtml(favApps);
        } else {
          favGridContainer.innerHTML = `<div class="col-span-full py-10 text-center text-slate-500 font-medium italic">You haven't saved any apps to your favorites yet.</div>`;
        }
      } else {
        favSection.classList.add('hidden');
      }

      const analyticsSection = document.getElementById('analytics-section');
      if (isMyProfile && devApps.length > 0) {
          if (navigator.onLine && devApps.some(a => !nexusLoadedReviewTimes.has(String(a.id)) || Date.now() - (nexusLoadedReviewTimes.get(String(a.id)) || 0) >= NEXUS_REVIEW_CACHE_TTL_MS)) {
            void nexusLoadReviewsForApps(devApps.map(a => a.id)).then(() => {
              if (currentView === 'profile' && String(selectedAppId) === String(targetData)) renderProfile(targetData);
            });
          }
          analyticsSection.classList.remove('hidden');
          if (typeof window.refreshNexusAiToolAppSelector === 'function') window.refreshNexusAiToolAppSelector(true);
          let totalRev = 0;
          let totalDl = 0;
          let totalStars = 0;
          let totalRatingsCount = 0;

          document.getElementById('analytics-app-list').innerHTML = devApps.map(a => {
              const rev = a.revenue || 0;
              const dl = a.downloads || 0;
              totalRev += rev;
              totalDl += dl;

              const r = appReviews.filter(review => review.targetAppId === a.id);
              if (r.length > 0) {
                  totalStars += r.reduce((acc, rv) => acc + rv.rating, 0);
                  totalRatingsCount += r.length;
              }
              
              const views = Math.floor(dl * (Math.random() * 2 + 1.5)); // Simulated views mapping to installs
              const convRate = views > 0 ? ((dl / views) * 100).toFixed(1) : '0.0';

              return `
                  <tr class="hover:bg-slate-50 dark:hover:bg-slate-800/20 transition-colors">
                      <td class="p-4 px-6 font-bold text-slate-900 dark:text-white flex items-center gap-3">
                          ${a.icon ? `<img src="${a.icon}" class="w-10 h-10 rounded-xl object-cover shadow-sm">` : `<div class="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-500 flex items-center justify-center shadow-sm"><i class="${a.iconClass||'ph-app-window'} text-xl"></i></div>`}
                          <div>
                            <div class="line-clamp-1">${sanitizeHTML(a.title)}</div>
                            <div class="text-[10px] text-slate-400 font-mono mt-0.5">ID: ${a.id.substring(0,8)}</div>
                          </div>
                      </td>
                      <td class="p-4 px-6 text-slate-600 dark:text-slate-300 font-medium"><i class="ph-fill ph-coin text-yellow-500"></i> ${a.price || 0}</td>
                      <td class="p-4 px-6 text-slate-600 dark:text-slate-300 font-medium">${dl}</td>
                      <td class="p-4 px-6 text-slate-500 dark:text-slate-400 font-medium">${convRate}%</td>
                      <td class="p-4 px-6 text-emerald-600 dark:text-emerald-400 font-black"><i class="ph-fill ph-coin"></i> ${rev}</td>
                  </tr>
              `;
          }).join('');

          document.getElementById('stat-revenue').textContent = totalRev.toLocaleString();
          document.getElementById('stat-downloads').textContent = totalDl.toLocaleString();
          document.getElementById('stat-rating').textContent = totalRatingsCount > 0 ? (totalStars / totalRatingsCount).toFixed(1) : '0.0';
          document.getElementById('stat-rating-count').textContent = `(${totalRatingsCount})`;
          document.getElementById('stat-views').textContent = Math.floor(totalDl * 3.4).toLocaleString(); // Mock aggregate views

          // Populate Recent Sales Feed & Graph from global activityLogs
          const salesFeed = document.getElementById('analytics-sales-feed');
          const devAppNames = devApps.map(a => a.title);

          window.currentProfileAppNames = devAppNames;
          const timeframeDropdown = document.getElementById('analytics-timeframe');
          if (timeframeDropdown) timeframeDropdown.value = '7d';
          window.updateAnalyticsChart('7d');
          
          // Filter logs where the action is a PURCHASE and the target matches one of the developer's apps
          const recentSales = activityLogs.filter(log => log.action === 'PURCHASE' && devAppNames.includes(log.targetName)).slice(0, 20);

          if (recentSales.length > 0) {
             salesFeed.innerHTML = recentSales.map(sale => `
                <div class="flex items-start gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-700/50 transition-all hover:bg-slate-100 dark:hover:bg-slate-800 group">
                   <div class="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400 flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform">
                      <i class="ph-fill ph-bag text-lg"></i>
                   </div>
                   <div class="min-w-0 flex-1">
                      <div class="font-bold text-sm text-slate-900 dark:text-white leading-tight mb-1"><span class="text-indigo-500">${sanitizeHTML(sale.displayName)}</span> bought <span class="opacity-80">${sanitizeHTML(sale.targetName)}</span></div>
                      <div class="text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1"><i class="ph-fill ph-clock"></i> ${new Date(sale.timestamp).toLocaleDateString()} at ${new Date(sale.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</div>
                   </div>
                </div>
             `).join('');
          } else {
             salesFeed.innerHTML = `
                <div class="text-center py-12 flex flex-col items-center">
                   <i class="ph-fill ph-ghost text-5xl text-slate-200 dark:text-slate-700 mb-3 drop-shadow-sm"></i>
                   <div class="text-sm font-bold text-slate-500">No recent transactions.</div>
                   <p class="text-xs text-slate-400 font-medium mt-1">When users buy your apps, they'll appear here.</p>
                </div>
             `;
          }

      } else {
          analyticsSection.classList.add('hidden');
      }
    }

    window.buyApp = async (targetAppId) => {
        const app = window.apps.find(a => a.id === targetAppId);
        if (!app || !currentUser) return;

        const me = systemUsers.find(u => u.uid === currentUser.uid);
        let bal = me?.balance;
        if (isNaN(bal) || bal === undefined) bal = 0;
        
        let appPrice = calculateAppPrice(app);
        
        let finalPrice = appPrice;
        if (isMidnightHour()) finalPrice = Math.floor(finalPrice * 0.75);
        if (me && me.isVIP) finalPrice = Math.floor(finalPrice * 0.5);
        if (me && me.isNexusPlus) finalPrice = 0;

        if (bal < finalPrice) {
            showModal('Insufficient Funds', `You need <span class="font-bold text-yellow-500"><i class="ph-fill ph-coin"></i> ${finalPrice}</span> Nexus Coins to purchase this app. You currently have ${bal}. Ask an admin to grant you more coins!`);
            return;
        }

        const btn = document.getElementById('btn-buy-app');
        if(btn) { btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i>'; btn.disabled = true; }

        try {
            if (app.authorId && app.authorId === currentUser.uid) {
                showModal('Your own app', 'You already have access to apps published by your account. No coins were changed.');
                if (btn) btn.disabled = false;
                return;
            }
            if (!db) throw new Error('The Store database is not connected. No coins were changed.');

            const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
            const sellerRef = app.authorId && finalPrice > 0 ? doc(db, 'artifacts', appId, 'public', 'data', 'users', app.authorId) : null;
            const activityRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'activity_logs'));
            const buyerName = me?.customDisplayName || currentUser.displayName || currentUser.email || 'Nexus User';
            let committedBalance = null;

            // Idempotent ownership check and balance verification run on the server transaction.
            // A double-click or another tab cannot charge twice for the same app.
            await runTransaction(db, async (tx) => {
                const buyerSnap = await tx.get(userRef);
                if (!buyerSnap.exists()) throw new Error('ACCOUNT_NOT_READY');
                const buyer = buyerSnap.data() || {};
                const owned = Array.isArray(buyer.purchasedApps) ? buyer.purchasedApps : [];
                if (owned.includes(app.id)) throw new Error('ALREADY_OWNED');
                const currentBalance = Math.max(0, Number(buyer.balance) || 0);
                if (currentBalance < finalPrice) throw new Error('INSUFFICIENT_BALANCE');

                let sellerSnap = null;
                if (sellerRef) sellerSnap = await tx.get(sellerRef);

                const nextBalance = currentBalance - finalPrice;
                committedBalance = nextBalance;
                tx.update(userRef, {
                    balance: nextBalance,
                    purchasedApps: [...owned, app.id]
                });
                if (sellerRef && finalPrice > 0) {
                    const sellerBalance = sellerSnap && sellerSnap.exists() ? Math.max(0, Number(sellerSnap.data().balance) || 0) : 0;
                    tx.set(sellerRef, { balance: sellerBalance + finalPrice }, { merge: true });
                }
                // Reuse the Store's existing activity log instead of adding a new ledger collection/read.
                tx.set(activityRef, {
                    uid: currentUser.uid,
                    displayName: buyerName,
                    action: 'PURCHASE',
                    targetName: app.title,
                    details: `Bought app for ${finalPrice} coins.`,
                    timestamp: Date.now()
                });
            });

            // Notify the developer after the financial transaction has committed; notification failure
            // must never make a successful purchase appear to have failed.
            if (app.authorId && finalPrice > 0) {
                try {
                    await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'user_messages'), {
                        recipientId: app.authorId,
                        text: `🎉 Someone just bought your app "${app.title}"! You earned ${finalPrice} coins.`,
                        timestamp: Date.now(), read: false, sender: 'Nexus System', senderId: null
                    });
                } catch (notifyError) { console.warn('Purchase succeeded, but developer notification did not send:', notifyError); }
            }

            // Analytics are non-critical and remain outside the purchase transaction.
            try {
                const appRef = doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', app.id);
                await setDoc(appRef, { revenue: increment(finalPrice), downloads: increment(1) }, { merge: true });
            } catch (analyticsError) { /* Keep a successful purchase successful if analytics cannot update. */ }

            installedApps.add(targetAppId);
            localStorage.setItem('nexus_installed', JSON.stringify([...installedApps]));
            showToast('Purchase successful', `${app.title} is now in your library. Your balance was verified safely.`, 'ph-bag', 'emerald');
            window.nexusOsRefreshDesktopWidgets?.();
            renderDetails(app.id);
        } catch(e) {
            console.error('Nexus coin-safe purchase did not commit:', e);
            const reason = String(e?.message || '');
            if (reason === 'ALREADY_OWNED') {
                showModal('Already owned', 'This app is already on your account. No extra coins were charged.');
                renderDetails(app.id);
            } else if (reason === 'INSUFFICIENT_BALANCE') {
                showModal('Balance changed', 'Your latest balance is lower than this price. No coins were charged. Open Nexus Wallet to verify your current balance.');
            } else if (reason === 'ACCOUNT_NOT_READY') {
                showModal('Account unavailable', 'Your Store account could not be verified. No coins were charged.');
            } else {
                showModal('Purchase not completed', 'The Store could not verify and complete this purchase. No coins should be deducted unless the transaction committed. Check your balance history before trying again.');
            }
            if(btn) { btn.innerHTML = '<i class="ph-fill ph-coin"></i> Try again'; btn.disabled = false; }
        }
    };

    function renderDetails(targetAppId) {
      const app = window.apps.find(a => a.id === targetAppId);
      if (!app) return;
      // Only use compressed JPEG data URLs generated by the publisher; arbitrary stored strings are ignored.
      const appPageBackground = nexusSafeAppPageBackground(app.pageBackground);
      const safePageHex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : '';
      const appPageAccent = safePageHex(app.pageThemeColors?.accent) || '#6366f1';
      const appPageSecondary = safePageHex(app.pageThemeColors?.secondary) || '#22d3ee';
      const pageColorRgba = (hex, alpha) => {
        const n = parseInt(hex.slice(1), 16);
        return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
      };

      const isInstalled = installedApps.has(app.id);
      const stats = getAppStats(app);
      const isAuthorizedAdmin = window.isAuthorizedAdmin;
      
      const me = currentUser ? systemUsers.find(u => u.uid === currentUser.uid) : null;
      const purchasedApps = me?.purchasedApps || [];
      const isVIP = me && me.isVIP;
      const isNexusPlus = me && me.isNexusPlus;
      const isMidnight = isMidnightHour();
      
      let finalPrice = calculateAppPrice(app);
      if (isMidnight) finalPrice = Math.floor(finalPrice * 0.75);
      if (isVIP) finalPrice = Math.floor(finalPrice * 0.5);
      if (isNexusPlus) finalPrice = 0;
      
      const hasAccess = app.price === 0 || isNexusPlus || purchasedApps.includes(app.id) || (currentUser && app.authorId === currentUser.uid) || isAuthorizedAdmin;

      // Find related apps (same category or developer, excluding current app and private apps)
      const relatedApps = window.apps.filter(a => a.id !== targetAppId && a.visibility !== 'private' && (a.category === app.category || a.developer === app.developer)).slice(0, 6);

      let history = app.versionHistory || [];
      if (history.length === 0) {
         history = [{
           version: app.version || '1.0.0',
           changelog: app.changelog || 'Initial release',
           payloadType: app.payloadType,
           code: app.code,
           appUrl: app.appUrl,
           timestamp: app.createdAt || Date.now()
         }];
      }
      // Only show beta build versions to their invite list, the publisher, or the authenticated admin UI.
      history = history.filter(v => v.releaseTrack !== 'beta' || (currentUser && (app.authorId === currentUser.uid || (currentUser.emailVerified && Array.isArray(v.betaTesterEmails) && v.betaTesterEmails.includes(String(currentUser.email || '').toLowerCase())) || (currentUser.emailVerified && Array.isArray(app.betaTesterEmails) && app.betaTesterEmails.includes(String(currentUser.email || '').toLowerCase()))) || isAuthorizedAdmin));
      if (!history.length) return;
      history.sort((a, b) => b.timestamp - a.timestamp); 

      const selectedVersionStr = window.selectedAppVersion || history[0].version;
      const activeVersionObj = history.find(v => v.version === selectedVersionStr) || history[0];
      const hasActiveVersionAccess = hasAccess || (activeVersionObj.releaseTrack === 'beta' && currentUser && (app.authorId === currentUser.uid || (currentUser.emailVerified && Array.isArray(activeVersionObj.betaTesterEmails) && activeVersionObj.betaTesterEmails.includes(String(currentUser.email || '').toLowerCase())) || (currentUser.emailVerified && Array.isArray(app.betaTesterEmails) && app.betaTesterEmails.includes(String(currentUser.email || '').toLowerCase()))));

      const versionSelector = history.length > 1 ? `
        <div class="mt-4 inline-flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-inner">
          <label class="text-xs font-bold text-slate-500 uppercase tracking-widest">Version:</label>
          <select onchange="window.selectedAppVersion = this.value; window.selectedAppVersionAppId = '${app.id}'; window.navigate('details', '${app.id}')" class="bg-transparent border-none p-0 font-bold text-sm text-slate-700 dark:text-slate-300 outline-none focus:ring-0 cursor-pointer">
              ${history.map(v => `<option value="${sanitizeHTML(v.version)}" ${v.version === activeVersionObj.version ? 'selected' : ''}>v${sanitizeHTML(v.version)}</option>`).join('')}
          </select>
        </div>
      ` : '';
      const publicCompareCount = history.filter(v => v && v.releaseTrack !== 'beta' && ['code', 'url', 'none'].includes(v.payloadType)).length;
      const versionComparisonButton = publicCompareCount > 1 ? `<button data-click="openVersionComparison" data-arg="${sanitizeHTML(app.id)}" class="mt-4 ml-2 inline-flex items-center gap-2 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-3 py-2 text-xs font-black text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/20"><i class="ph-bold ph-git-compare"></i> Compare versions</button>` : '';

      const appStatusMeta = getAppStatusMeta(app);
      const canManageAppStatus = !!(currentUser && app.authorId && app.__storeDoc && (app.authorId === currentUser.uid || isAuthorizedAdmin));
      const statusIssues = Array.isArray(app.statusKnownIssues) ? app.statusKnownIssues.filter(x => String(x || '').trim()).slice(0, 6) : [];
      const appStatusCardHtml = `
        <section class="mb-8 max-w-3xl rounded-3xl border ${appStatusMeta.border} ${appStatusMeta.bg} p-5 sm:p-6">
          <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-2 mb-2"><i class="ph-fill ph-heartbeat text-xl ${appStatusMeta.text}"></i><h3 class="font-black text-slate-900 dark:text-white">App Status</h3><span class="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] uppercase tracking-wider font-black ${appStatusMeta.pill}"><span class="w-1.5 h-1.5 rounded-full ${appStatusMeta.dot}"></span>${sanitizeHTML(appStatusMeta.label)}</span></div>
              <p class="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line">${sanitizeHTML(app.statusPageMessage || (appStatusMeta.key === 'operational' ? 'No active service issue has been reported by the developer.' : 'The developer has updated this app’s service status.'))}</p>
              ${statusIssues.length ? `<div class="mt-3"><p class="text-[10px] uppercase tracking-widest font-black text-slate-500 mb-1">Known issues</p><ul class="list-disc pl-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">${statusIssues.map(issue => `<li>${sanitizeHTML(String(issue))}</li>`).join('')}</ul></div>` : ''}
              <p class="text-[10px] text-slate-500 mt-3">${app.statusUpdatedAt ? `Last updated ${sanitizeHTML(new Date(app.statusUpdatedAt).toLocaleString())}` : 'Status has not been updated by the developer yet.'} · Developer-reported status</p>
            </div>
            ${canManageAppStatus ? `<button data-click="openAppStatusEditor" data-arg="${sanitizeHTML(app.id)}" class="shrink-0 rounded-xl border border-cyber-border bg-slate-900/30 px-4 py-2.5 text-xs font-black text-slate-700 dark:text-slate-200 hover:border-theme-accent"><i class="ph-bold ph-pencil-simple mr-1"></i> Update Status</button>` : ''}
          </div>
        </section>`;

      const publicReleaseCount = (Array.isArray(app.versionHistory) ? app.versionHistory : []).filter(v => v && v.releaseTrack !== 'beta').length || 1;
      const publicStatsCardHtml = app.publicStatsEnabled ? `<section class="mb-8 max-w-3xl rounded-3xl border border-indigo-500/20 bg-indigo-500/5 p-5"><div class="flex items-center gap-2 mb-3"><i class="ph-fill ph-chart-bar text-xl text-indigo-400"></i><h3 class="font-black text-slate-900 dark:text-white">Public App Statistics</h3></div><div class="grid grid-cols-3 gap-2"><div class="rounded-xl bg-slate-500/5 p-3"><p class="text-xl font-black text-slate-900 dark:text-white">${Math.max(0, Number(app.downloads || 0)).toLocaleString()}</p><p class="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Recorded downloads</p></div><div class="rounded-xl bg-slate-500/5 p-3"><p class="text-xl font-black text-slate-900 dark:text-white">${sanitizeHTML(String(stats.rating || '0.0'))}</p><p class="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Rating (${sanitizeHTML(String(stats.count || '0'))})</p></div><div class="rounded-xl bg-slate-500/5 p-3"><p class="text-xl font-black text-slate-900 dark:text-white">${publicReleaseCount}</p><p class="text-[10px] uppercase tracking-wider text-slate-500 font-bold">Public releases</p></div></div><p class="text-[10px] text-slate-500 mt-3">Numbers are based on currently available Store records and may not represent unique installs.</p></section>` : '';

      const payloadInfo = app.releaseStatus === 'comingSoon'
        ? { icon: 'ph-calendar-star', title: 'Coming Soon', desc: 'This app has not launched yet. Notify me will save your release alert in Nexus Store.' }
        : app.releaseStatus === 'betaOnly'
          ? { icon: 'ph-lock-key', title: 'Invite-Only Beta', desc: 'This listing has no public build. Sign in with an invited tester account to view and launch its private beta.' }
          : activeVersionObj.payloadType === 'url'
            ? { icon: 'ph-globe', title: 'Web Link Attached', desc: "This version connects to an external website. Opening it will launch a new tab to the publisher's destination." }
            : activeVersionObj.payloadType === 'none'
              ? { icon: 'ph-calendar-star', title: 'Web Build Not Uploaded', desc: 'The developer has announced this app but has not uploaded a public web build yet.' }
              : activeVersionObj.payloadType === 'code'
                ? { icon: 'ph-code', title: 'Web App Code', desc: "This release contains HTML/JavaScript that opens in a separate tab." }
                : { icon: 'ph-warning-circle', title: 'Web Release Unavailable', desc: 'The selected release does not contain a supported web build. Ask the developer to publish a code or URL version.' };

      const offlineReadinessHtml = activeVersionObj.payloadType === 'url'
        ? `<div class="mt-4 inline-flex items-center gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs font-bold text-amber-600 dark:text-amber-300"><i class="ph-fill ph-wifi-high"></i> Internet required · external web app</div>`
        : activeVersionObj.payloadType === 'code' && activeVersionObj.code
          ? `<div class="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-700 dark:text-emerald-300"><i class="ph-fill ph-check-circle"></i> HTML build available · external assets may still need internet</div>`
          : `<div class="mt-4 inline-flex items-center gap-2 rounded-xl border border-slate-500/25 bg-slate-500/10 px-3 py-2 text-xs font-bold text-slate-500"><i class="ph-fill ph-cloud-slash"></i> Build not available for offline launch</div>`;

      const mainActionHtml = app.releaseStatus === 'comingSoon' ? `
        <button data-click="notifyComingSoon" data-arg="${sanitizeHTML(app.id)}" class="bg-theme-accent hover:brightness-110 text-black px-8 h-14 rounded-2xl font-black text-lg transition-all shadow-xl flex-1 sm:flex-none flex items-center justify-center gap-2"><i class="ph-fill ph-bell-ringing text-2xl"></i> Notify Me</button>
      ` : app.releaseStatus === 'betaOnly' ? `
        <button data-click="openPrivateBetaBuilds" data-arg="${sanitizeHTML(app.id)}" class="bg-gradient-to-r from-violet-500 to-indigo-600 hover:brightness-110 text-white px-8 h-14 rounded-2xl font-black text-lg transition-all shadow-xl flex-1 sm:flex-none flex items-center justify-center gap-2"><i class="ph-fill ph-lock-key text-2xl"></i> View Beta Builds</button>
      ` : app.isBroken ? `
        <button disabled class="bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 px-8 h-14 rounded-2xl font-black text-lg cursor-not-allowed flex-1 sm:flex-none flex items-center justify-center gap-2"><i class="ph-bold ph-prohibit text-xl"></i> Disabled</button>
      ` : activeVersionObj.payloadType === 'none' ? `
        <button disabled class="bg-slate-200 dark:bg-slate-800 text-slate-400 dark:text-slate-500 px-8 h-14 rounded-2xl font-black text-lg cursor-not-allowed flex-1 sm:flex-none flex items-center justify-center gap-2"><i class="ph ph-hourglass"></i> Web Build Unavailable</button>
      ` : (!hasActiveVersionAccess ? `
        <button id="btn-buy-app" data-click="buyApp" data-arg="${sanitizeHTML(app.id)}" class="bg-yellow-500 hover:bg-yellow-400 text-slate-900 px-8 h-14 rounded-2xl font-black text-lg transition-all shadow-xl flex-1 sm:flex-none flex items-center justify-center gap-2">Buy for <i class="ph-fill ph-coin"></i> ${finalPrice}</button>
        <button data-click="promptGiftApp" data-arg="${sanitizeHTML(app.id)}" class="bg-pink-100 hover:bg-pink-200 text-pink-600 dark:bg-pink-900/30 dark:text-pink-400 px-6 h-14 rounded-2xl font-bold text-lg flex-1 sm:flex-none flex items-center justify-center gap-2 border border-pink-200 dark:border-pink-800/50"><i class="ph-fill ph-gift text-2xl"></i> Gift</button>
      ` : !isInstalled ? `
        <button data-click="installApp" data-arg="${sanitizeHTML(app.id)}" class="bg-indigo-600 hover:bg-indigo-500 text-white px-8 h-14 rounded-2xl font-bold text-lg transition-all shadow-xl flex-1 sm:flex-none flex items-center justify-center gap-2"><i class="ph ph-cloud-arrow-down text-2xl"></i> Get App</button>
      ` : `
        <button data-click="runApp" data-arg="${sanitizeHTML(app.id)}" class="bg-gradient-to-r from-indigo-500 to-purple-500 hover:brightness-110 text-white px-8 h-14 rounded-2xl font-bold text-lg transition-all shadow-xl flex-1 sm:flex-none flex items-center justify-center gap-2"><i class="ph-fill ph-play text-xl"></i> Open App</button>
      `);

      const detailsHtml = `
        <div class="max-w-[90rem] w-full mx-auto" style="--nexus-app-page-accent:${appPageAccent};--nexus-app-page-secondary:${appPageSecondary};">
          <button data-click="navigate" data-arg="home" class="mb-8 flex items-center gap-2 transition-colors font-bold group px-4 py-2 rounded-full shadow-sm w-fit hover:shadow-md bg-white text-slate-50 hover:text-indigo-600 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-white border border-slate-100 dark:border-slate-800">
            <i class="ph ph-caret-left text-xl group-hover:-translate-x-1 transition-transform"></i> Back
          </button>

          <div class="rounded-[3rem] shadow-[0_20px_60px_rgba(0,0,0,0.05)] border overflow-hidden relative bg-white border-slate-100 dark:bg-slate-900 dark:border-slate-800" style="border-color:${pageColorRgba(appPageAccent, appPageBackground ? .38 : .12)};box-shadow:0 24px 76px ${pageColorRgba(appPageAccent, appPageBackground ? .18 : .04)};">
            <div class="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
               ${appPageBackground ? `<img src="${appPageBackground}" alt="" class="absolute inset-0 w-full h-full object-cover" style="opacity:.82;filter:saturate(1.08) contrast(1.02);" />` : (app.icon ? `<img loading="lazy" decoding="async" src="${app.icon}" alt="" class="absolute inset-0 w-full h-full object-cover blur-[75px] scale-125" style="opacity:.20;" />` : `<div class="absolute inset-0 ${app.bgClass || 'bg-slate-700'}" style="opacity:.18;"></div>`)}
               <div class="absolute inset-0" style="background:linear-gradient(145deg,${pageColorRgba(appPageAccent, appPageBackground ? .18 : .14)} 0%,${pageColorRgba(appPageSecondary, appPageBackground ? .12 : .10)} 42%,${document.documentElement.classList.contains('dark') ? 'rgba(5,10,20,.30)' : 'rgba(248,250,252,.22)'} 100%),linear-gradient(180deg,${document.documentElement.classList.contains('dark') ? 'rgba(8,13,25,.08)' : 'rgba(255,255,255,.06)'} 0%,${document.documentElement.classList.contains('dark') ? 'rgba(8,13,25,.30)' : 'rgba(255,255,255,.26)'} 100%);"></div>
               <div class="absolute inset-x-0 top-0 h-1" style="background:linear-gradient(90deg,${appPageAccent},${appPageSecondary},transparent);"></div>
            </div>

            <div class="p-8 sm:p-12 relative z-10">
              
              ${app.isBroken ? `
                <div class="mb-8 p-6 rounded-2xl bg-amber-50 dark:bg-amber-900/20 border-2 border-amber-500/30 flex items-start gap-4 animate-fade-in shadow-inner">
                   <div class="bg-amber-500 text-white p-2.5 rounded-xl mt-1 shadow-md"><i class="ph-bold ph-warning text-2xl"></i></div>
                   <div>
                      <h3 class="text-amber-800 dark:text-amber-400 font-black text-xl mb-1">App Under Maintenance</h3>
                      <p class="text-amber-700 dark:text-amber-300 font-medium">${sanitizeHTML(app.brokenReason) || 'This app has been flagged by administrators and may not function properly at this time.'}</p>
                   </div>
                </div>
              ` : ''}

              <div class="flex flex-col sm:flex-row gap-8 items-start sm:items-center mb-12">
                ${app.icon ? 
                  `<img loading="lazy" decoding="async" src="${app.icon}" class="w-36 h-36 sm:w-48 sm:h-48 rounded-[2.5rem] shadow-2xl object-cover flex-shrink-0 border-4 border-white dark:border-slate-800" />`
                  :
                  `<div class="w-36 h-36 sm:w-48 sm:h-48 rounded-[2.5rem] shadow-2xl flex-shrink-0 border-4 border-white dark:border-slate-800 flex items-center justify-center text-white ${app.bgClass || 'bg-slate-600'}">
                    <i class="${app.iconClass || 'ph-app-window'} text-[5rem] sm:text-[7rem]"></i>
                   </div>`
                }
                <div class="flex-1 w-full">
                  <h1 class="text-4xl sm:text-5xl font-black mb-2 tracking-tight text-slate-900 dark:text-white flex items-center gap-3 flex-wrap">
                    ${sanitizeHTML(app.title)}
                    ${app.isVerified ? '<i class="ph-fill ph-shield-check text-emerald-500 text-3xl sm:text-4xl" title="Verified Safe"></i>' : ''}
                    ${app.visibility === 'private' ? '<i class="ph-fill ph-lock-key text-2xl sm:text-3xl text-slate-400" title="Private App"></i>' : ''}
                  </h1>
                  
                  <button data-click="navigate" data-arg="profile" data-arg2="${app.authorId || sanitizeHTML(app.developer)}" class="text-xl text-indigo-500 hover:text-indigo-600 dark:hover:text-indigo-400 font-bold mb-6 transition-colors inline-flex items-center gap-2">
                    ${sanitizeHTML(app.developer)} <i class="ph-bold ph-arrow-up-right text-sm"></i>
                  </button>
                  
                  <div class="flex flex-wrap gap-6 text-slate-600 mb-8">
                    ${app.isVerified ? `
                    <div class="flex flex-col items-center justify-center rounded-2xl px-5 py-3 border min-w-[100px] bg-emerald-50 border-emerald-100 dark:bg-emerald-900/20 dark:border-emerald-800/50 shadow-sm">
                      <span class="text-lg font-black text-emerald-600 dark:text-emerald-400 flex items-center gap-1"><i class="ph-fill ph-shield-check"></i> Safe</span>
                      <span class="text-xs font-bold text-emerald-500/70 uppercase tracking-wide">Verified</span>
                    </div>
                    ` : ''}
                    <div class="flex flex-col items-center justify-center rounded-2xl px-5 py-3 border min-w-[100px] bg-slate-50 border-slate-100 dark:bg-slate-800/50 dark:border-slate-700 relative">
                      ${app.dynamicPricing ? '<div class="absolute -top-3 -right-3 bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-400 p-1.5 rounded-full shadow-sm"><i class="ph-fill ph-sparkle text-xs" title="AI Price Managed"></i></div>' : ''}
                      <span class="text-lg font-black flex items-center gap-1 text-slate-900 dark:text-white">
                        ${app.price > 0 ? (isNexusPlus ? `<i class="ph-fill ph-sparkle text-purple-500" title="Nexus+ Free Access"></i> <span class="text-purple-500">Free</span>` : (isVIP ? `<i class="ph-fill ph-star text-purple-500" title="VIP Discount"></i> <i class="ph-fill ph-coin text-yellow-500"></i> <span class="line-through text-slate-400 text-sm mr-1">${app.price}</span>${finalPrice}` : (isMidnight ? `<i class="ph-fill ph-moon-stars text-indigo-500" title="Midnight Hour 25% Off"></i> <i class="ph-fill ph-coin text-yellow-500"></i> <span class="line-through text-slate-400 text-sm mr-1">${app.price}</span>${finalPrice}` : `<i class="ph-fill ph-coin text-yellow-500"></i> ${finalPrice}`))) : 'Free'}
                      </span>
                      <span class="text-xs font-bold text-slate-400 uppercase tracking-wide">Price</span>
                    </div>
                  </div>
                  
                  ${versionSelector}${versionComparisonButton}

                  <div class="flex flex-col sm:flex-row flex-wrap gap-4 mt-8">
                    ${mainActionHtml}
                    ${app.hasPrivateBeta && app.releaseStatus !== 'betaOnly' ? `<button data-click="openPrivateBetaBuilds" data-arg="${sanitizeHTML(app.id)}" class="px-5 h-14 rounded-2xl border border-violet-300/40 bg-violet-500/10 text-violet-600 dark:text-violet-300 font-bold flex items-center justify-center gap-2"><i class="ph-fill ph-flask text-xl"></i> Beta Builds</button>` : ''}
                    ${app.demoUrl && normalizeHttpUrl(app.demoUrl) && app.visibility !== 'private' ? `<button data-click="openInteractiveDemo" data-arg="${sanitizeHTML(app.id)}" class="px-5 h-14 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 font-black flex items-center justify-center gap-2"><i class="ph-fill ph-game-controller text-xl"></i> Try Interactive Demo</button>` : ''}

                    <div class="flex items-center gap-4 justify-center sm:justify-start w-full sm:w-auto flex-wrap">
                      ${hasAccess && !app.isBroken && app.releaseStatus !== 'comingSoon' ? `
                        ${app.allowDownload !== false && ['code', 'url'].includes(activeVersionObj.payloadType) ? `
                        <button data-click="downloadApp" data-arg="${app.id}" class="w-14 h-14 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-1 active:translate-y-0 flex-shrink-0 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white" title="Download .html">
                          <i class="ph ph-download-simple text-2xl"></i>
                        </button>
                        ` : ''}
                        <button data-click="embedApp" data-arg="${app.id}" class="w-14 h-14 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-1 active:translate-y-0 flex-shrink-0 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white" title="Embed App Widget">
                          <i class="ph ph-code text-2xl"></i>
                        </button>
                      ` : ''}

                      <button data-click="shareApp" data-arg="${sanitizeHTML(app.title)}" class="w-14 h-14 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-1 active:translate-y-0 flex-shrink-0 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white" title="Share App">
                        <i class="ph ph-share-network text-2xl"></i>
                      </button>
                      <button data-click="toggleFavorite" data-arg="${app.id}" class="w-14 h-14 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-1 active:translate-y-0 flex-shrink-0 flex items-center justify-center ${myFavorites.has(app.id) ? 'bg-pink-50 text-pink-500 hover:bg-pink-100 dark:bg-pink-900/20 dark:hover:bg-pink-900/40' : 'bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white'}" title="${myFavorites.has(app.id) ? 'Remove from Favorites' : 'Add to Favorites'}">
                        <i class="${myFavorites.has(app.id) ? 'ph-fill' : 'ph'} ph-heart text-2xl"></i>
                      </button>
                      ${hasAccess && app.authorId && currentUser && app.authorId !== currentUser.uid ? `
                        <button data-click="tipDeveloper" data-arg="${app.authorId}" data-arg2="${sanitizeHTML(app.developer)}" class="w-14 h-14 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-1 active:translate-y-0 flex-shrink-0 flex items-center justify-center bg-yellow-50 hover:bg-yellow-100 text-yellow-600 dark:bg-yellow-900/20 dark:hover:bg-yellow-900/40 dark:text-yellow-400" title="Tip Developer">
                          <i class="ph-fill ph-hand-coins text-2xl"></i>
                        </button>
                      ` : ''}
                      ${isAuthorizedAdmin ? `
                        <button data-click="adminToggleVerify" data-arg="${app.id}" class="w-14 h-14 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-1 active:translate-y-0 flex-shrink-0 flex items-center justify-center ${app.isVerified ? 'bg-emerald-50 text-emerald-600 hover:bg-emerald-100 dark:bg-emerald-900/20 dark:hover:bg-emerald-900/40 dark:text-emerald-400' : 'bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white'}" title="${app.isVerified ? 'Remove Verification' : 'Verify App Safe'}">
                        <i class="ph-fill ph-shield-check text-2xl"></i>
                      </button>
                      ` : ''}
                      ${currentUser && app.authorId === currentUser.uid ? `
                        <button data-click="showCreateAdModal" data-arg="${app.id}" class="w-14 h-14 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-1 active:translate-y-0 flex-shrink-0 flex items-center justify-center bg-yellow-50 hover:bg-yellow-100 text-yellow-600 dark:bg-yellow-900/20 dark:hover:bg-yellow-900/40 dark:text-yellow-400" title="Promote App">
                          <i class="ph ph-megaphone text-2xl"></i>
                        </button>
                        <button data-click="navigate" data-arg="upload" data-arg2="${app.id}" class="w-14 h-14 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-1 active:translate-y-0 flex-shrink-0 flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white" title="Edit App">
                          <i class="ph ph-pencil-simple text-2xl"></i>
                        </button>
                        <button data-click="deleteApp" data-arg="${app.id}" class="w-14 h-14 rounded-2xl transition-all duration-300 shadow-sm hover:shadow-md hover:-translate-y-1 active:translate-y-0 flex-shrink-0 flex items-center justify-center bg-red-50 hover:bg-red-100 text-red-600 dark:bg-red-900/20 dark:hover:bg-red-900/40 dark:text-red-400" title="Delete App">
                          <i class="ph ph-trash text-2xl"></i>
                        </button>
                      ` : ''}
                    </div>
                  </div>
                </div>
              </div>

              <hr class="mb-10 border-slate-100 dark:border-slate-800" />

              ${app.screenshots && app.screenshots.length > 0 ? `
                <div class="mb-12">
                  <h3 class="text-2xl font-black mb-6 tracking-tight text-slate-900 dark:text-white">Preview</h3>
                  <div class="flex gap-6 overflow-x-auto pb-6 snap-x snap-mandatory hide-scrollbar">
                    ${app.screenshots.map(img => `
                      <img src="${img}" class="h-72 sm:h-96 w-auto rounded-[2rem] object-cover shadow-[0_10px_30px_rgba(0,0,0,0.08)] snap-center border hover:scale-[1.02] transition-transform duration-300 cursor-pointer border-slate-100 dark:border-slate-800" />
                    `).join('')}
                  </div>
                </div>
              ` : ''}

              ${appStatusCardHtml}
              ${publicStatsCardHtml}

              <div class="mb-10 max-w-3xl bg-indigo-50/50 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/50 rounded-3xl p-6 relative overflow-hidden shadow-inner animate-fade-in">
                <div class="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>
                <h3 class="text-lg font-black mb-2 tracking-tight text-indigo-900 dark:text-indigo-200 flex items-center gap-2">
                  <i class="ph-fill ph-sparkle text-indigo-500"></i> App Analysis
                </h3>
                <div id="overview-text-${app.id}" class="nx-ai-rich text-base font-medium text-indigo-800/80 dark:text-indigo-200/80">${app.trueAiOverview ? window.nexusRenderAIText(app.trueAiOverview) : (window.aiReady ? '<div class="py-1"><div class="dot-flashing"></div></div>' : 'AI Engine is initializing...')}</div>
              </div>

              <div class="mb-10 max-w-3xl">
                <h3 class="text-2xl font-black mb-4 tracking-tight text-slate-900 dark:text-white">About</h3>
                <p class="text-lg leading-relaxed whitespace-pre-line font-medium text-slate-600 dark:text-slate-300">${sanitizeHTML(app.description)}</p>
              </div>

              <div class="mb-10 max-w-3xl rounded-3xl border border-sky-500/20 bg-sky-500/5 p-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div class="flex items-start gap-3"><i class="ph-fill ph-shield-check text-2xl text-sky-400 mt-0.5"></i><div><h3 class="font-black">App Transparency Report</h3><p class="text-sm text-slate-400 mt-1">Review the developer identity, last update, declared external destinations, and privacy-policy disclosure.</p></div></div>
                  <button data-click="openAppTransparency" data-arg="${sanitizeHTML(app.id)}" class="rounded-full border border-sky-500/30 bg-sky-500/10 px-4 py-2 text-xs font-black text-sky-600 dark:text-sky-300 hover:bg-sky-500/20 shrink-0"><i class="ph-bold ph-file-magnifying-glass mr-1"></i> View report</button>
                </div>
              </div>

              <div class="mb-10 max-w-3xl rounded-3xl border border-amber-500/20 bg-amber-500/5 p-5">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div class="flex items-start gap-3"><i class="ph-fill ph-bug-beetle text-2xl text-amber-400 mt-0.5"></i><div><h3 class="font-black">Something not working?</h3><p class="text-sm text-slate-400 mt-1">Send a bug report to the developer. Reports are private to the publisher and store admins.</p></div></div>
                  <div class="flex flex-wrap gap-2">
                    <button data-click="reportAppProblem" data-arg="${sanitizeHTML(app.id)}" class="rounded-full bg-amber-500 text-slate-950 px-4 py-2 text-xs font-black hover:bg-amber-400">Report a problem</button>
                    ${currentUser && (app.authorId === currentUser.uid || isAuthorizedAdmin) ? `<button data-click="viewAppBugReports" data-arg="${sanitizeHTML(app.id)}" class="rounded-full border border-cyber-border px-4 py-2 text-xs font-bold hover:border-amber-400">View reports</button>` : ''}
                  </div>
                </div>
              </div>

              <hr class="mb-10 border-slate-100 dark:border-slate-800" />
              
              <div class="mb-10 max-w-3xl">
                <div class="flex items-center justify-between mb-6">
                  <h3 class="text-2xl font-black tracking-tight text-slate-900 dark:text-white">Reviews & Ratings</h3>
                  <!-- NEW: AI REVIEW CONSENSUS SUMMARIZER -->
                  <button data-click="generateAiReviewSummary" data-arg="${app.id}" class="text-sm font-bold text-indigo-600 bg-indigo-100 hover:bg-indigo-200 dark:text-indigo-400 dark:bg-indigo-900/30 dark:hover:bg-indigo-900/50 px-4 py-2 rounded-xl transition-all flex items-center gap-2 shadow-sm active:scale-95">
                    <i class="ph-fill ph-sparkle text-lg"></i> AI Summary
                  </button>
                </div>
                
                <div id="ai-review-summary-container" class="hidden mb-6"></div>
                
                <div class="bg-slate-50 dark:bg-slate-900/50 rounded-[2rem] p-6 mb-8 border border-slate-100 dark:border-slate-800">
                  <h4 class="font-bold text-lg mb-3 text-slate-900 dark:text-white">Leave a Review</h4>
                  <div class="flex items-center gap-2 mb-4" id="review-stars-input">
                     ${[1,2,3,4,5].map(i => `<i id="star-${i}" data-click="setReviewRating" data-arg="${i}" class="${i <= currentReviewRating ? 'ph-fill text-yellow-400' : 'ph text-slate-300 dark:text-slate-600'} ph-star text-3xl cursor-pointer transition-transform hover:scale-110"></i>`).join('')}
                  </div>
                  <form data-submit="submitReview" data-arg="${app.id}">
                    <textarea id="review-text-input" required maxlength="2000" rows="3" class="w-full border-2 rounded-2xl px-5 py-4 mb-4 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-medium bg-white border-slate-200 text-slate-900 placeholder-slate-400 dark:bg-slate-950 dark:border-slate-800 dark:text-white" placeholder="What do you think of this app?"></textarea>
                    <button type="submit" id="submit-review-btn" class="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-xl font-bold transition-all shadow-md">Post Review</button>
                  </form>
                </div>

                <div class="space-y-4">
                  ${(() => {
                    const appRevs = appReviews.filter(r => r.targetAppId === targetAppId);
                    if (appRevs.length === 0) return `<div class="text-slate-500 font-medium italic">No reviews yet. Be the first!</div>`;
                    return appRevs.map(r => {
                      const canDelete = isAuthorizedAdmin || (currentUser && currentUser.uid === r.uid);
                      const isDeveloper = r.uid === app.authorId; // Check if the reviewer is the app creator
                      return `
                      <div class="p-6 rounded-[2rem] border ${isDeveloper ? 'border-indigo-200 dark:border-indigo-800/50 bg-indigo-50/30 dark:bg-indigo-900/10' : 'border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-900'} shadow-sm">
                        <div class="flex items-center justify-between mb-3">
                          <div class="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <div class="w-8 h-8 rounded-full ${isDeveloper ? 'bg-indigo-500 text-white' : 'bg-indigo-100 dark:bg-indigo-900/50 text-indigo-500'} flex items-center justify-center text-xs">
                              <i class="${isDeveloper ? 'ph-fill ph-code' : 'ph-fill ph-user'}"></i>
                            </div>
                            ${sanitizeHTML(r.author)}
                            ${isDeveloper ? '<span class="bg-indigo-100 text-indigo-600 dark:bg-indigo-900/50 dark:text-indigo-400 text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ml-1">Developer</span>' : ''}
                          </div>
                          <div class="flex items-center gap-3">
                            <div class="flex flex-col items-end gap-1"><div class="text-xs font-bold text-slate-400 uppercase tracking-widest">${new Date(r.timestamp).toLocaleDateString()}</div>${r.syncState === 'pending' ? '<span class="text-[9px] font-black uppercase tracking-wider text-amber-500">Saved on device · syncing</span>' : ''}</div>
                            ${canDelete ? `<button data-click="deleteReview" data-arg="${r.id}" class="text-slate-300 hover:text-red-500 dark:text-slate-600 dark:hover:text-red-400 transition-colors p-1" title="Delete Review"><i class="ph-bold ph-trash text-lg"></i></button>` : ''}
                          </div>
                        </div>
                        <div class="flex items-center gap-1 mb-2">
                          ${[1,2,3,4,5].map(i => `<i class="${i <= r.rating ? 'ph-fill text-yellow-400' : 'ph text-slate-300 dark:text-slate-700'} ph-star text-lg"></i>`).join('')}
                        </div>
                        <p class="text-slate-600 dark:text-slate-300 font-medium leading-relaxed">${sanitizeHTML(r.text)}</p>
                      </div>
                      `;
                    }).join('');
                  })()}
                </div>
              </div>

              <div class="p-6 rounded-[2rem] border flex gap-5 items-start max-w-3xl bg-indigo-50/50 border-indigo-100 dark:bg-indigo-950/30 dark:border-indigo-900/50">
                <div class="p-3 rounded-2xl shadow-sm text-indigo-500 flex-shrink-0 bg-white dark:bg-slate-900">
                  <i class="ph ${payloadInfo.icon} text-3xl"></i>
                </div>
                <div>
                  <h4 class="font-bold text-lg mb-1 text-slate-900 dark:text-white">${payloadInfo.title}</h4>
                  <p class="font-medium text-slate-600 dark:text-slate-400">${payloadInfo.desc}</p>
                  ${offlineReadinessHtml}
                </div>
              </div>

              ${relatedApps.length > 0 ? `
              <hr class="my-10 border-slate-100 dark:border-slate-800" />
              <div class="mt-10">
                <h3 class="text-2xl font-black mb-6 tracking-tight text-slate-900 dark:text-white flex items-center gap-3">
                  <i class="ph-fill ph-squares-four text-indigo-500 text-3xl"></i>
                  You Might Also Like
                </h3>
                <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-8 gap-6 sm:gap-8">
                  ${generateGridHtml(relatedApps)}
                </div>
              </div>
              ` : ''}

            </div>
          </div>
        </div>
      `;
      views.details.innerHTML = detailsHtml;

      // Trigger the true AI overview generation if it hasn't been cached yet
      if (!app.trueAiOverview) {
          const overviewMessages = [
              { role: "system", content: "You are an app reviewer for NexusStore. Write exactly ONE short paragraph summarizing this app based on its description. You MUST limit your response to a maximum of 2 sentences. Do not use line breaks, bullet points, or multiple paragraphs." },
              { role: "user", content: `App Name: ${app.title}\nCategory: ${app.category}\nDeveloper: ${app.developer}\nDescription: ${app.description}` }
          ];
          window.aiWorker.postMessage({ action: 'overview', id: app.id, messages: overviewMessages });
          
          // Failsafe for Overview
          if (window.aiFailSafeTimer) clearTimeout(window.aiFailSafeTimer);
          window.aiFailSafeTimer = setTimeout(() => {
              const el = document.getElementById(`overview-text-${app.id}`);
              if (el && el.innerHTML.includes('dot-flashing')) {
                  el.innerHTML = '<span class="text-red-500 font-bold">⚠️ AI Overview failed to connect to cloud.</span>';
              }
          }, 45000); // FIX: Increased timeout from 15s to 45s for free APIs
      }
    }

    window.toggleFavorite = async (targetAppId) => {
      if (!currentUser) {
        showModal('Not Logged In', 'You must create an account or sign in to save favorite apps.');
        return;
      }
      const favRef = doc(db, 'artifacts', appId, 'users', currentUser.uid, 'favorites', targetAppId);
      try {
        if (myFavorites.has(targetAppId)) {
          await deleteDoc(favRef);
          showToast('Removed from Favorites', 'App removed from your personal wishlist.', 'ph-heart-break', 'slate');
        } else {
          await setDoc(favRef, { timestamp: Date.now() });
          showToast('Added to Favorites', 'App saved to your personal wishlist.', 'ph-heart', 'pink');
        }
      } catch (err) {
        console.error("Error toggling favorite:", err);
      }
    };
