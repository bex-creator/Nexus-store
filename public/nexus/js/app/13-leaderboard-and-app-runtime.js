'use strict';
    let nexusLeaderboardCache = [];
    let nexusLeaderboardFetchedAt = 0;
    window.renderLeaderboard = async () => {
        const usersContainer = document.getElementById('leaderboard-users');
        const appsContainer = document.getElementById('leaderboard-apps');
        if (!usersContainer || !appsContainer) return;

        // Load only a small ranked slice when the leaderboard is opened; cache it for five minutes.
        if (db && navigator.onLine && Date.now() - nexusLeaderboardFetchedAt > 5 * 60 * 1000) {
          try {
            const topSnapshot = await getDocs(query(collection(db, 'artifacts', appId, 'public', 'data', 'users'), orderBy('balance', 'desc'), limit(40)));
            nexusLeaderboardCache = topSnapshot.docs.map(userDoc => ({ id: userDoc.id, uid: userDoc.id, ...userDoc.data() }))
              .filter(user => !user.isAnonymous && user.status === 'active');
            nexusLeaderboardFetchedAt = Date.now();
          } catch (error) { console.warn('Targeted leaderboard load failed:', error); }
        }
        const topUsers = [...(nexusLeaderboardCache.length ? nexusLeaderboardCache : systemUsers)]
            .filter(u => !u.isAnonymous && u.status === 'active')
            .sort((a, b) => (Number(b.balance) || 0) - (Number(a.balance) || 0))
            .slice(0, 10);

        usersContainer.innerHTML = topUsers.map((u, i) => {
            const isTop3 = i < 3;
            const rankColors = ['text-yellow-400', 'text-slate-300', 'text-amber-600'];
            const rankIcon = isTop3 ? `<i class="ph-fill ph-medal ${rankColors[i]} text-2xl drop-shadow-md"></i>` : `<span class="font-black text-slate-400 w-6 text-center">${i+1}</span>`;
            
            return `
            <div data-click="navigate" data-arg="profile" data-arg2="${sanitizeHTML(u.customDisplayName || u.displayName)}" class="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border border-slate-100 dark:border-slate-700/50 group">
               <div class="flex items-center gap-4">
                  ${rankIcon}
                  <div class="flex items-center gap-3">
                     <img src="${getAvatarUrl(u)}" class="w-10 h-10 rounded-full border border-slate-200 dark:border-slate-700 shadow-sm group-hover:scale-105 transition-transform bg-white dark:bg-slate-900 ${u.isNexusPlus ? 'ring-2 ring-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.8)] border-none' : ''}">
                     <div>
                        <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1 group-hover:text-indigo-500 transition-colors">
                           ${sanitizeHTML(u.customDisplayName || u.displayName)}
                           ${u.isNexusPlus ? '<i class="ph-fill ph-sparkle text-purple-500 text-xs" title="Nexus+"></i>' : (u.isVIP ? '<i class="ph-fill ph-star text-purple-500 text-xs" title="VIP"></i>' : '')}
                        </div>
                     </div>
                  </div>
               </div>
               <div class="font-black text-yellow-500 flex items-center gap-1">
                  ${u.balance || 0} <i class="ph-fill ph-coin"></i>
               </div>
            </div>`;
        }).join('');

        // Top Apps
        const topApps = [...window.apps]
            .filter(a => a.visibility !== 'private')
            .sort((a, b) => (b.revenue || 0) - (a.revenue || 0))
            .slice(0, 10);

        appsContainer.innerHTML = topApps.map((a, i) => {
            const isTop3 = i < 3;
            const rankColors = ['text-yellow-400', 'text-slate-300', 'text-amber-600'];
            const rankIcon = isTop3 ? `<i class="ph-fill ph-medal ${rankColors[i]} text-2xl drop-shadow-md"></i>` : `<span class="font-black text-slate-400 w-6 text-center">${i+1}</span>`;
            
            return `
            <div data-click="navigate" data-arg="details" data-arg2="${a.id}" class="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer border border-slate-100 dark:border-slate-700/50 group">
               <div class="flex items-center gap-4 min-w-0">
                  ${rankIcon}
                  <div class="flex items-center gap-3 min-w-0">
                     ${a.icon ? `<img src="${a.icon}" class="w-10 h-10 rounded-xl object-cover shadow-sm group-hover:scale-105 transition-transform flex-shrink-0">` : `<div class="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-500 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform flex-shrink-0"><i class="${a.iconClass || 'ph-app-window'} text-xl"></i></div>`}
                     <div class="min-w-0">
                        <div class="font-bold text-slate-900 dark:text-white line-clamp-1 group-hover:text-indigo-500 transition-colors">${sanitizeHTML(a.title)}</div>
                        <div class="text-xs font-medium text-slate-500 truncate">By ${sanitizeHTML(a.developer)}</div>
                     </div>
                  </div>
               </div>
               <div class="font-black text-emerald-500 flex flex-col items-end flex-shrink-0">
                  <div class="flex items-center gap-1">${a.revenue || 0} <i class="ph-fill ph-coin"></i></div>
                  <div class="text-[10px] text-slate-400 uppercase tracking-widest">${a.downloads || 0} Installs</div>
               </div>
            </div>`;
        }).join('');
    };

    window.shareApp = (appTitle) => {
      const textToCopy = `Check out ${appTitle} on NexusStore!`;
      
      const textArea = document.createElement("textarea");
      textArea.value = textToCopy;
      textArea.style.top = "0";
      textArea.style.left = "0";
      textArea.style.position = "fixed";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();

      try {
        const successful = document.execCommand('copy');
        if (successful) {
          showToast('Link Copied!', 'Promotional message copied to your clipboard.', 'ph-share-network', 'indigo');
        } else {
          showModal('Error', 'Failed to copy text to clipboard.');
        }
      } catch (err) {
        showModal('Error', 'Clipboard copy is not supported by your browser in this environment.');
      }
      document.body.removeChild(textArea);
    };

    window.installApp = async (targetAppId) => {
      const app = window.apps.find(a => a.id === targetAppId);
      if (app && app.isBroken) {
         showModal('Install Disabled', 'This app has been flagged and cannot be installed.');
         return;
      }
      installedApps.add(targetAppId);
      localStorage.setItem('nexus_installed', JSON.stringify([...installedApps]));
      
      if (app) {
          try {
              const appRef = doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', app.id);
              await setDoc(appRef, { downloads: increment(1) }, { merge: true });
          } catch(e) { }
          logActivity('INSTALL', app.title, 'App installed to local browser session.');
      }
      
      renderDetails(targetAppId);
    };

    let currentLaunchUrl = null;
    let isCurrentLaunchBlob = false;
    let playTimer = null;
    let rewardInterval = null;

    window.awardPlaytimeCoins = async (amount) => {
        if (!currentUser) {
            showToast('Login Required', 'You must be signed in to earn playtime coins!', 'ph-warning-circle', 'red');
            return;
        }
        try {
            const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
            await updateDoc(userRef, { balance: increment(amount) });
            showToast('Playtime Reward!', `You earned ${amount} Nexus Coins for playing!`, 'ph-coin', 'yellow');
            logActivity('REWARD', 'Playtime', `Earned ${amount} coins for playing an app for 2 minutes.`);
        } catch (e) {
            console.error("Error awarding playtime coins:", e);
        }
    };

    window.startSpectatorChat = (roomId) => {
        const chatContainer = document.getElementById('spectator-chat-messages');
        chatContainer.innerHTML = '<div class="text-slate-500 italic text-xs text-center mb-auto mt-auto">Welcome to the spectator chat! Connecting...</div>';
        
        if (window.spectatorUnsub) window.spectatorUnsub();
        
        // Listen to live_chats collection for this specific app room
        window.spectatorUnsub = onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', `live_chats_${roomId}`)), (snapshot) => {
            const msgs = snapshot.docs.map(doc => doc.data()).sort((a,b) => a.timestamp - b.timestamp);
            document.getElementById('spectator-count').innerHTML = `<i class="ph-fill ph-users"></i> ${Math.max(1, Math.floor(Math.random() * 5) + msgs.length)}`; // Fun simulated metrics
            
            if (msgs.length === 0) {
                chatContainer.innerHTML = '<div class="text-slate-500 italic text-xs text-center mt-auto mb-2">No messages yet. Be the first to cheer!</div>';
                return;
            }
            
            chatContainer.innerHTML = msgs.map(m => `
                <div class="animate-fade-in flex flex-col items-start gap-0.5">
                   <span class="text-[10px] font-black uppercase text-indigo-400">${sanitizeHTML(m.author)}</span>
                   <span class="text-slate-200 bg-slate-800 px-3 py-1.5 rounded-lg rounded-tl-none">${sanitizeHTML(m.text)}</span>
                </div>
            `).join('');
            chatContainer.scrollTop = chatContainer.scrollHeight;
        });
    };

    window.runApp = (targetAppId, isSpectating = false) => {
      const app = window.apps.find(a => a.id === targetAppId);
      if (!app) return;
      // The quick localStorage snapshot contains listing metadata only. Load the full public
      // app record from IndexedDB before opening it so a fast first paint can't launch an empty build.
      if (app.__cachedMetadataOnly) {
        void nexusReadOfflineSnapshot('uploaded_apps').then(cached => {
          const fullApp = cached?.data?.find(item => item.id === targetAppId && item.code || item.id === targetAppId && item.appUrl);
          if (fullApp) {
            window.apps = window.apps.map(item => item.id === targetAppId ? { ...fullApp, __cachedMetadataOnly: false } : item);
            window.runApp(targetAppId, isSpectating);
          } else {
            showModal('App Not Cached Yet', 'This listing is available offline, but its full app build is not in local storage yet. Connect to the internet once and reopen the app.');
          }
        });
        return;
      }
      if (app.isBroken) {
          showModal('App Disabled', 'This app has been flagged by security systems or administrators and cannot be launched.');
          return;
      }
      
      const activeVersionObj = nexusGetActivePublicAppVersion(app, targetAppId);
      if (!['code', 'url'].includes(activeVersionObj.payloadType) || (activeVersionObj.payloadType === 'code' && !activeVersionObj.code) || (activeVersionObj.payloadType === 'url' && !activeVersionObj.appUrl)) {
        showModal('Web Build Unavailable', 'This release has no usable web build. Ask the developer to publish an HTML app or valid web URL.');
        return;
      }

      let launchUrl = '';
      if (activeVersionObj.payloadType === 'url' && activeVersionObj.appUrl) {
        launchUrl = activeVersionObj.appUrl.startsWith('http') ? activeVersionObj.appUrl : 'https://' + activeVersionObj.appUrl;
      } else if (activeVersionObj.payloadType === 'code' && activeVersionObj.code) {
        const blob = new Blob([activeVersionObj.code], { type: 'text/html' });
        launchUrl = URL.createObjectURL(blob);
        isCurrentLaunchBlob = true;
      }

      currentLaunchUrl = launchUrl;

      if (isSpectating) {
          if (playTimer) clearTimeout(playTimer);
          if (rewardInterval) clearInterval(rewardInterval);

          // Launch App directly into the Iframe Overlay for Spectator Mode
          const overlay = document.getElementById('app-viewer-overlay');
          const iframe = document.getElementById('app-viewer-iframe');
          const titleEl = document.getElementById('app-viewer-title');
          const iconEl = document.getElementById('app-viewer-icon');
          
          titleEl.textContent = app.title + ' (Spectator Mode)';
          if (app.icon) {
              iconEl.innerHTML = `<img src="${sanitizeHTML(app.icon)}" class="w-full h-full object-cover">`;
          } else {
              iconEl.innerHTML = `<i class="${sanitizeHTML(app.iconClass) || 'ph-app-window'} text-white"></i>`;
          }
          
          iframe.src = launchUrl;
          overlay.classList.remove('hidden');
          overlay.classList.add('flex');

          // SPECTATOR LOGIC
          const specSidebar = document.getElementById('spectator-sidebar');
          window.currentSpectatorRoom = app.id;
          specSidebar.classList.remove('hidden');
          specSidebar.classList.add('flex');
          startSpectatorChat(app.id);
      } else {
          // Standard Launch: Open in a New Tab
          window.open(launchUrl, '_blank', 'noopener,noreferrer');

          if (isCurrentLaunchBlob) {
              setTimeout(() => URL.revokeObjectURL(launchUrl), 15000);
          }

          // LIVE PRESENCE LOGIC & CONTINUE PLAYING TRACKER
          if (currentUser) {
             const me = systemUsers.find(u => u.uid === currentUser.uid);
             let recent = me?.recentApps || [];
             recent = [app.id, ...recent.filter(id => id !== app.id)].slice(0, 10);
             
             updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid), {
                 currentActivity: { appId: app.id, title: app.title, timestamp: Date.now() },
                 recentApps: recent
             });
             
             // Auto-clear presence after 15 minutes since we can't track when they close the new tab
             setTimeout(() => {
                 updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid), {
                     currentActivity: null
                 }).catch(e => {});
             }, 15 * 60 * 1000);
          } else {
             let recent = JSON.parse(localStorage.getItem('nexus_recent_apps') || '[]');
             recent = [app.id, ...recent.filter(id => id !== app.id)].slice(0, 10);
             localStorage.setItem('nexus_recent_apps', JSON.stringify(recent));
          }

          // Playtime Coins Tracker
          if (playTimer) clearTimeout(playTimer);
          showToast('App Launched', 'Keep playing! You will earn 500 coins in 2 minutes!', 'ph-rocket-launch', 'indigo');
          playTimer = setTimeout(() => {
              window.awardPlaytimeCoins(500);
              playTimer = null;
          }, 120000);
      }
    };

    window.closeAppViewer = () => {
      if (playTimer) {
        clearTimeout(playTimer);
        playTimer = null;
      }
      if (rewardInterval) {
        clearInterval(rewardInterval);
        rewardInterval = null;
      }

      const timerContainer = document.getElementById('reward-timer-container');
      if (timerContainer) {
          timerContainer.classList.add('hidden');
          timerContainer.classList.remove('flex');
      }

      const overlay = document.getElementById('app-viewer-overlay');
      const iframe = document.getElementById('app-viewer-iframe');
      
      overlay.classList.add('hidden');
      overlay.classList.remove('flex');
      iframe.removeAttribute('srcdoc');
      iframe.src = 'about:blank'; // Stop execution
      
      if (isCurrentLaunchBlob && currentLaunchUrl) {
        URL.revokeObjectURL(currentLaunchUrl);
      }
      currentLaunchUrl = null;
      isCurrentLaunchBlob = false;
      
      // Stop Spectator streams
      if (window.spectatorUnsub) {
          window.spectatorUnsub();
          window.spectatorUnsub = null;
      }
      window.currentSpectatorRoom = null;

      // Remove Live Presence
      if (currentUser) {
         updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid), {
             currentActivity: null
         });
      }
    };

    window.openViewerInNewTab = () => {
      if (currentLaunchUrl) {
        window.open(currentLaunchUrl, '_blank', 'noopener,noreferrer');
      }
    };

    window.downloadApp = (targetAppId) => {
      const app = window.apps.find(a => a.id === targetAppId);
      if (!app) return;
      if (app.isBroken) {
          showModal('Download Disabled', 'This app has been flagged for safety concerns and its source code cannot be downloaded.');
          return;
      }
      if (app.allowDownload === false) {
          showModal('Download Disabled', 'The developer has disabled source code downloads for this app.');
          return;
      }

      const activeVersionObj = nexusGetActivePublicAppVersion(app, targetAppId);
      if (!['code', 'url'].includes(activeVersionObj.payloadType)) {
        showModal('Web Build Unavailable', 'This release does not contain downloadable web source. Ask the developer to publish a code or URL version.');
        return;
      }

      logActivity('DOWNLOAD', app.title, `Downloaded v${activeVersionObj.version} source HTML.`);

      let fileContent = '';
      if (activeVersionObj.payloadType === 'url' && activeVersionObj.appUrl) {
        fileContent = ['<','!DOCTYPE html>','<','html>','<','head>','<','meta http-equiv="refresh" content="0; url=', activeVersionObj.appUrl, '">','<','/head>','<','body>Redirecting to ', activeVersionObj.appUrl, '...<','/body>','<','/html>'].join('');
      } else if (activeVersionObj.payloadType === 'code' && activeVersionObj.code) {
        fileContent = activeVersionObj.code;
      } else {
        return; 
      }

      const safeTitle = `${app.title.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_v${activeVersionObj.version.replace(/\./g, '_')}`;
      const filename = `${safeTitle}.html`;

      const blob = new Blob([fileContent], { type: 'text/' + 'html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };

    window.embedApp = (targetAppId) => {
        const app = window.apps.find(a => a.id === targetAppId);
        if (!app) return;

        const activeVersionObj = nexusGetActivePublicAppVersion(app, targetAppId);
        if (!['code', 'url'].includes(activeVersionObj.payloadType)) {
            showModal('Web Build Unavailable', 'Only web code and web URLs can be embedded.');
            return;
        }

        let iframeSrc = '';
        if (activeVersionObj.payloadType === 'url') {
            iframeSrc = activeVersionObj.appUrl;
        } else {
            // Encode the code to base64 so it can be safely embedded in an external iframe src without breaking HTML formatting
            try {
                const base64Code = btoa(unescape(encodeURIComponent(activeVersionObj.code || '')));
                iframeSrc = `data:text/html;base64,${base64Code}`;
            } catch (e) {
                showModal('Error', 'Failed to generate embed code for this app.');
                return;
            }
        }

        const embedHtml = `<div style="border: 2px solid #e2e8f0; border-radius: 16px; overflow: hidden; width: 100%; max-width: 800px; font-family: system-ui, sans-serif; box-shadow: 0 10px 25px rgba(0,0,0,0.1); margin: 20px auto;">
  <div style="background: #0f172a; padding: 12px 20px; display: flex; justify-content: space-between; align-items: center; color: white;">
    <div style="display: flex; align-items: center; gap: 8px;">
       <span style="font-weight: 900; font-size: 16px;">${sanitizeHTML(app.title)}</span>
       <span style="background: #4f46e5; color: white; font-size: 10px; padding: 2px 6px; border-radius: 4px; font-weight: bold; text-transform: uppercase;">Play Now</span>
    </div>
    <a href="https://nexus-store.com" target="_blank" style="color: #a5b4fc; text-decoration: none; font-size: 12px; font-weight: bold;">Powered by NexusStore</a>
  </div>
  <iframe src="${iframeSrc}" width="100%" height="600" style="border: none; display: block; background: #ffffff;" sandbox="allow-scripts allow-same-origin"></iframe>
</div>`;

        const modalId = `embed-modal-${Date.now()}`;
        const modalHtml = `
          <div id="${modalId}" class="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4">
            <div class="bg-white dark:bg-slate-900 rounded-[2rem] p-8 max-w-2xl w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-zoom-in">
              <div class="flex items-center justify-between mb-6">
                <h3 class="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-3"><i class="ph-fill ph-code text-indigo-500"></i> Embed App Widget</h3>
                <button data-click="closeModal" data-arg="${modalId}" class="p-2 text-slate-400 hover:text-slate-600 dark:hover:text-white bg-slate-100 dark:bg-slate-800 rounded-full transition-colors">
                  <i class="ph-bold ph-x text-xl"></i>
                </button>
              </div>
              <p class="text-slate-500 font-medium mb-6">Copy and paste this HTML snippet to embed <b>${sanitizeHTML(app.title)}</b> directly into your own website, blog, or portfolio!</p>
              
              <div class="relative mb-6">
                <textarea id="embed-code-textarea" readonly rows="6" class="w-full bg-slate-950 text-emerald-400 font-mono text-sm p-5 rounded-2xl outline-none resize-none custom-scrollbar shadow-inner border border-slate-800 focus:ring-2 focus:ring-indigo-500 transition-all">${sanitizeHTML(embedHtml)}</textarea>
                <button id="copy-embed-btn" class="absolute top-4 right-4 bg-indigo-500 hover:bg-indigo-400 text-white px-4 py-2 rounded-xl text-sm font-bold shadow-md transition-colors flex items-center gap-2">
                    <i class="ph-bold ph-copy"></i> Copy Code
                </button>
              </div>
              
              <div class="flex justify-end">
                  <button data-click="closeModal" data-arg="${modalId}" class="px-6 py-3 rounded-xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white transition-colors">Done</button>
              </div>
            </div>
          </div>
        `;
        document.body.insertAdjacentHTML('beforeend', modalHtml);

        document.getElementById('copy-embed-btn').addEventListener('click', () => {
            const ta = document.getElementById('embed-code-textarea');
            ta.select();
            document.execCommand('copy');
            window.showToast('Copied!', 'Embed code copied to clipboard.', 'ph-check-circle', 'indigo');
            
            const btn = document.getElementById('copy-embed-btn');
            btn.innerHTML = '<i class="ph-bold ph-check"></i> Copied!';
            btn.classList.replace('bg-indigo-500', 'bg-emerald-500');
            btn.classList.replace('hover:bg-indigo-400', 'hover:bg-emerald-400');
            
            setTimeout(() => {
                btn.innerHTML = '<i class="ph-bold ph-copy"></i> Copy Code';
                btn.classList.replace('bg-emerald-500', 'bg-indigo-500');
                btn.classList.replace('hover:bg-emerald-400', 'hover:bg-indigo-400');
            }, 2000);
        });
    };
