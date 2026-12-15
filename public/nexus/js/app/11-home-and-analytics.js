'use strict';
    // Helper for App Stats
    const getAppStats = (app) => {
      const reviews = appReviews.filter(r => r.targetAppId === app.id);
      if (reviews.length === 0) return { rating: app.rating || '0.0', count: app.reviews || '0' };
      const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
      return { rating: (sum / reviews.length).toFixed(1), count: reviews.length.toString() };
    };

    window.updateAnalyticsChart = (timeframe = '7d') => {
        const devAppNames = window.currentProfileAppNames || [];
        const chartEl = document.getElementById('analytics-chart');
        const labelsEl = document.getElementById('analytics-chart-labels');
        if (!chartEl || !labelsEl) return;

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
        const oneDay = 24 * 60 * 60 * 1000;

        let numBuckets = 7;
        if (timeframe === '30d') {
            numBuckets = 30;
        } else if (timeframe === '1y') {
            numBuckets = 12;
        }

        const buckets = new Array(numBuckets).fill(0);
        let hasRealData = false;

        activityLogs.forEach(log => {
            // Count both free Installs and paid Purchases on the chart
            if ((log.action === 'INSTALL' || log.action === 'PURCHASE') && devAppNames.includes(log.targetName)) {
                hasRealData = true;
                const logDate = new Date(log.timestamp);
                
                if (timeframe === '7d' || timeframe === '30d') {
                    const startOfLogDate = new Date(logDate.getFullYear(), logDate.getMonth(), logDate.getDate()).getTime();
                    const diffDays = Math.round((startOfToday - startOfLogDate) / oneDay);
                    if (diffDays >= 0 && diffDays < numBuckets) {
                        buckets[numBuckets - 1 - diffDays]++;
                    }
                } else if (timeframe === '1y') {
                    const monthDiff = (now.getFullYear() - logDate.getFullYear()) * 12 + (now.getMonth() - logDate.getMonth());
                    if (monthDiff >= 0 && monthDiff < 12) {
                        buckets[11 - monthDiff]++;
                    }
                }
            }
        });

        // Simulate realistic data if there are no logs (e.g., for default apps or fresh accounts)
        if (!hasRealData) {
            let baseDownloads = 0;
            devAppNames.forEach(name => {
               const app = window.apps.find(a => a.title === name);
               if (app && app.downloads) baseDownloads += (typeof app.downloads === 'number' ? app.downloads : parseInt(app.downloads.toString().replace(/,/g, '')) || 0);
            });
            if (baseDownloads === 0) baseDownloads = Math.floor(Math.random() * 500) + 50;
            
            let dailyBaseline = Math.max(2, Math.floor(baseDownloads / (timeframe === '1y' ? 12 : 30)));
            let currentTrend = dailyBaseline;
            
            for (let i = 0; i < numBuckets; i++) {
                currentTrend += (Math.random() - 0.4) * dailyBaseline * 0.6; // random walk
                if (currentTrend < 1) currentTrend = 1;
                buckets[i] = Math.round(currentTrend);
            }
        }

        const maxInstalls = Math.max(...buckets, 1); // prevent division by zero

        let points = [];
        let pointsHTML = '';
        let labelsHTML = '';
        const daysShort = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        
        for (let i = 0; i < numBuckets; i++) {
            const count = buckets[i];
            
            // Calculate absolute X in responsive SVG coordinate system (0 to 1000)
            const x = numBuckets > 1 ? 50 + (i / (numBuckets - 1)) * 900 : 500;
            
            // Calculate Y with boundaries
            const y = 170 - (count / maxInstalls) * 140;
            
            points.push({ x, y, count });

            // Percentage values for pixel-perfect relative absolute overlays
            const leftPct = numBuckets > 1 ? 5 + (i / (numBuckets - 1)) * 90 : 50;
            const topPct = (y / 200) * 100;

            // Render interactive HTML glowing hover dots with custom tooltips
            pointsHTML += `
                <div class="absolute group cursor-crosshair z-10 transition-all duration-300" style="left: calc(${leftPct}% - 6px); top: calc(${topPct}% - 6px); width: 12px; height: 12px;">
                    <div class="w-3 h-3 rounded-full bg-white border-2 border-indigo-500 shadow-[0_0_8px_rgba(99,102,241,1)] group-hover:scale-125 group-hover:bg-indigo-400 dark:group-hover:bg-indigo-300 transition-all duration-150"></div>
                    <div class="absolute -top-12 left-1/2 -translate-x-1/2 bg-slate-950/95 text-white text-[10px] sm:text-xs font-black px-3 py-1.5 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity duration-150 whitespace-nowrap pointer-events-none z-30 shadow-2xl border border-indigo-500/30">
                        ${count} Installs
                    </div>
                </div>
            `;
            
            let labelText = '';
            const isLast = i === numBuckets - 1;
            if (timeframe === '7d') {
                const daysAgo = 6 - i;
                const dayIndex = (now.getDay() - daysAgo + 7) % 7;
                labelText = isLast ? 'Today' : daysShort[dayIndex];
            } else if (timeframe === '30d') {
                const daysAgo = 29 - i;
                if (daysAgo === 0) labelText = 'Today';
                else if (daysAgo === 14) labelText = '15d ago';
                else if (daysAgo === 29) labelText = '30d ago';
            } else if (timeframe === '1y') {
                const monthsAgo = 11 - i;
                const monthIndex = (now.getMonth() - monthsAgo + 12) % 12;
                labelText = isLast ? 'This Mo' : monthsShort[monthIndex];
            }

            if (timeframe === '30d') {
                if (labelText) {
                   labelsHTML += `<div class="absolute text-center ${isLast ? 'text-indigo-600 dark:text-indigo-400 font-black' : ''}" style="left: ${leftPct}%; transform: translateX(-50%);">${labelText}</div>`;
                }
            } else {
                labelsHTML += `<div class="flex-1 text-center truncate px-0.5 text-[10px] sm:text-xs ${isLast ? 'text-indigo-600 dark:text-indigo-400 font-black' : ''}">${labelText}</div>`;
            }
        }

        // Generate smooth curve line paths using cubic bezier control points
        const getControlPoint = (current, previous, next, isEnd) => {
            const p = previous || current;
            const n = next || current;
            const smoothing = 0.15;
            const lengthX = n.x - p.x;
            const lengthY = n.y - p.y;
            const length = Math.sqrt(Math.pow(lengthX, 2) + Math.pow(lengthY, 2)) * smoothing;
            const angle = Math.atan2(lengthY, lengthX) + (isEnd ? Math.PI : 0);
            return {
                x: current.x + Math.cos(angle) * length,
                y: current.y + Math.sin(angle) * length
            };
        };

        let linePathD = '';
        let areaPathD = '';
        if (points.length > 0) {
            linePathD = `M ${points[0].x} ${points[0].y}`;
            for (let i = 1; i < points.length; i++) {
                const cp1 = getControlPoint(points[i - 1], points[i - 2], points[i], false);
                const cp2 = getControlPoint(points[i], points[i - 1], points[i + 1], true);
                linePathD += ` C ${cp1.x} ${cp1.y}, ${cp2.x} ${cp2.y}, ${points[i].x} ${points[i].y}`;
            }
            areaPathD = `${linePathD} L ${points[points.length - 1].x} 195 L ${points[0].x} 195 Z`;
        }

        chartEl.className = "flex-1 relative h-48 mt-auto w-full";
        chartEl.innerHTML = `
            <svg viewBox="0 0 1000 200" class="w-full h-full overflow-visible" preserveAspectRatio="none">
                <defs>
                    <linearGradient id="chart-stroke-grad" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stop-color="#818cf8" />
                        <stop offset="50%" stop-color="#a855f7" />
                        <stop offset="100%" stop-color="#ec4899" />
                    </linearGradient>
                    <linearGradient id="chart-area-grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stop-color="#818cf8" stop-opacity="0.35" />
                        <stop offset="50%" stop-color="#a855f7" stop-opacity="0.15" />
                        <stop offset="100%" stop-color="#ec4899" stop-opacity="0.0" />
                    </linearGradient>
                </defs>
                <!-- Background Grid Lines -->
                <line x1="50" y1="50" x2="950" y2="50" stroke="#334155" stroke-dasharray="6" stroke-opacity="0.25" stroke-width="1.5" />
                <line x1="50" y1="110" x2="950" y2="110" stroke="#334155" stroke-dasharray="6" stroke-opacity="0.25" stroke-width="1.5" />
                <line x1="50" y1="170" x2="950" y2="170" stroke="#334155" stroke-dasharray="6" stroke-opacity="0.25" stroke-width="1.5" />
                
                <!-- Area Fill -->
                ${areaPathD ? `<path d="${areaPathD}" fill="url(#chart-area-grad)" class="transition-all duration-500" />` : ''}
                
                <!-- Main Trend Line -->
                ${linePathD ? `<path d="${linePathD}" fill="none" stroke="url(#chart-stroke-grad)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" class="transition-all duration-500 filter drop-shadow-[0_2px_8px_rgba(129,140,248,0.5)]" />` : ''}
            </svg>
            <!-- Overlay Interactive Dots -->
            ${pointsHTML}
        `;
        
        if (timeframe === '30d') {
            labelsEl.className = "relative h-4 mt-4 text-[10px] sm:text-xs font-bold text-slate-400";
        } else {
            labelsEl.className = "flex justify-between mt-4 text-[10px] sm:text-xs font-bold text-slate-400 relative";
        }
        labelsEl.innerHTML = labelsHTML;
    };

    // Helper to render grid items
    const generateGridHtml = (appList) => {
      const me = currentUser ? systemUsers.find(u => u.uid === currentUser.uid) : null;
      const midnightHour = isMidnightHour();
      return appList.map((app, i) => {
        const stats = getAppStats(app);
        const isVIP = me && me.isVIP;
        const isNexusPlus = me && me.isNexusPlus;
        
        let finalPrice = calculateAppPrice(app);
        if (midnightHour) finalPrice = Math.floor(finalPrice * 0.75);
        if (isVIP) finalPrice = Math.floor(finalPrice * 0.5);
        if (isNexusPlus) finalPrice = 0;
        
        return `
        <div data-click="navigate" data-arg="details" data-arg2="${app.id}" class="flex flex-col items-start group cursor-pointer animate-fade-in" style="animation-delay: ${Math.min(i * 30, 300)}ms; animation-fill-mode: both;">
          <div class="w-full aspect-square rounded-[2rem] overflow-hidden mb-4 shadow-[0_8px_20px_rgba(0,0,0,0.06)] group-hover:shadow-[0_15px_30px_rgba(99,102,241,0.2)] transition-all duration-300 group-hover:-translate-y-2 relative border bg-white border-slate-100 dark:bg-slate-800 dark:border-slate-700">
            ${app.isBroken ? '<div class="absolute top-3 left-3 bg-amber-500/90 backdrop-blur-md text-white p-2 rounded-full border border-white/10 z-30 shadow-lg" title="App Unavailable"><i class="ph-bold ph-warning text-sm"></i></div>' : ''}
            ${app.statusPageState && app.statusPageState !== 'operational' ? `<div class="absolute top-3 left-3 ${app.isBroken ? 'top-14' : ''} ${getAppStatusMeta(app).pill} backdrop-blur-md px-2.5 py-1.5 rounded-full z-30 text-[9px] uppercase tracking-wide font-black shadow-lg max-w-[80%] truncate" title="${sanitizeHTML(getAppStatusMeta(app).label)}">${sanitizeHTML(getAppStatusMeta(app).shortLabel)}</div>` : ''}
            ${app.visibility === 'private' ? '<div class="absolute top-3 right-3 bg-slate-900/80 backdrop-blur-md text-white p-2 rounded-full border border-white/10 z-30"><i class="ph-fill ph-lock-key text-sm"></i></div>' : ''}
            ${app.price > 0 ? (isNexusPlus ? `<div class="absolute bottom-3 right-3 bg-purple-600/90 backdrop-blur-md text-white px-3 py-1 rounded-full border border-purple-400/50 z-30 font-black text-xs shadow-[0_0_10px_rgba(168,85,247,0.8)] flex items-center gap-1" title="Free with Nexus+"><i class="ph-fill ph-sparkle"></i> Free</div>` : (isVIP ? `<div class="absolute bottom-3 right-3 bg-purple-500/90 backdrop-blur-md text-white px-3 py-1 rounded-full border border-purple-300/50 z-30 font-black text-xs shadow-lg flex items-center gap-1" title="VIP Discount"><i class="ph-fill ph-star"></i><i class="ph-fill ph-coin"></i> ${finalPrice}</div>` : (midnightHour ? `<div class="absolute bottom-3 right-3 bg-indigo-500/90 backdrop-blur-md text-white px-3 py-1 rounded-full border border-indigo-400/50 z-30 font-black text-xs shadow-lg shadow-indigo-500/30 flex items-center gap-1" title="Midnight Hour 25% Off!"><i class="ph-fill ph-moon-stars"></i><i class="ph-fill ph-coin"></i> ${finalPrice}</div>` : `<div class="absolute bottom-3 right-3 bg-yellow-400/90 backdrop-blur-md text-slate-900 px-3 py-1 rounded-full border border-yellow-300/50 z-30 font-black text-xs shadow-lg flex items-center gap-1" title="${app.dynamicPricing ? 'AI Managed Price' : 'Standard Price'}">${app.dynamicPricing ? '<i class="ph-fill ph-sparkle text-indigo-600"></i>' : ''}<i class="ph-fill ph-coin"></i> ${finalPrice}</div>`))) : ''}
            ${app.icon ? 
              `<img loading="lazy" decoding="async" src="${app.icon}" class="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110" />`
              :
              `<div class="w-full h-full flex items-center justify-center ${app.bgClass || 'bg-slate-600'} text-white transition-transform duration-500 group-hover:scale-110">
                <i class="${app.iconClass || 'ph-app-window'} text-[4rem]"></i>
               </div>`
            }
            <div class="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-300"></div>
          </div>
          <h3 class="font-bold text-lg line-clamp-1 w-full flex items-center gap-1 group-hover:text-indigo-500 transition-colors text-slate-900 dark:text-white">
            ${sanitizeHTML(app.title)}
            ${app.isVerified ? '<i class="ph-fill ph-shield-check text-emerald-500 flex-shrink-0 text-base" title="Verified Safe"></i>' : ''}
          </h3>
          <p data-click="navigate" data-stop="true" data-arg="profile" data-arg2="${app.authorId || sanitizeHTML(app.developer)}" class="text-sm font-medium text-slate-500 hover:text-indigo-500 line-clamp-1 w-full mb-1 transition-colors">${sanitizeHTML(app.developer)}</p>
          <div class="flex items-center gap-1 text-sm font-bold text-slate-500 dark:text-slate-300">
            <span>${stats.rating}</span>
            <i class="ph-fill ph-star text-yellow-400"></i>
          </div>
        </div>
      `}).join('');
    };

    function renderComingSoonShowcase() {
      const section = document.getElementById('home-coming-soon-section');
      const container = document.getElementById('home-coming-soon-container');
      if (!section || !container) return;
      const items = (window.apps || []).filter(app => app && app.releaseStatus === 'comingSoon' && app.visibility !== 'private' && app.releaseTrack !== 'beta')
        .filter(app => !searchQuery || `${app.title || ''} ${app.developer || ''} ${app.category || ''}`.toLowerCase().includes(searchQuery.toLowerCase()))
        .sort((a,b) => (a.releaseDate ? new Date(a.releaseDate).getTime() : Infinity) - (b.releaseDate ? new Date(b.releaseDate).getTime() : Infinity))
        .slice(0, 6);
      if (!items.length) { section.classList.add('hidden'); container.innerHTML = ''; return; }
      section.classList.remove('hidden');
      container.innerHTML = items.map(app => {
        const dateLabel = app.releaseDate ? new Date(`${app.releaseDate}T12:00:00`).toLocaleDateString(undefined, { month:'short', day:'numeric', year:'numeric' }) : 'Release date not announced';
        const icon = app.icon ? `<img loading="lazy" decoding="async" src="${app.icon}" alt="" class="w-14 h-14 rounded-2xl object-cover border border-white/10">` : `<div class="w-14 h-14 rounded-2xl flex items-center justify-center ${app.bgClass || 'bg-indigo-600'}"><i class="${app.iconClass || 'ph-app-window'} text-2xl text-white"></i></div>`;
        return `<article class="glass-card rounded-2xl border border-cyber-border p-4 flex gap-3 items-start min-w-0">
          ${icon}<div class="min-w-0 flex-1"><div class="text-[10px] uppercase tracking-widest font-extrabold text-theme-accent mb-1">Coming Soon</div>
          <h3 class="font-black truncate">${sanitizeHTML(app.title)}</h3><p class="text-xs text-slate-400 truncate">${sanitizeHTML(app.developer)} · ${sanitizeHTML(app.category || 'App')}</p>
          <p class="text-xs text-slate-300 mt-2 line-clamp-2">${sanitizeHTML(app.description || 'An upcoming release from this developer.')}</p>
          <div class="flex items-center justify-between gap-2 mt-3"><span class="text-[10px] text-slate-500">${sanitizeHTML(dateLabel)}</span>
          <button data-click="notifyComingSoon" data-arg="${sanitizeHTML(app.id)}" class="shrink-0 rounded-full bg-theme-accent text-black px-3 py-1.5 text-[11px] font-black hover:brightness-110">Notify me</button></div>
          <button data-click="navigate" data-arg="details" data-arg2="${sanitizeHTML(app.id)}" class="mt-2 text-xs font-bold text-theme-accent hover:underline">View preview</button></div></article>`;
      }).join('');
    }

    function renderHome() {
      // Re-check cached listings when the Home view opens. This is TTL-gated, not polling.
      if (db && currentUser && navigator.onLine) void nexusRefreshPublicCatalogue(false);
      nexusUpdateOfflineBanner();
      void window.refreshNexusGameJamBanner?.();
      const me = currentUser ? systemUsers.find(u => u.uid === currentUser.uid) : null;
      const purchasedApps = me?.purchasedApps || [];

      const filtered = window.apps.filter(app => {
        if (nexusAiPriceFilter === 'free' && Number(app.price || 0) > 0) return false;
        if (nexusAiPriceFilter === 'paid' && Number(app.price || 0) <= 0) return false;
        // Coming-soon releases appear only in their dedicated showcase, not among currently playable apps.
        if (app.releaseStatus === 'comingSoon') return false;
        // FIX: Prevent private (locked) apps from appearing in the general storefront tabs
        if (app.visibility === 'private' && selectedCategory !== 'Library') {
            return false;
        }
        
        const titleMatch = (app.title || '').toLowerCase().includes(searchQuery.toLowerCase());
        const devMatch = (app.developer || '').toLowerCase().includes(searchQuery.toLowerCase());
        const catMatch = (app.category || '').toLowerCase().includes(searchQuery.toLowerCase());
        
        const searchMatches = titleMatch || devMatch || catMatch;
        
        let categoryMatches = false;
        if (selectedCategory === 'All') categoryMatches = true;
        else if (selectedCategory === 'Library') {
            categoryMatches = installedApps.has(app.id) || purchasedApps.includes(app.id) || (currentUser && app.authorId === currentUser.uid);
        } else {
            categoryMatches = app.category === selectedCategory;
        }
        
        return searchMatches && categoryMatches;
      });

      filtered.sort((a, b) => {
          if (selectedSort === 'newest') {
              return (b.createdAt || 0) - (a.createdAt || 0);
          } else if (selectedSort === 'top_rated') {
              const statsA = getAppStats(a);
              const statsB = getAppStats(b);
              return parseFloat(statsB.rating) - parseFloat(statsA.rating);
          } else if (selectedSort === 'price_low') {
              return (a.price || 0) - (b.price || 0);
          }
          // Default: trending
          const popA = (a.downloads || 0) + (a.revenue || 0);
          const popB = (b.downloads || 0) + (b.revenue || 0);
          if (popA !== popB) return popB - popA;
          return 0; 
      });

      const emptyState = document.getElementById('home-empty');
      const gridSection = document.getElementById('home-grid-section');
      const sponsoredSidebar = document.getElementById('home-sponsored-sidebar');
      const picksSection = document.getElementById('home-picks');
      
      renderCategories();
      renderComingSoonShowcase();

      if (filtered.length === 0) {
        emptyState.classList.remove('hidden');
        emptyState.classList.add('flex');
        gridSection.classList.add('hidden');
        if (sponsoredSidebar) sponsoredSidebar.classList.add('hidden');
        if (picksSection) picksSection.classList.add('hidden');
        return;
      }

      emptyState.classList.add('hidden');
      emptyState.classList.remove('flex');
      gridSection.classList.remove('hidden');

      if (window.adRotationInterval) clearInterval(window.adRotationInterval);

      if (!searchQuery && promotedAds.length > 0 && sponsoredSidebar) {
          sponsoredSidebar.classList.remove('hidden');
          
          sponsoredSidebar.innerHTML = `
            <div class="flex items-center gap-3 mb-6">
              <i class="ph-fill ph-megaphone text-yellow-500 text-2xl font-bold"></i>
              <h2 class="text-2xl font-black tracking-tight text-slate-900 dark:text-white">Sponsored</h2>
            </div>
            <div id="sponsored-container" class="flex flex-col gap-6 h-[calc(100%-3rem)]"></div>
          `;
          
          if (promotedAds.length > 0) {
              const renderAd = (index) => {
                  const ad = promotedAds[index];
                  if (!ad) return;
                  const targetApp = window.apps.find(a => a.id === ad.appId);
                  if (!targetApp) return;
                  
                  const adContainer = document.getElementById('sponsored-container');
                  if(!adContainer) return;
                  
                  adContainer.innerHTML = `
                  <div data-click="navigate" data-arg="details" data-arg2="${targetApp.id}" class="group relative overflow-hidden rounded-[2rem] cursor-pointer isolate flex flex-col justify-end min-h-[300px] p-6 sm:p-8 shadow-[0_10px_40px_rgba(0,0,0,0.05)] transition-all duration-300 animate-fade-in hover:-translate-y-1 hover:shadow-xl bg-black border border-yellow-200 dark:border-yellow-900/30 h-full w-full">
                    ${ad.imageUrl ? `<img src="${ad.imageUrl}" class="absolute inset-0 w-full h-full object-cover opacity-60 group-hover:opacity-80 transition-transform group-hover:scale-105 duration-700 z-0" onerror="this.style.display='none'" />` : `<div class="absolute inset-0 bg-indigo-900 z-0"></div>`}
                    <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/70 to-slate-900/10 z-10 pointer-events-none"></div>
                    
                    <div class="absolute top-5 right-5 bg-yellow-500 text-black text-[10px] font-black px-3 py-1.5 rounded-full uppercase tracking-widest z-30 shadow-md">Ad</div>
                    
                    <div class="relative z-20 flex flex-col mt-auto w-full">
                        <div class="flex items-center gap-3 mb-3">
                            ${targetApp.icon ? `<img src="${targetApp.icon}" class="w-12 h-12 rounded-[0.8rem] object-cover shadow-lg border border-white/10 flex-shrink-0">` : `<div class="w-12 h-12 rounded-[0.8rem] bg-slate-800 flex items-center justify-center border border-white/10 flex-shrink-0"><i class="${targetApp.iconClass || 'ph-app-window'} text-slate-400 text-2xl"></i></div>`}
                            <div class="min-w-0 flex-1">
                                <h3 class="font-black text-white text-lg sm:text-xl line-clamp-1 group-hover:text-indigo-400 transition-colors drop-shadow-md">${sanitizeHTML(targetApp.title)}</h3>
                                <p class="text-xs font-bold text-slate-300 truncate drop-shadow-sm">By ${sanitizeHTML(targetApp.developer)}</p>
                            </div>
                        </div>
                        <p class="text-slate-200 text-sm font-medium line-clamp-2 mb-5 drop-shadow-md">${sanitizeHTML(ad.text)}</p>
                        <button class="w-full bg-yellow-500 hover:bg-yellow-400 text-black py-3 rounded-xl font-black transition-all shadow-lg text-sm group-hover:shadow-yellow-500/20">
                            Check it out
                        </button>
                    </div>
                  </div>
                  `;
              };

              // Render first ad
              window.currentAdIndex = window.currentAdIndex ?? 0;
              if (window.currentAdIndex >= promotedAds.length) window.currentAdIndex = 0;
              renderAd(window.currentAdIndex);

              // Setup rotation every 10 seconds
              if (promotedAds.length > 1) {
                  window.adRotationInterval = setInterval(() => {
                      window.currentAdIndex = (window.currentAdIndex + 1) % promotedAds.length;
                      renderAd(window.currentAdIndex);
                  }, 10000);
              }
          }
      } else if (sponsoredSidebar) {
          sponsoredSidebar.classList.add('hidden');
      }

      let todaysPicks = [];
      if (filtered.length > 0) {
          // Create a deterministic index based on the current date so it changes exactly at midnight!
          const today = new Date();
          const daySeed = today.getFullYear() * 10000 + today.getMonth() * 100 + today.getDate();
          const pickIndex = daySeed % filtered.length;
          todaysPicks = [filtered[pickIndex]];
      }

      if (!searchQuery && todaysPicks.length > 0 && picksSection) {
        picksSection.classList.remove('hidden');
        const picksHtml = todaysPicks.map((app, idx) => `
          <div data-click="navigate" data-arg="details" data-arg2="${app.id}" class="group relative overflow-hidden rounded-[2rem] cursor-pointer isolate flex flex-col justify-center min-h-[300px] shadow-lg transition-all duration-300 hover:-translate-y-1 bg-black border border-slate-800 h-full">
            ${app.visibility === 'private' ? '<div class="absolute top-5 right-5 bg-slate-900/80 backdrop-blur-md text-white px-3 py-1.5 rounded-full border border-white/10 z-30 text-xs font-bold flex items-center gap-1.5"><i class="ph-fill ph-lock-key"></i> Private</div>' : ''}
            
            ${app.banner ? `<img src="${app.banner}" class="absolute inset-0 w-full h-full object-cover opacity-50 group-hover:opacity-70 transition-transform group-hover:scale-105 duration-700 z-0" onerror="this.style.display='none'" />` : (app.icon ? `<img loading="lazy" decoding="async" src="${app.icon}" class="absolute inset-0 w-full h-full object-cover opacity-40 blur-2xl scale-125 group-hover:opacity-50 transition-opacity duration-700 z-0" onerror="this.style.display='none'" />` : '')}
            
            <div class="absolute inset-0 ${app.bgClass || 'bg-indigo-600'} mix-blend-overlay opacity-40 z-10 group-hover:opacity-60 transition-opacity duration-700 pointer-events-none"></div>
            <div class="absolute -right-20 -top-20 w-64 h-64 bg-white/5 blur-3xl rounded-full pointer-events-none group-hover:bg-white/10 transition-colors duration-700 z-10"></div>
            <div class="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/80 to-slate-900/20 z-10 pointer-events-none"></div>
            
            <div class="relative z-20 p-8 sm:p-10 w-full flex flex-col justify-center h-full">
              <div class="inline-flex items-center gap-1.5 bg-white/20 backdrop-blur-md text-white text-[10px] font-bold px-3 py-1.5 rounded-full uppercase tracking-widest border border-white/10 w-fit mb-6 shadow-sm">
                <i class="ph-fill ph-star text-yellow-400"></i> App of the Day
              </div>
              
              <div class="flex items-center gap-5 mb-5">
                ${app.icon ? 
                  `<img loading="lazy" decoding="async" src="${app.icon}" class="w-20 h-20 rounded-[1.2rem] shadow-xl border border-white/10 object-cover flex-shrink-0" />`
                  :
                  `<div class="w-20 h-20 rounded-[1.2rem] shadow-xl border border-white/10 flex items-center justify-center text-white ${app.bgClass || 'bg-slate-600'} flex-shrink-0">
                    <i class="${app.iconClass || 'ph-app-window'} text-4xl"></i>
                  </div>`
                }
                <div class="min-w-0">
                  <h3 class="text-3xl sm:text-5xl font-black text-white tracking-tight drop-shadow-lg truncate">${sanitizeHTML(app.title)}</h3>
                  <p class="text-indigo-200 font-medium text-lg sm:text-xl mt-1 truncate drop-shadow-md">${sanitizeHTML(app.category)}</p>
                </div>
              </div>
              <p class="text-slate-200 text-base sm:text-lg line-clamp-2 leading-relaxed max-w-3xl mb-8 drop-shadow-md">${sanitizeHTML(app.description)}</p>
              
              <div class="flex flex-col sm:flex-row sm:items-center gap-6 mt-2">
                <button class="bg-white/10 backdrop-blur-md hover:bg-white text-white hover:text-slate-900 border border-white/20 px-10 py-4 rounded-2xl font-black transition-all duration-300 w-full sm:w-fit text-lg shadow-xl">View Details</button>
                <p data-click="navigate" data-stop="true" data-arg="profile" data-arg2="${app.authorId || sanitizeHTML(app.developer)}" class="text-white/60 hover:text-white text-base font-bold transition-colors truncate relative z-30">By ${sanitizeHTML(app.developer)}</p>
              </div>
            </div>
          </div>
        `).join('');
        document.getElementById('picks-container').innerHTML = picksHtml;
      } else if (picksSection) {
        picksSection.classList.add('hidden');
      }

      // RECENT APPS LOGIC (Continue where you left off)
      const recentSection = document.getElementById('home-recent-section');
      if (recentSection) {
          let recentAppIds = [];
          if (currentUser) {
              recentAppIds = me?.recentApps || [];
          } else {
              recentAppIds = JSON.parse(localStorage.getItem('nexus_recent_apps') || '[]');
          }
          
          const recentAppsToRender = recentAppIds
              .map(id => window.apps.find(a => a.id === id))
              .filter(a => a && (a.visibility !== 'private' || (currentUser && a.authorId === currentUser.uid)))
              .slice(0, 6);
              
          if (recentAppsToRender.length > 0 && !searchQuery && selectedCategory === 'All') {
              recentSection.classList.remove('hidden');
              document.getElementById('recent-container').innerHTML = generateGridHtml(recentAppsToRender);
          } else {
              recentSection.classList.add('hidden');
          }
      }

      // SMART MATCH LOGIC
      if (currentUser && window.aiReady && !window.smartMatchRequested && !searchQuery && selectedCategory === 'All') {
          const historyApps = [...(me?.recentApps || []), ...(me?.purchasedApps || [])];
          if (historyApps.length > 0) {
              window.smartMatchRequested = true;
              // Extract titles of games they know for context
              const historyNames = [...new Set(historyApps.map(id => window.apps.find(a => a.id === id)?.title).filter(Boolean))].join(', ');
              window.aiWorker.postMessage({ action: 'smart_match', history: historyNames, id: 'smart-match' });
          }
      }

      const smartMatchSection = document.getElementById('home-smart-match-section');
      if (smartMatchSection) {
          if (window.smartMatchResults && window.smartMatchResults.length > 0 && !searchQuery && selectedCategory === 'All') {
              smartMatchSection.classList.remove('hidden');
              
              document.getElementById('smart-match-container').innerHTML = window.smartMatchResults.map(match => {
                  const app = window.apps.find(a => a.id === match.id);
                  if (!app) return '';
                  return `
                  <div data-click="navigate" data-arg="details" data-arg2="${app.id}" class="bg-gradient-to-br from-indigo-50 to-purple-50 dark:from-indigo-900/20 dark:to-purple-900/20 border border-indigo-100 dark:border-indigo-800/50 p-5 rounded-[2rem] flex flex-col gap-4 cursor-pointer hover:shadow-xl hover:-translate-y-1 transition-all duration-300 group shadow-sm">
                     <div class="flex items-center gap-4">
                         ${app.icon ? `<img loading="lazy" decoding="async" src="${app.icon}" class="w-16 h-16 rounded-[1.2rem] object-cover shadow-md border border-white/20 group-hover:scale-105 transition-transform duration-300" />` : `<div class="w-16 h-16 rounded-[1.2rem] ${app.bgClass || 'bg-slate-600'} text-white flex items-center justify-center text-3xl shadow-md border border-white/20 group-hover:scale-105 transition-transform duration-300"><i class="${app.iconClass || 'ph-app-window'}"></i></div>`}
                         <div class="min-w-0">
                             <h3 class="font-black text-lg text-slate-900 dark:text-white group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors truncate">${sanitizeHTML(app.title)}</h3>
                             <p class="text-sm font-bold text-slate-500 truncate">${sanitizeHTML(app.category)} • By ${sanitizeHTML(app.developer)}</p>
                         </div>
                     </div>
                     <p class="text-sm font-medium text-indigo-800 dark:text-indigo-200/90 leading-relaxed bg-white/50 dark:bg-slate-950/50 p-4 rounded-xl border border-white/40 dark:border-indigo-500/10 shadow-inner mt-auto"><i class="ph-fill ph-quotes text-indigo-300 dark:text-indigo-600 mr-1"></i>${sanitizeHTML(match.reason)}</p>
                  </div>
                  `;
              }).join('');
          } else {
              smartMatchSection.classList.add('hidden');
          }
      }

      if (window.isSemanticSearchActive) {
          document.getElementById('grid-title').innerHTML = `AI Search Results <i class="ph-fill ph-sparkle text-indigo-500 animate-pulse"></i>`;
      } else {
          document.getElementById('grid-title').innerHTML = searchQuery ? 'Search Results' : (isMidnightHour() ? 'Trending Now <span class="ml-3 inline-flex items-center gap-1.5 bg-indigo-500 text-white text-xs font-black px-3 py-1 rounded-full uppercase tracking-widest shadow-lg shadow-indigo-500/30 animate-pulse"><i class="ph-fill ph-moon-stars"></i> Midnight Hour: 25% Off!</span>' : 'Trending Now');
      }
      
      document.getElementById('grid-container').innerHTML = generateGridHtml(filtered);
    }

    function renderCategories() {
      const categories = ['All', 'Library', 'Games', 'Productivity', 'Social', 'AI Tool', 'Arcade', 'Utilities', 'Sim', 'Racing'];
      const container = document.getElementById('category-filters');
      if(!container) return;
      container.innerHTML = categories.map(cat => `
        <button data-click="setCategory" data-arg="${cat}" class="px-5 py-2.5 rounded-full font-bold text-sm whitespace-nowrap transition-all duration-300 shadow-sm ${selectedCategory === cat ? (cat === 'Library' ? 'bg-pink-500 text-white shadow-pink-500/30' : 'bg-indigo-600 text-white shadow-indigo-500/30') : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700'} ${cat === 'Library' ? 'flex items-center gap-1.5' : ''}">
          ${cat === 'Library' ? '<i class="ph-fill ph-books"></i>' : ''}${cat}
        </button>
      `).join('');
    }
