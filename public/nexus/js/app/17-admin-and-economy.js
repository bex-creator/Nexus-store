'use strict';
    window.switchAdminTab = (tabName) => {
      const tabs = ['apps', 'ads', 'users', 'logs', 'news', 'feedback', 'devs', 'coins', 'events'];
      tabs.forEach(t => {
        const btn = document.getElementById(`tab-btn-${t}`);
        const content = document.getElementById(`admin-tab-${t}`);
        
        if (t === tabName) {
          content.classList.remove('hidden');
          content.classList.add('block');
          btn.classList.add('text-indigo-600', 'border-indigo-600', 'dark:text-indigo-400', 'dark:border-indigo-400');
          btn.classList.remove('text-slate-500', 'border-transparent', 'dark:text-slate-400');
        } else {
          content.classList.add('hidden');
          content.classList.remove('block');
          btn.classList.remove('text-indigo-600', 'border-indigo-600', 'dark:text-indigo-400', 'dark:border-indigo-400');
          btn.classList.add('text-slate-500', 'border-transparent', 'dark:text-slate-400');
        }
      });
      
      if (tabName === 'apps') renderAdminApps();
      if (tabName === 'ads') window.renderAdminPromotedAds();
      if (tabName === 'users') renderAdminUsers();
      if (tabName === 'logs') { if (!adminLogFetchInitialized) window.nexusLoadAdminLogs(true); else renderAdminLogs(); }
      if (tabName === 'news') renderAdminNews();
      if (tabName === 'feedback') renderAdminFeedback();
      if (tabName === 'devs') renderAdminDevs();
      if (tabName === 'coins') renderAdminCoins();
      if (tabName === 'events') void window.renderAdminCreationEvents(true);
    }

    window.showCoinRequestModal = () => {
      if (!currentUser) {
          showModal('Not Logged In', 'You must be signed in to request coins.');
          return;
      }
      const modalId = `coin-request-modal`;
      if (document.getElementById(modalId)) return;
      
      const me = systemUsers.find(u => u.uid === currentUser.uid) || {};
      const isNexusPlus = me.isNexusPlus || false;
      const isVIP = me.isVIP || false;
      const baseDailyAmount = isNexusPlus ? 2500 : (isVIP ? 1000 : 500);
      const canClaim = !me.lastDailyClaim || (Date.now() - me.lastDailyClaim > 86400000);
      const timeRemaining = me.lastDailyClaim ? Math.ceil((86400000 - (Date.now() - me.lastDailyClaim)) / 3600000) : 0;
      
      let streak = me.loginStreak || 0;
      if (me.lastDailyClaim && (Date.now() - me.lastDailyClaim > 172800000)) streak = 0; // Lost streak
      const streakBonus = streak * 50;
      const totalAmount = baseDailyAmount + (canClaim ? streakBonus : 0);
      
      const nexusPlusHtml = !isNexusPlus ? `
        <div class="bg-gradient-to-br from-purple-600 to-pink-500 rounded-3xl p-6 sm:p-8 text-white relative overflow-hidden group mb-8 shadow-lg text-left border border-purple-400/30">
           <div class="absolute -right-4 -top-4 text-white/10 group-hover:scale-110 group-hover:rotate-12 transition-all duration-500"><i class="ph-fill ph-sparkle text-9xl"></i></div>
           <div class="relative z-10">
              <h4 class="font-black text-2xl sm:text-3xl mb-2 flex items-center gap-2 tracking-tight"><i class="ph-fill ph-sparkle text-yellow-300 animate-pulse"></i> Nexus+</h4>
              <p class="text-white/90 text-sm sm:text-base font-medium mb-6 leading-relaxed max-w-[90%]">Upgrade your account to the ultimate tier! All paid apps become free, get an exclusive glowing avatar, and boost your daily allowance to 2,500 coins.</p>
              <button data-click="subscribeNexusPlus" data-arg="${modalId}" class="bg-white text-purple-600 hover:bg-slate-50 px-6 py-4 rounded-2xl font-black shadow-xl transition-all w-full flex justify-center items-center gap-2 text-lg hover:-translate-y-1 active:translate-y-0">
                 Join for 25,000 <i class="ph-fill ph-coin text-yellow-500"></i> / 30 Days
              </button>
           </div>
        </div>
      ` : `
        <div class="bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/20 dark:to-pink-900/20 border border-purple-200 dark:border-purple-800/50 rounded-3xl p-5 sm:p-6 text-purple-600 dark:text-purple-400 mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
           <div class="flex items-center gap-3 font-black text-xl"><i class="ph-fill ph-sparkle animate-pulse text-3xl"></i> Active Nexus+ Member</div>
           <div class="text-sm font-bold bg-white dark:bg-slate-900 shadow-sm px-4 py-2 rounded-xl text-slate-700 dark:text-slate-300 flex items-center gap-2"><i class="ph-fill ph-check-circle text-emerald-500"></i> Perks Unlocked</div>
        </div>
      `;

      const dailyRewardHtml = canClaim ? `
        <div class="bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 p-5 rounded-2xl mb-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div class="flex items-center gap-4 text-left w-full sm:w-auto">
            <div class="w-12 h-12 bg-indigo-500 text-white rounded-full flex items-center justify-center shadow-lg flex-shrink-0 text-xl"><i class="ph-fill ph-gift"></i></div>
            <div>
              <h4 class="font-black text-slate-900 dark:text-white text-base">Daily Allowance ${streak > 0 ? `<span class="text-orange-500 ml-1">🔥 ${streak}</span>` : ''}</h4>
              <p class="text-sm font-medium text-slate-500">${totalAmount} Coins available!</p>
            </div>
          </div>
          <button data-click="claimDailyCoins" data-arg="${modalId}" class="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-3 rounded-xl text-base font-bold shadow-md transition-all hover:-translate-y-0.5">Claim Coins</button>
        </div>
      ` : `
        <div class="bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 p-5 rounded-2xl mb-8 flex flex-col sm:flex-row items-center justify-between gap-4 opacity-70">
          <div class="flex items-center gap-4 text-left w-full sm:w-auto">
            <div class="w-12 h-12 bg-slate-300 dark:bg-slate-700 text-slate-500 rounded-full flex items-center justify-center flex-shrink-0 text-xl"><i class="ph-fill ph-clock"></i></div>
            <div>
              <h4 class="font-black text-slate-900 dark:text-white text-base">Daily Allowance</h4>
              <p class="text-sm font-medium text-slate-500">Available in ~${timeRemaining} hours</p>
            </div>
          </div>
          <button disabled class="w-full sm:w-auto bg-slate-200 dark:bg-slate-800 text-slate-400 px-6 py-3 rounded-xl text-base font-bold cursor-not-allowed">Claimed</button>
        </div>
      `;

      const modalHtml = `
        <div id="${modalId}" class="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4">
          <div class="bg-white dark:bg-slate-900 rounded-[2rem] sm:rounded-[3rem] p-6 sm:p-8 max-w-4xl w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-zoom-in text-center max-h-[90vh] overflow-y-auto custom-scrollbar">
            
            ${nexusPlusHtml}

            <h3 class="text-2xl font-black mb-4 text-slate-900 dark:text-white text-left pl-2">Free Coins</h3>
            ${dailyRewardHtml}
            
            <hr class="border-slate-100 dark:border-slate-800 my-8" />
            
            <h3 class="text-2xl font-black mb-2 text-slate-900 dark:text-white flex items-center justify-center gap-2"><i class="ph-fill ph-magic-wand text-purple-500"></i> Gacha Store</h3>
            <p class="text-slate-500 mb-8 font-medium text-sm px-4">Unlock exclusive Avatars, Profile Banners, or even a legendary Custom Banner pass!</p>
            
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-8">
               <button data-click="openMysteryBox" data-arg="bronze" data-arg2="${modalId}" class="bg-gradient-to-br from-orange-400 to-orange-600 rounded-2xl p-5 text-white relative overflow-hidden group shadow-md hover:-translate-y-1 transition-all">
                  <i class="ph-fill ph-cube text-4xl mb-2 group-hover:animate-bounce"></i>
                  <h4 class="font-black text-base">Bronze</h4>
                  <p class="text-xs font-bold opacity-90 mt-1">100 <i class="ph-fill ph-coin"></i></p>
               </button>
               <button data-click="openMysteryBox" data-arg="silver" data-arg2="${modalId}" class="bg-gradient-to-br from-slate-400 to-slate-500 rounded-2xl p-5 text-white relative overflow-hidden group shadow-md hover:-translate-y-1 transition-all">
                  <i class="ph-fill ph-cube text-4xl mb-2 group-hover:animate-bounce"></i>
                  <h4 class="font-black text-base">Silver</h4>
                  <p class="text-xs font-bold opacity-90 mt-1">500 <i class="ph-fill ph-coin"></i></p>
               </button>
               <button data-click="openMysteryBox" data-arg="gold" data-arg2="${modalId}" class="bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-2xl p-5 text-white relative overflow-hidden group shadow-md hover:-translate-y-1 transition-all">
                  <i class="ph-fill ph-cube text-4xl mb-2 group-hover:animate-bounce"></i>
                  <h4 class="font-black text-base">Gold</h4>
                  <p class="text-xs font-bold opacity-90 mt-1">2,500 <i class="ph-fill ph-coin"></i></p>
               </button>
               <button data-click="openMysteryBox" data-arg="nexus" data-arg2="${modalId}" class="bg-gradient-to-br from-purple-500 to-indigo-600 rounded-2xl p-5 text-white relative overflow-hidden group shadow-md hover:-translate-y-1 transition-all">
                  <i class="ph-fill ph-sparkle text-4xl mb-2 group-hover:animate-bounce"></i>
                  <h4 class="font-black text-base">Nexus</h4>
                  <p class="text-xs font-bold opacity-90 mt-1">10,000 <i class="ph-fill ph-coin"></i></p>
               </button>
            </div>

            <hr class="border-slate-100 dark:border-slate-800 my-8" />

            <div class="w-16 h-16 mx-auto bg-yellow-100 text-yellow-500 dark:bg-yellow-900/30 dark:text-yellow-400 rounded-2xl flex items-center justify-center mb-4 shadow-inner">
              <i class="ph-fill ph-gift text-3xl"></i>
            </div>
            <h3 class="text-2xl font-black mb-2 text-slate-900 dark:text-white">Request Coins</h3>
            <p class="text-slate-500 mb-6 font-medium text-sm px-4">Select a present below to request a preset amount of Nexus Coins from the admins.</p>
            
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 mb-8">
               <button data-click="submitCoinRequest" data-arg="100" data-arg2="${modalId}" class="bg-slate-50 hover:bg-yellow-50 dark:bg-slate-800 dark:hover:bg-yellow-900/20 border-2 border-slate-100 hover:border-yellow-300 dark:border-slate-700 dark:hover:border-yellow-700 p-4 sm:p-5 rounded-2xl transition-all font-black text-lg text-slate-700 dark:text-slate-300 flex flex-col items-center gap-2 group">
                 <i class="ph-fill ph-coin text-yellow-500 text-3xl group-hover:scale-110 transition-transform"></i> 100
               </button>
               <button data-click="submitCoinRequest" data-arg="500" data-arg2="${modalId}" class="bg-slate-50 hover:bg-yellow-50 dark:bg-slate-800 dark:hover:bg-yellow-900/20 border-2 border-slate-100 hover:border-yellow-300 dark:border-slate-700 dark:hover:border-yellow-700 p-4 sm:p-5 rounded-2xl transition-all font-black text-lg text-slate-700 dark:text-slate-300 flex flex-col items-center gap-2 group">
                 <i class="ph-fill ph-coin text-yellow-500 text-3xl group-hover:scale-110 transition-transform"></i> 500
               </button>
               <button data-click="submitCoinRequest" data-arg="1000" data-arg2="${modalId}" class="bg-slate-50 hover:bg-yellow-50 dark:bg-slate-800 dark:hover:bg-yellow-900/20 border-2 border-slate-100 hover:border-yellow-300 dark:border-slate-700 dark:hover:border-yellow-700 p-4 sm:p-5 rounded-2xl transition-all font-black text-lg text-slate-700 dark:text-slate-300 flex flex-col items-center gap-2 group">
                 <i class="ph-fill ph-coin text-yellow-500 text-3xl group-hover:scale-110 transition-transform"></i> 1K
               </button>
               <button data-click="submitCoinRequest" data-arg="5000" data-arg2="${modalId}" class="bg-slate-50 hover:bg-yellow-50 dark:bg-slate-800 dark:hover:bg-yellow-900/20 border-2 border-slate-100 hover:border-yellow-300 dark:border-slate-700 dark:hover:border-yellow-700 p-4 sm:p-5 rounded-2xl transition-all font-black text-lg text-slate-700 dark:text-slate-300 flex flex-col items-center gap-2 group">
                 <i class="ph-fill ph-coin text-yellow-500 text-3xl group-hover:scale-110 transition-transform"></i> 5K
               </button>
            </div>
            
            <button data-click="closeModal" data-arg="${modalId}" class="w-full px-6 py-4 rounded-2xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white transition-colors text-lg">Close Dashboard</button>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', modalHtml);
    };

    window.claimDailyCoins = async (modalId) => {
        if (!currentUser) return;
        try {
            const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists()) {
                const me = userSnap.data();
                const isNexusPlus = me.isNexusPlus || false;
                const isVIP = me.isVIP || false;
                const baseRewardAmount = isNexusPlus ? 2500 : (isVIP ? 1000 : 500);
                
                if (!me.lastDailyClaim || (Date.now() - me.lastDailyClaim > 86400000)) {
                    let newStreak = me.loginStreak || 0;
                    if (me.lastDailyClaim && (Date.now() - me.lastDailyClaim > 172800000)) {
                        newStreak = 1; // Restart streak
                    } else {
                        newStreak++; // Increment
                    }
                    
                    const streakBonus = (newStreak - 1) * 50;
                    const finalReward = baseRewardAmount + streakBonus;

                    await updateDoc(userRef, { 
                        balance: increment(finalReward),
                        lastDailyClaim: Date.now(),
                        loginStreak: newStreak
                    });
                    showToast('Daily Claimed!', `+${finalReward} Coins. You are on a ${newStreak} day streak! 🔥`, 'ph-gift', 'indigo');
                    logActivity('REWARD', 'Daily Allowance', `Claimed ${finalReward} daily coins (Streak: ${newStreak}).`);
                    document.getElementById(modalId).remove();
                } else {
                    showModal('Already Claimed', 'You have already claimed your daily coins. Come back later!');
                }
            }
        } catch (e) {
            console.error(e);
            showModal('Error', 'Could not claim daily coins.');
        }
    };

    window.openMysteryBox = async (boxType, modalId) => {
        if (!currentUser) return;
        const me = systemUsers.find(u => u.uid === currentUser.uid);
        let myBal = me?.balance || 0;
        
        const boxConfig = {
            bronze: { cost: 100, color: 'text-orange-500', shadow: 'drop-shadow-[0_0_40px_rgba(249,115,22,0.5)]' },
            silver: { cost: 500, color: 'text-slate-400', shadow: 'drop-shadow-[0_0_40px_rgba(148,163,184,0.5)]' },
            gold: { cost: 2500, color: 'text-yellow-500', shadow: 'drop-shadow-[0_0_40px_rgba(234,179,8,0.5)]' },
            nexus: { cost: 10000, color: 'text-purple-500', shadow: 'drop-shadow-[0_0_40px_rgba(168,85,247,0.5)]' }
        };
        const config = boxConfig[boxType] || boxConfig.silver;

        if (myBal < config.cost) {
            showModal('Insufficient Funds', `You need at least ${config.cost} coins to open a ${boxType.charAt(0).toUpperCase() + boxType.slice(1)} Box!`);
            return;
        }

        // Close request modal
        document.getElementById(modalId).remove();
        
        // Show spinning/opening animation modal
        const animModalId = `box-${Date.now()}`;
        document.body.insertAdjacentHTML('beforeend', `
          <div id="${animModalId}" class="fixed inset-0 z-[300] flex items-center justify-center bg-slate-900/95 backdrop-blur-md px-4">
             <div class="text-center animate-zoom-in">
                <i class="ph-fill ${boxType === 'nexus' ? 'ph-sparkle' : 'ph-cube'} text-[8rem] ${config.color} animate-bounce mb-6 block ${config.shadow}"></i>
                <h2 class="text-3xl font-black text-white animate-pulse tracking-widest uppercase">Unlocking...</h2>
             </div>
          </div>
        `);

        setTimeout(async () => {
            const animModal = document.getElementById(animModalId);
            if (animModal) animModal.remove();
            
            const lootTables = {
                bronze: [
                    { c: 0.50, type: 'avatar', id: 'bottts', name: 'Robot Avatar' },
                    { c: 0.80, type: 'avatar', id: 'pixel-art', name: 'Pixel Avatar' },
                    { c: 0.95, type: 'banner', id: 'forest', name: 'Forest Banner' },
                    { c: 1.00, type: 'banner', id: 'ocean', name: 'Ocean Banner' }
                ],
                silver: [
                    { c: 0.40, type: 'avatar', id: 'adventurer', name: 'Adventurer Avatar' },
                    { c: 0.70, type: 'avatar', id: 'fun-emoji', name: 'Emoji Avatar' },
                    { c: 0.90, type: 'banner', id: 'lava', name: 'Lava Banner' },
                    { c: 1.00, type: 'banner', id: 'retro', name: 'Retro Banner' }
                ],
                gold: [
                    { c: 0.40, type: 'avatar', id: 'shapes', name: 'Shapes Avatar' },
                    { c: 0.70, type: 'avatar', id: 'micah', name: 'Micah Avatar' },
                    { c: 0.90, type: 'banner', id: 'space', name: 'Space Banner' },
                    { c: 1.00, type: 'banner', id: 'neon', name: 'Neon Banner' }
                ],
                nexus: [
                    { c: 0.50, type: 'banner', id: 'neon', name: 'Neon Banner' },
                    { c: 1.00, type: 'custom_banner', id: 'custom', name: 'Custom Banner Upload Pass' }
                ]
            };

            const table = lootTables[boxType] || lootTables.silver;
            const rand = Math.random();
            let selectedLoot = table[0];
            for (let i = 0; i < table.length; i++) {
                if (rand <= table[i].c) {
                    selectedLoot = table[i];
                    break;
                }
            }

            let isDuplicate = false;
            let updates = { balance: increment(-config.cost) };
            let msg = '';

            if (selectedLoot.type === 'avatar') {
                if ((me.unlockedAvatars || []).includes(selectedLoot.id)) isDuplicate = true;
                else updates.unlockedAvatars = arrayUnion(selectedLoot.id);
            } else if (selectedLoot.type === 'banner') {
                if ((me.unlockedBanners || []).includes(selectedLoot.id)) isDuplicate = true;
                else updates.unlockedBanners = arrayUnion(selectedLoot.id);
            } else if (selectedLoot.type === 'vip') {
                if (me.isVIP) isDuplicate = true;
                else updates.isVIP = true;
            } else if (selectedLoot.type === 'custom_banner') {
                if (me.hasCustomBanner) isDuplicate = true;
                else updates.hasCustomBanner = true;
            }

            if (isDuplicate) {
                // Refund 50% of cost for duplicate
                const refund = Math.floor(config.cost * 0.50);
                updates.balance = increment(refund - config.cost);
                msg = `<span class="text-slate-500 text-xl block mb-2">DUPLICATE!</span> You already own the <b>${selectedLoot.name}</b>. You were refunded <span class="font-bold text-yellow-500">${refund} Coins</span>!`;
            } else {
                const colorMap = { 'bottts': 'text-orange-500', 'pixel-art': 'text-orange-500', 'forest': 'text-emerald-500', 'ocean': 'text-blue-500', 'adventurer': 'text-slate-400', 'fun-emoji': 'text-slate-400', 'lava': 'text-red-500', 'retro': 'text-pink-500', 'shapes': 'text-yellow-500', 'micah': 'text-yellow-500', 'space': 'text-indigo-500', 'neon': 'text-purple-500', 'vip': 'text-purple-500', 'custom_banner': 'text-yellow-400' };
                let rarityText = boxType === 'nexus' ? 'LEGENDARY WIN!' : boxType === 'gold' ? 'EPIC WIN!' : boxType === 'silver' ? 'RARE WIN!' : 'NEW UNLOCK!';
                
                msg = `<span class="${colorMap[selectedLoot.id] || 'text-indigo-500'} text-xl block mb-2 font-black">${rarityText}</span> You unlocked the <b>${selectedLoot.name}</b>! Equip it in your Edit Profile menu.`;
            }

            try {
                const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
                await updateDoc(userRef, updates);
                showModal('Box Opened!', msg);
                logActivity('ECONOMY', 'Opened Loot Box', `Spent ${config.cost} coins. Got ${isDuplicate ? 'Duplicate Refund' : selectedLoot.name}.`);
            } catch(e) {
                console.error(e);
                showModal('Error', 'Something went wrong processing your prize.');
            }
        }, 2000);
    };

    // Admin Promoted Ads. The promotedAds array is populated from the complete,
    // live Firestore promoted_ads snapshot; do not limit it to currently visible home cards.
    window.adminPromotedAdsSearch = window.adminPromotedAdsSearch || '';
    window.filterAdminPromotedAds = (value) => {
      window.adminPromotedAdsSearch = String(value || '').trim().toLowerCase();
      window.renderAdminPromotedAds();
    };
    window.refreshAdminPromotedAds = () => window.renderAdminPromotedAds();

    window.renderAdminPromotedAds = () => {
      const list = document.getElementById('admin-promoted-ads-list');
      if (!list) return;
      if (!window.isAuthorizedAdmin || !currentUser) {
        list.innerHTML = '<div class="rounded-2xl border border-red-500/20 bg-red-500/5 p-5 text-sm text-red-300">Admin access is required to view promoted ads.</div>';
        return;
      }

      const allAds = Array.isArray(promotedAds) ? [...promotedAds] : [];
      const count = document.getElementById('admin-ads-count');
      const navCount = document.getElementById('admin-ads-nav-count');
      if (count) count.textContent = `${allAds.length} ${allAds.length === 1 ? 'ad' : 'ads'}`;
      if (navCount) navCount.textContent = String(allAds.length);

      const search = String(window.adminPromotedAdsSearch || '').trim().toLowerCase();
      const filteredAds = allAds.filter(ad => {
        const targetApp = (window.apps || []).find(app => String(app.id) === String(ad.appId));
        const advertiser = (systemUsers || []).find(user => String(user.uid || user.id) === String(ad.authorId));
        const haystack = [
          ad.id, ad.appId, ad.text, targetApp?.title, targetApp?.developer,
          advertiser?.username, advertiser?.displayName, advertiser?.email, ad.authorId
        ].map(value => String(value || '')).join(' ').toLowerCase();
        return !search || haystack.includes(search);
      });

      if (!allAds.length) {
        list.innerHTML = '<div class="col-span-full rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center"><i class="ph ph-megaphone text-3xl text-slate-600"></i><h4 class="mt-2 font-bold text-white">No promoted ads yet</h4><p class="mt-1 text-xs text-slate-500">Ads published through the Store will appear here automatically.</p></div>';
        return;
      }
      if (!filteredAds.length) {
        list.innerHTML = '<div class="col-span-full rounded-2xl border border-slate-800 bg-slate-900/50 p-8 text-center"><i class="ph ph-magnifying-glass text-3xl text-slate-600"></i><h4 class="mt-2 font-bold text-white">No matching ads</h4><p class="mt-1 text-xs text-slate-500">Try another app name, tagline, advertiser, or ad ID.</p></div>';
        return;
      }

      const safeImage = (value) => {
        const url = String(value || '').trim();
        if (/^data:image\/(png|jpe?g|webp|gif);base64,/i.test(url)) return url;
        if (/^https?:\/\//i.test(url)) return url;
        return '';
      };
      const dateLabel = (value) => {
        let ms = 0;
        if (typeof value === 'number') ms = value;
        else if (value && typeof value.toMillis === 'function') ms = value.toMillis();
        else ms = Date.parse(value || '') || 0;
        return ms > 0 && Number.isFinite(ms) ? new Date(ms).toLocaleString() : 'Date unavailable';
      };

      list.innerHTML = filteredAds.map(ad => {
        const targetApp = (window.apps || []).find(app => String(app.id) === String(ad.appId));
        const advertiser = (systemUsers || []).find(user => String(user.uid || user.id) === String(ad.authorId));
        const appTitle = targetApp?.title || 'App no longer available';
        const appDeveloper = targetApp?.developer || 'Unknown developer';
        const advertiserName = advertiser?.displayName || advertiser?.username || advertiser?.email || ad.authorId || 'Unknown advertiser';
        const image = safeImage(ad.imageUrl);
        const safeAdId = sanitizeHTML(String(ad.id || ''));
        const safeAppId = sanitizeHTML(String(ad.appId || ''));
        const openButton = targetApp
          ? `<button type="button" data-click="navigate" data-arg="details" data-arg2="${safeAppId}" class="shrink-0 rounded-xl bg-indigo-500/10 border border-indigo-500/20 px-3 py-2 text-xs font-bold text-indigo-300 hover:bg-indigo-500/20"><i class="ph ph-arrow-square-out mr-1"></i> Open app</button>`
          : '';
        return `
          <article class="min-w-0 overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/55 shadow-sm">
            <div class="flex flex-col sm:flex-row gap-4 p-4">
              ${image ? `<img src="${sanitizeHTML(image)}" alt="Ad banner" loading="lazy" class="w-full sm:w-36 h-28 rounded-xl object-cover bg-slate-900 border border-white/5">` : `<div class="w-full sm:w-36 h-28 rounded-xl bg-gradient-to-br from-amber-500/15 to-orange-500/5 border border-amber-500/10 flex items-center justify-center"><i class="ph-fill ph-megaphone text-3xl text-amber-400"></i></div>`}
              <div class="min-w-0 flex-1">
                <div class="flex flex-wrap items-center gap-2 mb-2"><span class="rounded-full bg-amber-400/10 border border-amber-400/20 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-amber-300">Promoted</span><span class="text-[10px] text-slate-500 font-mono">${safeAdId}</span></div>
                <p class="text-sm font-bold leading-relaxed text-white break-words">${sanitizeHTML(String(ad.text || 'No tagline provided'))}</p>
                <div class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
                  <div><span class="text-slate-500">App:</span> <span class="text-slate-200">${sanitizeHTML(String(appTitle))}</span></div>
                  <div><span class="text-slate-500">Developer:</span> ${sanitizeHTML(String(appDeveloper))}</div>
                  <div><span class="text-slate-500">Advertiser:</span> ${sanitizeHTML(String(advertiserName))}</div>
                  <div><span class="text-slate-500">Published:</span> ${sanitizeHTML(dateLabel(ad.timestamp))}</div>
                </div>
              </div>
            </div>
            <div class="flex items-center justify-between gap-3 border-t border-slate-800/80 bg-slate-900/40 px-4 py-3">
              <span class="min-w-0 truncate text-[10px] font-mono text-slate-500">App ID: ${safeAppId || 'Unavailable'} · Advertiser UID: ${sanitizeHTML(String(ad.authorId || 'Unavailable'))}</span>
              ${openButton}
            </div>
          </article>`;
      }).join('');
    };

    const adminAdsSearchInput = document.getElementById('admin-ads-search');
    if (adminAdsSearchInput && !adminAdsSearchInput.dataset.bound) {
      adminAdsSearchInput.dataset.bound = 'true';
      adminAdsSearchInput.addEventListener('input', event => window.filterAdminPromotedAds(event.target.value));
    }

    window.renderAdminCoins = () => {
      const reqContainer = document.getElementById('admin-coin-requests');
      if (!reqContainer) return;
      
      if (coinRequests.length === 0) {
        reqContainer.innerHTML = `<div class="text-slate-500 text-sm border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50 dark:bg-slate-800/20">No pending coin requests.</div>`;
      } else {
        reqContainer.innerHTML = coinRequests.map(req => `
          <div class="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50 dark:bg-slate-800/20 flex items-center justify-between transition-colors hover:border-yellow-300 dark:hover:border-yellow-800">
            <div>
              <div class="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                 ${sanitizeHTML(req.username)} 
                 <span class="bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400 text-xs px-2 py-0.5 rounded font-black"><i class="ph-fill ph-coin"></i> ${req.amount}</span>
              </div>
              <div class="text-[10px] font-mono text-slate-500">${req.uid}</div>
            </div>
            <div class="flex gap-2">
              <button data-click="adminApproveCoinRequest" data-arg="${req.id}" data-arg2="${req.amount}" class="bg-emerald-100 text-emerald-600 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 p-2 rounded-lg transition-colors" title="Approve ${req.amount} Coins"><i class="ph-bold ph-check"></i></button>
              <button data-click="adminRejectCoinRequest" data-arg="${req.id}" class="bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400 p-2 rounded-lg transition-colors" title="Reject Request"><i class="ph-bold ph-x"></i></button>
            </div>
          </div>
        `).join('');
      }
    };

    window.adminApproveCoinRequest = async (uid, amountStr) => {
      const amt = parseInt(amountStr);
      if (isNaN(amt)) return;
      try {
        const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', uid);
        await updateDoc(userRef, { balance: increment(amt) });
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'coin_requests', uid));
        
        logActivity('MODERATION', 'Currency Issued', `Approved ${amt} coins for ${uid}`);
        showToast('Approved', `Granted ${amt} coins.`, 'ph-check-circle', 'emerald');
      } catch(e) { console.error(e); }
    };
    
    window.adminRejectCoinRequest = async (uid) => {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'coin_requests', uid));
        showToast('Rejected', 'Coin request deleted.', 'ph-x-circle', 'slate');
      } catch(e) { console.error(e); }
    };

    window.renderAdmin = () => {
      renderAdminApps();
    };

    window.renderAdminApps = () => {
      const adminList = document.getElementById('admin-apps-list');
      adminList.innerHTML = window.apps.map(app => {
        const isDefault = defaultApps.some(da => da.id === app.id);
        return `
        <tr class="hover:bg-slate-50 dark:bg-slate-800/20 transition-colors group">
          <td class="p-6 font-bold text-slate-900 dark:text-white flex items-center gap-4">
            ${app.icon ? `<img loading="lazy" decoding="async" src="${app.icon}" class="w-10 h-10 rounded-xl object-cover shadow-sm">` : `<div class="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-900/50 text-indigo-500 flex items-center justify-center shadow-sm"><i class="${app.iconClass || 'ph-app-window'} text-xl"></i></div>`}
            <div>
              <div class="line-clamp-1">${sanitizeHTML(app.title)}</div>
              <div class="text-xs font-medium text-slate-400 font-mono">${app.id}</div>
            </div>
          </td>
          <td class="p-6 text-slate-600 dark:text-slate-300 font-medium">${sanitizeHTML(app.developer)}</td>
          <td class="p-6 text-slate-600 dark:text-slate-300">
            <span class="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold uppercase tracking-wider">${sanitizeHTML(app.payloadType) || 'unknown'}</span>
          </td>
          <td class="p-6 text-slate-600 dark:text-slate-300">
            ${app.visibility === 'private' ? '<span class="text-amber-500 flex items-center gap-1"><i class="ph-fill ph-lock-key"></i> Private</span>' : '<span class="text-emerald-500 flex items-center gap-1"><i class="ph-fill ph-globe"></i> Public</span>'}
          </td>
          <td class="p-6 text-right">
            ${isDefault ? 
              `<span class="text-xs font-bold text-slate-400 uppercase tracking-widest">System App</span>` 
              : 
              `<div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <button data-click="adminToggleVerify" data-arg="${app.id}" class="${app.isVerified ? 'text-emerald-500 bg-emerald-50 dark:bg-emerald-900/30' : 'text-slate-400 hover:text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'} px-3 py-2 rounded-xl font-bold transition-all" title="${app.isVerified ? 'Remove Verification' : 'Verify App Safe'}">
                  <i class="ph-fill ph-shield-check text-lg"></i>
                </button>
                <button data-click="adminFlagApp" data-arg="${app.id}" class="${app.isBroken ? 'text-amber-500 bg-amber-50 dark:bg-amber-900/30' : 'text-slate-400 hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20'} px-3 py-2 rounded-xl font-bold transition-all" title="Flag App Issues">
                  <i class="ph-fill ph-warning-circle text-lg"></i>
                </button>
                <button data-click="navigate" data-arg="upload" data-arg2="${app.id}" class="text-indigo-500 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 px-4 py-2 rounded-xl font-bold transition-all">Edit</button>
                <button id="admin-del-${app.id}" data-click="deleteApp" data-arg="${app.id}" class="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 px-4 py-2 rounded-xl font-bold transition-all">Delete</button>
              </div>`
            }
          </td>
        </tr>
      `}).join('');
    };

    window.renderAdminUsers = () => {
      const usersList = document.getElementById('admin-users-list');
      
      // Show all users
      const validUsers = systemUsers;

      if (validUsers.length === 0) {
        usersList.innerHTML = `<tr><td colspan="3" class="p-6 text-center text-slate-500">No registered users found.</td></tr>`;
        return;
      }
      
      usersList.innerHTML = validUsers.map(u => {
        let statusBadge = `<span class="px-3 py-1 rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400 text-xs font-bold">Active</span>`;
        if (u.status === 'suspended') statusBadge = `<span class="px-3 py-1 rounded-full bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400 text-xs font-bold">Suspended</span>`;
        if (u.status === 'banned') statusBadge = `<span class="px-3 py-1 rounded-full bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 text-xs font-bold">Banned</span>`;

        return `
        <tr class="hover:bg-slate-50 dark:bg-slate-800/20 transition-colors group">
          <td class="p-6">
            <div class="font-bold text-slate-900 dark:text-white flex items-center gap-1">
              ${sanitizeHTML(u.username || u.displayName) || '<span class="italic text-slate-400 font-normal">Pending Setup</span>'} 
              ${u.isVIP ? '<i class="ph-fill ph-star text-purple-500" title="VIP"></i>' : ''}
              ${u.isAnonymous ? '<span class="bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300 text-[10px] px-2 py-0.5 rounded font-black ml-2 uppercase tracking-wider">Guest</span>' : ''}
            </div>
            <div class="text-xs font-mono text-slate-400 mt-1">${u.uid}</div>
            ${u.email ? `<div class="text-xs font-medium text-indigo-500 mt-1">${sanitizeHTML(u.email)}</div>` : (u.isAnonymous ? '<div class="text-xs font-medium text-slate-400 mt-1 italic">Guest Account</div>' : '<div class="text-xs font-medium text-slate-400 mt-1 italic">No Email</div>')}
          </td>
          <td class="p-6">${statusBadge}</td>
          <td class="p-6 text-right">
             <div class="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
              <button data-click="adminManageCoins" data-arg="${u.uid}" data-arg2="${sanitizeHTML(u.username || u.displayName || 'User')}" class="text-yellow-500 hover:bg-yellow-50 dark:hover:bg-yellow-900/20 px-3 py-1.5 rounded-xl font-bold text-sm transition-all flex items-center gap-1" title="Manage Nexus Coins"><i class="ph-fill ph-coin"></i> Coins</button>
              <button data-click="adminSetApiKey" data-arg="${u.uid}" data-arg2="${sanitizeHTML(u.username || u.displayName || 'User')}" class="text-cyan-500 hover:bg-cyan-50 dark:hover:bg-cyan-900/20 px-3 py-1.5 rounded-xl font-bold text-sm transition-all flex items-center gap-1" title="Assign Custom API Key"><i class="ph-fill ph-key"></i> API</button>
              <button data-click="adminToggleNexusPlus" data-arg="${u.uid}" class="${u.isNexusPlus ? 'text-fuchsia-600 bg-fuchsia-100 dark:text-fuchsia-400 dark:bg-fuchsia-900/40' : 'text-fuchsia-500 hover:bg-fuchsia-50 dark:hover:bg-fuchsia-900/20'} px-3 py-1.5 rounded-xl font-bold text-sm transition-all flex items-center gap-1" title="Toggle Nexus+ Status"><i class="ph-fill ph-sparkle"></i> Plus</button>
              <button data-click="adminToggleVIP" data-arg="${u.uid}" class="${u.isVIP ? 'text-purple-600 bg-purple-100 dark:text-purple-400 dark:bg-purple-900/40' : 'text-purple-500 hover:bg-purple-50 dark:hover:bg-purple-900/20'} px-3 py-1.5 rounded-xl font-bold text-sm transition-all flex items-center gap-1" title="Toggle VIP Status"><i class="ph-fill ph-star"></i> VIP</button>
              <button data-click="viewUserHistory" data-arg="${u.uid}" data-arg2="${sanitizeHTML(u.username || u.displayName || 'User')}" class="text-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 px-3 py-1.5 rounded-xl font-bold text-sm transition-all flex items-center gap-1"><i class="ph-fill ph-clock-counter-clockwise"></i> History</button>
              <button data-click="adminMessageUser" data-arg="${u.uid}" data-arg2="${sanitizeHTML(u.username || u.displayName || 'User')}" class="text-pink-500 hover:bg-pink-50 dark:hover:bg-pink-900/20 px-3 py-1.5 rounded-xl font-bold text-sm transition-all flex items-center gap-1"><i class="ph-fill ph-paper-plane-tilt"></i> Msg</button>
              ${u.status !== 'active' ? `<button data-click="adminSetUserStatus" data-arg="${u.uid}" data-arg2="active" class="text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-900/20 px-3 py-1.5 rounded-xl font-bold text-sm transition-all">Activate</button>` : ''}
              ${u.status !== 'suspended' ? `<button data-click="adminSetUserStatus" data-arg="${u.uid}" data-arg2="suspended" class="text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-900/20 px-3 py-1.5 rounded-xl font-bold text-sm transition-all">Suspend</button>` : ''}
              ${u.status !== 'banned' ? `<button data-click="adminSetUserStatus" data-arg="${u.uid}" data-arg2="banned" class="text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 px-3 py-1.5 rounded-xl font-bold text-sm transition-all">Ban</button>` : ''}
              <button data-click="adminDeleteUserReviews" data-arg="${u.uid}" data-arg2="${sanitizeHTML(u.username || u.displayName || 'User')}" class="text-orange-500 hover:bg-orange-50 dark:hover:bg-orange-900/20 px-3 py-1.5 rounded-xl font-bold text-sm transition-all flex items-center gap-1 ml-2 border border-orange-200 dark:border-orange-900/50" title="Delete All Reviews by User"><i class="ph-fill ph-trash"></i> Revs</button>
              <button data-click="adminDeleteUser" data-arg="${u.uid}" data-arg2="${sanitizeHTML(u.username || u.displayName || 'User')}" class="text-red-600 hover:bg-red-100 dark:hover:bg-red-900/40 px-3 py-1.5 rounded-xl font-bold text-sm transition-all flex items-center gap-1 ml-2 border border-red-200 dark:border-red-900/50"><i class="ph-fill ph-trash"></i> DB</button>
             </div>
          </td>
        </tr>
      `}).join('');
    };

    window.adminManageCoins = (uid, username) => {
        showPromptModal(
            `Manage Coins for ${username}`,
            `Enter the amount of Nexus Coins to grant. Use a negative number (e.g. -500) to deduct coins.`,
            `e.g., 500 or -500`,
            `Confirm`,
            `bg-yellow-500 text-slate-900 hover:bg-yellow-400 shadow-yellow-500/30`,
            async (val, modalId) => {
                const amt = parseInt(val);
                if (isNaN(amt) || amt === 0) {
                    showModal('Invalid Amount', 'Please enter a valid non-zero number.');
                    document.getElementById(`confirm-btn-${modalId}`).innerHTML = 'Confirm';
                    document.getElementById(`confirm-btn-${modalId}`).disabled = false;
                    return;
                }
                
                try {
                    const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', uid);
                    const userSnap = await getDoc(userRef);
                    let currentBal = userSnap.data()?.balance;
                    if (isNaN(currentBal) || currentBal === undefined) currentBal = 0;
                    
                    const newBal = Math.max(0, currentBal + amt);
                    
                    await updateDoc(userRef, { balance: newBal });
                    const actionStr = amt > 0 ? 'Granted' : 'Deducted';
                    logActivity('MODERATION', 'Currency Managed', `${actionStr} ${Math.abs(amt)} coins to/from ${uid}`);
                    showToast(`Coins ${actionStr}`, `Successfully ${amt > 0 ? 'added' : 'deducted'} ${Math.abs(amt)} coins. New balance: ${newBal}`, 'ph-coin', 'yellow');
                    document.getElementById(modalId).remove();
                } catch(e) {
                    console.error(e);
                    document.getElementById(`confirm-btn-${modalId}`).innerHTML = 'Error';
                }
            }
        );
    };

    window.adminSetApiKey = (uid, username) => {
        const user = systemUsers.find(u => u.uid === uid);
        const currentKey = user?.customApiKey || '';
        showPromptModal(
            `Assign API Key for ${username}`,
            `Enter a Groq API key (starts with gsk_) or a Gemini API key for this user. Nexus detects the provider automatically and uses this key for AI requests.`,
            currentKey || `Paste API Key here...`,
            `Save Key`,
            `bg-cyan-600 hover:bg-cyan-500 shadow-cyan-500/30`,
            async (val, modalId) => {
                const btn = document.getElementById(`confirm-btn-${modalId}`);
                btn.disabled = true;
                btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i>';
                try {
                    const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', uid);
                    await updateDoc(userRef, { customApiKey: val ? val.trim() : null });
                    logActivity('MODERATION', 'Assigned API Key', `Set custom API key for user ${uid}`);
                    showToast('API Key Saved', `Successfully updated API credentials for ${username}.`, 'ph-key', 'cyan');
                    document.getElementById(modalId).remove();
                } catch(e) {
                    console.error(e);
                    btn.innerHTML = 'Error';
                    btn.disabled = false;
                }
            }
        );
    };

    window.adminToggleVIP = async (uid) => {
        try {
            const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', uid);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists()) {
                const isCurrentlyVIP = userSnap.data().isVIP || false;
                await updateDoc(userRef, { isVIP: !isCurrentlyVIP });
                showToast(
                    isCurrentlyVIP ? 'VIP Revoked' : 'VIP Granted', 
                    `User is ${isCurrentlyVIP ? 'no longer' : 'now'} a VIP.`, 
                    'ph-star', 
                    'purple'
                );
                logActivity('MODERATION', 'VIP Status', `${isCurrentlyVIP ? 'Revoked' : 'Granted'} VIP for ${uid}`);
            }
        } catch (e) {
            console.error("Error toggling VIP", e);
        }
    };

    window.adminToggleNexusPlus = async (uid) => {
        try {
            const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', uid);
            const userSnap = await getDoc(userRef);
            if (userSnap.exists()) {
                const isCurrentlyPlus = userSnap.data().isNexusPlus || false;
                await updateDoc(userRef, { 
                    isNexusPlus: !isCurrentlyPlus,
                    nexusPlusExpiry: !isCurrentlyPlus ? Date.now() + (365 * 24 * 60 * 60 * 1000) : null
                });
                showToast(
                    isCurrentlyPlus ? 'Nexus+ Revoked' : 'Nexus+ Granted', 
                    `User is ${isCurrentlyPlus ? 'no longer' : 'now'} a Nexus+ member.`, 
                    'ph-sparkle', 
                    'fuchsia'
                );
                logActivity('MODERATION', 'Nexus+ Status', `${isCurrentlyPlus ? 'Revoked' : 'Granted'} Nexus+ for ${uid}`);
            }
        } catch (e) {
            console.error("Error toggling Nexus+", e);
        }
    };

    window.viewUserHistory = async (uid, username = 'User') => {
      // The admin user table can be opened before the global Logs tab has loaded,
      // and that global list is deliberately paginated. Fetch this user's history
      // directly instead of filtering the current admin's in-memory activityLogs.
      if (!db || !currentUser || !window.isAuthorizedAdmin) {
        showModal('Admin access required', 'Only an authorized admin can view another user’s activity history.');
        return;
      }
      const targetUid = String(uid || '').trim();
      if (!targetUid) {
        showModal('User not found', 'A valid user ID is required to load activity history.');
        return;
      }

      const modalId = `modal-history-${Date.now()}`;
      const safeUsername = sanitizeHTML(String(username || 'User'));
      document.body.insertAdjacentHTML('beforeend', `
        <div id="${modalId}" class="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4">
          <div class="bg-white dark:bg-slate-900 rounded-[2rem] p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-zoom-in flex flex-col max-h-[85vh]">
            <div class="flex justify-between items-center mb-6 gap-3">
              <div class="min-w-0">
                <h3 class="text-2xl font-black text-slate-900 dark:text-white flex items-center gap-2"><i class="ph-fill ph-clock-counter-clockwise text-indigo-500"></i> User History</h3>
                <p class="text-slate-500 text-sm font-medium mt-1">Viewing activity for <span class="font-bold text-slate-700 dark:text-slate-300">${safeUsername}</span></p>
                <p class="text-[10px] font-mono text-slate-400 mt-1">${sanitizeHTML(targetUid)}</p>
              </div>
              <button data-click="closeModal" data-arg="${modalId}" class="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors" aria-label="Close history"><i class="ph ph-x text-xl font-bold text-slate-500 dark:text-slate-400"></i></button>
            </div>
            <div id="${modalId}-content" class="flex-1 overflow-y-auto custom-scrollbar bg-slate-50 dark:bg-slate-950/50 rounded-[1.5rem] border border-slate-100 dark:border-slate-800/50 shadow-inner p-5 text-sm text-slate-500 dark:text-slate-400">
              <div class="flex items-center justify-center gap-2 py-12"><i class="ph ph-spinner animate-spin text-indigo-500 text-xl"></i> Loading this user’s activity…</div>
            </div>
          </div>
        </div>
      `);

      const contentEl = document.getElementById(`${modalId}-content`);
      if (!contentEl) return;
      try {
        // Filtering by UID uses the same indexed field as the ordinary user's
        // own-history listener and avoids requiring a composite timestamp index.
        const userLogsQuery = query(
          collection(db, 'artifacts', appId, 'public', 'data', 'activity_logs'),
          where('uid', '==', targetUid)
        );
        const snapshot = await getDocs(userLogsQuery);
        const userLogs = snapshot.docs
          .map(logDoc => ({ id: logDoc.id, ...logDoc.data() }))
          .sort((a, b) => nexusActivityTimestamp(b.timestamp) - nexusActivityTimestamp(a.timestamp));

        if (!document.getElementById(modalId)) return;
        if (!userLogs.length) {
          contentEl.innerHTML = '<div class="text-center py-12 font-medium">No activity history found for this user.</div>';
          return;
        }

        const actionClasses = {
          UPLOAD: 'text-indigo-600 bg-indigo-100 dark:text-indigo-400 dark:bg-indigo-900/30',
          DELETE: 'text-red-600 bg-red-100 dark:text-red-400 dark:bg-red-900/30',
          EDIT: 'text-amber-600 bg-amber-100 dark:text-amber-400 dark:bg-amber-900/30',
          INSTALL: 'text-emerald-600 bg-emerald-100 dark:text-emerald-400 dark:bg-emerald-900/30',
          MODERATION: 'text-purple-600 bg-purple-100 dark:text-purple-400 dark:bg-purple-900/30',
          ACCOUNT: 'text-blue-600 bg-blue-100 dark:text-blue-400 dark:bg-blue-900/30',
          PURCHASE: 'text-yellow-600 bg-yellow-100 dark:text-yellow-400 dark:bg-yellow-900/30',
          SECURITY_ALERT: 'text-red-600 bg-red-100 border border-red-500 font-black dark:text-red-400 dark:bg-red-900/50'
        };
        contentEl.innerHTML = `<div class="px-1 pb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">${userLogs.length} activity record(s)</div>` + userLogs.map(log => {
          const timestamp = nexusActivityTimestamp(log.timestamp);
          const date = timestamp > 0 ? new Date(timestamp).toLocaleString() : 'Date not recorded';
          const action = String(log.action || 'UNKNOWN');
          const actionClass = actionClasses[action] || 'text-slate-500 bg-slate-100 dark:bg-slate-800';
          return `
            <div class="p-5 border-b border-slate-200 dark:border-slate-800 last:border-0 text-left hover:bg-white dark:hover:bg-slate-900 transition-colors">
              <div class="flex justify-between items-center mb-2 gap-3">
                <span class="font-bold text-[10px] uppercase tracking-widest px-2 py-1 rounded-md ${actionClass}">${sanitizeHTML(action)}</span>
                <span class="text-xs font-bold text-slate-400 text-right">${sanitizeHTML(date)}</span>
              </div>
              <div class="font-bold text-base text-slate-800 dark:text-slate-200 mb-1">${sanitizeHTML(String(log.targetName || 'Activity'))}</div>
              <div class="text-sm font-medium text-slate-500 dark:text-slate-400">${sanitizeHTML(String(log.details || ''))}</div>
              <div class="text-[10px] text-slate-400 mt-2 font-mono">Log ID: ${sanitizeHTML(log.id)}</div>
            </div>
          `;
        }).join('');
      } catch (error) {
        console.error('Admin user activity history load failed:', error);
        const message = error?.code === 'permission-denied'
          ? 'Firestore rules denied this admin history query. The activity_logs read rule must allow authorized admins to read logs belonging to other users.'
          : `Could not load this user’s activity: ${error?.message || 'Unknown Firestore error'}`;
        if (contentEl && document.getElementById(modalId)) {
          contentEl.innerHTML = `<div class="text-center text-rose-500 dark:text-rose-300 py-12 font-medium">${sanitizeHTML(message)}</div>`;
        }
      }
    };

    window.adminSetUserStatus = async (uid, status) => {
      try {
        const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', uid);
        await updateDoc(userRef, { status: status });
        logActivity('MODERATION', 'User Status Update', `Changed user ${uid} status to ${status}`);
      } catch (err) {
        console.error("Error setting user status:", err);
        showModal('Error', 'Failed to update user status.');
      }
    };

    window.adminDeleteUser = (uid, username) => {
      showPromptModal(
        `Delete ${username}?`,
        `This will permanently erase this user's profile data from the database. Type "DELETE" to confirm.`,
        `Type DELETE here...`,
        `Delete Permanently`,
        `bg-red-600 hover:bg-red-500 shadow-red-500/30`,
        async (val, modalId) => {
          if (val !== 'DELETE') {
            showModal('Cancelled', 'Deletion cancelled. You must type DELETE exactly.');
            document.getElementById(modalId).remove();
            return;
          }
          try {
            await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', uid));
            logActivity('MODERATION', 'Deleted User DB Record', `Purged user ${uid} from database`);
            document.getElementById(modalId).remove();
          } catch(e) {
            console.error(e);
            document.getElementById(`confirm-btn-${modalId}`).innerHTML = 'Error';
          }
        }
      );
    };

    window.adminResetAllUsers = () => {
      showPromptModal(
        `Reset All Users?`,
        `This will permanently erase ALL user data (coins, purchases, profiles, usernames) for everyone on the platform. Type "RESET" to confirm.`,
        `Type RESET here...`,
        `Wipe All Users`,
        `bg-red-600 hover:bg-red-500 shadow-red-500/30`,
        async (val, modalId) => {
          if (val !== 'RESET') {
            showModal('Cancelled', 'Database wipe cancelled. You must type RESET exactly.');
            document.getElementById(modalId).remove();
            return;
          }
          const btn = document.getElementById(`confirm-btn-${modalId}`);
          btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i>';
          btn.disabled = true;
          try {
            // Delete all user documents from the public data collection
            const deletePromises = systemUsers.map(u => deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'users', u.uid)));
            await Promise.all(deletePromises);
            
            logActivity('MODERATION', 'Database Wipe', `Admin reset all user accounts.`);
            document.getElementById(modalId).remove();
            showToast('Database Wiped', `All user accounts have been reset.`, 'ph-trash', 'red');
          } catch(e) {
            console.error(e);
            btn.innerHTML = 'Error';
          }
        }
      );
    };

    window.adminDeleteUserReviews = async (uid, username) => {
      let userRevs = appReviews.filter(r => r.uid === uid);
      if (window.isAuthorizedAdmin && db && navigator.onLine) {
        try {
          const userReviewSnap = await getDocs(query(collection(db, 'artifacts', appId, 'public', 'data', 'app_reviews'), where('uid', '==', uid)));
          userRevs = userReviewSnap.docs.map(reviewDoc => ({ id: reviewDoc.id, ...reviewDoc.data() }));
        } catch (error) { console.warn("Could not load this user's reviews for admin deletion:", error); }
      }
      if (userRevs.length === 0) {
        showModal('No Reviews', `${username} has not posted any reviews.`);
        return;
      }
      showPromptModal(
        `Delete ${username}'s Reviews?`,
        `This will permanently delete all ${userRevs.length} review(s) by this user. Type "DELETE" to confirm.`,
        `Type DELETE here...`,
        `Delete All Reviews`,
        `bg-red-600 hover:bg-red-500 shadow-red-500/30`,
        async (val, modalId) => {
          if (val !== 'DELETE') {
            showModal('Cancelled', 'Deletion cancelled. You must type DELETE exactly.');
            document.getElementById(modalId).remove();
            return;
          }
          const btn = document.getElementById(`confirm-btn-${modalId}`);
          btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i>';
          btn.disabled = true;
          try {
            // Delete all user reviews
            const deletePromises = userRevs.map(r => deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'app_reviews', r.id)));
            await Promise.all(deletePromises);
            
            logActivity('MODERATION', 'Deleted User Reviews', `Purged ${userRevs.length} reviews for user ${uid}`);
            document.getElementById(modalId).remove();
            showToast('Deleted', `Deleted ${userRevs.length} review(s).`, 'ph-trash', 'red');
          } catch(e) {
            console.error(e);
            btn.innerHTML = 'Error';
          }
        }
      );
    };

    window.nexusLoadAdminLogs = async (reset = false) => {
      const logsList = document.getElementById('admin-logs-list');
      if (!db || !currentUser || !window.isAuthorizedAdmin) {
        adminLogsAccessError = 'You must be signed in with an authorized admin account to view everyone’s activity logs.';
        window.renderAdminLogs();
        return;
      }
      if (adminLogsLoading) return;
      if (!reset && (!adminLogHasMore || !adminLogCursor)) {
        window.renderAdminLogs();
        return;
      }

      adminLogsLoading = true;
      if (reset) {
        adminLogDocuments = [];
        adminLogCursor = null;
        adminLogHasMore = true;
        adminLogFetchInitialized = false;
        activityLogs = [];
        adminLogsAccessError = '';
      }
      window.renderAdminLogs();

      try {
        const logsRef = collection(db, 'artifacts', appId, 'public', 'data', 'activity_logs');
        const logsQuery = reset || !adminLogCursor
          ? query(logsRef, orderBy('timestamp', 'desc'), limit(ADMIN_LOGS_PAGE_SIZE))
          : query(logsRef, orderBy('timestamp', 'desc'), startAfter(adminLogCursor), limit(ADMIN_LOGS_PAGE_SIZE));
        const snapshot = await getDocs(logsQuery);
        if (reset) adminLogDocuments = [];
        adminLogDocuments = adminLogDocuments.concat(snapshot.docs);
        if (snapshot.docs.length) adminLogCursor = snapshot.docs[snapshot.docs.length - 1];
        adminLogHasMore = snapshot.docs.length === ADMIN_LOGS_PAGE_SIZE;
        adminLogFetchInitialized = true;
        adminLogsAccessError = '';

        // De-duplicate by document ID, then sort newest-first in the UI.
        const byId = new Map();
        adminLogDocuments.forEach(logDoc => byId.set(logDoc.id, { id: logDoc.id, ...logDoc.data() }));
        activityLogs = Array.from(byId.values()).sort((a, b) => nexusActivityTimestamp(b.timestamp) - nexusActivityTimestamp(a.timestamp));
      } catch (error) {
        console.error('Firestore admin activity logs load failed:', error);
        if (error && (error.code === 'permission-denied' || String(error.message || '').toLowerCase().includes('permission'))) {
          adminLogsAccessError = 'Firestore denied the all-user logs query. The HTML email allowlist enables the Admin Console UI, but it cannot override Firestore rules. The activity_logs rule must also authorize these admin email addresses or a trusted custom claim. Your logs were not silently filtered—the global request was denied.';
        } else {
          adminLogsAccessError = `Could not load activity logs: ${error?.message || 'Unknown Firestore error'}. Check the browser console for the error code.`;
        }
        if (reset) {
          adminLogDocuments = [];
          adminLogCursor = null;
          adminLogHasMore = false;
          adminLogFetchInitialized = false;
          activityLogs = [];
        }
      } finally {
        adminLogsLoading = false;
        window.renderAdminLogs();
      }
    };

    window.renderAdminLogs = () => {
      const logsList = document.getElementById('admin-logs-list');
      const statusEl = document.getElementById('admin-logs-access-status');
      const searchEl = document.getElementById('admin-logs-search');
      const countEl = document.getElementById('admin-logs-count');
      const pageStatusEl = document.getElementById('admin-logs-pagination-status');
      const moreBtn = document.getElementById('admin-logs-load-more');
      if (!logsList) return;

      if (searchEl && !searchEl.dataset.bound) {
        searchEl.dataset.bound = 'true';
        searchEl.addEventListener('input', () => window.renderAdminLogs());
      }

      if (statusEl) {
        if (adminLogsAccessError) {
          statusEl.className = 'm-4 rounded-xl border border-rose-400/30 bg-rose-400/10 p-4 text-sm leading-relaxed text-rose-100';
          statusEl.textContent = adminLogsAccessError;
        } else if (adminLogsLoading) {
          statusEl.className = 'm-4 rounded-xl border border-cyan-400/20 bg-cyan-400/5 p-4 text-sm text-cyan-100';
          statusEl.textContent = 'Loading activity logs…';
        } else if (adminLogFetchInitialized) {
          statusEl.className = 'm-4 rounded-xl border border-emerald-400/20 bg-emerald-400/5 p-3 text-xs text-emerald-100';
          const usersSeen = new Set(activityLogs.map(log => log.uid).filter(Boolean)).size;
          statusEl.textContent = `Loaded ${activityLogs.length} log entries from ${usersSeen} account(s). Use “Load older logs” to continue through the history. This list is refreshed on demand to reduce reads.`;
        } else {
          statusEl.className = 'hidden m-4 rounded-xl border p-4 text-sm leading-relaxed';
          statusEl.textContent = '';
        }
      }

      const searchTerm = String(searchEl?.value || '').trim().toLowerCase();
      const filteredLogs = activityLogs.filter(log => {
        if (!searchTerm) return true;
        const haystack = [log.displayName, log.uid, log.action, log.targetName, log.details, log.email].filter(Boolean).join(' ').toLowerCase();
        return haystack.includes(searchTerm);
      });
      if (countEl) countEl.textContent = searchTerm ? `${filteredLogs.length} match(es) in ${activityLogs.length} loaded log(s)` : `${activityLogs.length} loaded log(s)`;
      if (pageStatusEl) pageStatusEl.textContent = adminLogsAccessError ? 'Logs unavailable until Firebase admin access is configured.' : adminLogsLoading ? 'Loading…' : adminLogHasMore ? 'More history is available.' : (adminLogFetchInitialized ? 'End of available activity history.' : 'Open this tab to load logs.');
      if (moreBtn) {
        moreBtn.disabled = adminLogsLoading || !adminLogHasMore || !!adminLogsAccessError;
        moreBtn.classList.toggle('opacity-40', moreBtn.disabled);
        moreBtn.classList.toggle('cursor-not-allowed', moreBtn.disabled);
        moreBtn.textContent = adminLogsLoading ? 'Loading…' : (adminLogHasMore ? 'Load older logs' : 'No older logs');
      }

      if (adminLogsAccessError) {
        logsList.innerHTML = `<tr><td colspan="4" class="p-6 text-center text-slate-400">Global activity logs could not be loaded. See the message above.</td></tr>`;
        return;
      }
      if (filteredLogs.length === 0) {
        logsList.innerHTML = `<tr><td colspan="4" class="p-6 text-center text-slate-500">${adminLogFetchInitialized ? 'No logs match this search.' : 'Open the Logs tab to load activity.'}</td></tr>`;
        return;
      }

      logsList.innerHTML = filteredLogs.map(log => {
        const timestamp = nexusActivityTimestamp(log.timestamp);
        const date = timestamp > 0 ? new Date(timestamp).toLocaleString() : 'Date not recorded';
        let actionColor = 'text-slate-500';
        if (log.action === 'UPLOAD') actionColor = 'text-indigo-500';
        if (log.action === 'DELETE') actionColor = 'text-red-500';
        if (log.action === 'EDIT') actionColor = 'text-amber-500';
        if (log.action === 'INSTALL') actionColor = 'text-emerald-500';
        if (log.action === 'MODERATION') actionColor = 'text-purple-500';
        if (log.action === 'ACCOUNT') actionColor = 'text-blue-500';
        if (log.action === 'COMMUNICATION') actionColor = 'text-pink-500';
        if (log.action === 'PURCHASE') actionColor = 'text-yellow-500';
        if (log.action === 'SECURITY_ALERT') actionColor = 'text-red-600 bg-red-100 border border-red-500 font-black px-2 py-0.5 rounded dark:text-red-400 dark:bg-red-900/50';
        return `
        <tr class="hover:bg-slate-50 dark:bg-slate-800/20 transition-colors">
          <td class="p-4 text-sm text-slate-500 dark:text-slate-400 whitespace-nowrap">${date}</td>
          <td class="p-4">
            <div class="font-bold text-slate-900 dark:text-white text-sm">${sanitizeHTML(log.displayName) || 'Unknown'}</div>
            <div class="text-[10px] font-mono text-slate-400">${sanitizeHTML(log.uid || 'no-uid')}</div>
          </td>
          <td class="p-4"><span class="font-bold text-xs uppercase tracking-wider ${actionColor}">${sanitizeHTML(log.action || 'UNKNOWN')}</span></td>
          <td class="p-4"><div class="font-bold text-sm text-slate-700 dark:text-slate-200">${sanitizeHTML(log.targetName || '')}</div><div class="text-xs text-slate-500">${sanitizeHTML(log.details || '')}</div></td>
        </tr>`;
      }).join('');
    };

    window.renderAdminDevs = () => {
      const reqContainer = document.getElementById('admin-dev-requests');
      if (devRequests.length === 0) {
        reqContainer.innerHTML = `<div class="text-slate-500 text-sm border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50 dark:bg-slate-800/20">No pending requests.</div>`;
      } else {
        reqContainer.innerHTML = devRequests.map(req => {
          const isPaidReq = req.type === 'paid_upgrade';
          return `
          <div class="border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50 dark:bg-slate-800/20 flex items-center justify-between transition-colors hover:border-indigo-300 dark:hover:border-indigo-800">
            <div class="min-w-0 pr-4">
              <div class="font-bold text-slate-900 dark:text-white flex items-center gap-2 truncate">
                 ${sanitizeHTML(req.username)} 
                 ${isPaidReq ? `<span class="bg-yellow-100 text-yellow-600 dark:bg-yellow-900/30 dark:text-yellow-400 text-[10px] px-2 py-0.5 rounded uppercase tracking-wider font-bold flex-shrink-0"><i class="ph-fill ph-coin"></i> Paid App Access</span>` : ''}
              </div>
              <div class="text-[10px] font-mono text-slate-500 truncate">${req.email || req.uid}</div>
            </div>
            <div class="flex gap-2 flex-shrink-0">
              <button data-click="${isPaidReq ? 'adminApprovePaidDev' : 'adminApproveDev'}" data-arg="${req.id}" data-arg2="${req.uid}" class="bg-emerald-100 text-emerald-600 hover:bg-emerald-200 dark:bg-emerald-900/30 dark:text-emerald-400 p-2 rounded-lg transition-colors" title="Approve Request"><i class="ph-bold ph-check"></i></button>
              <button data-click="adminRejectDev" data-arg="${req.id}" class="bg-red-100 text-red-600 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400 p-2 rounded-lg transition-colors" title="Reject Request"><i class="ph-bold ph-x"></i></button>
            </div>
          </div>
          `;
        }).join('');
      }

      const allowedContainer = document.getElementById('admin-allowed-devs');
      if (allowedDevs.length === 0) {
        allowedContainer.innerHTML = `<div class="text-slate-500 text-sm border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50 dark:bg-slate-800/20">No explicitly allowed user IDs.</div>`;
      } else {
        allowedContainer.innerHTML = allowedDevs.map(dev => {
          const u = systemUsers.find(user => user.uid === dev.id);
          const displayName = u ? (u.customDisplayName || u.displayName || 'Unknown') : 'Unknown User';
          const displayEmail = u && u.email ? u.email : dev.id;
          
          return `
          <div class="border border-slate-200 dark:border-slate-800 rounded-xl p-3 bg-white dark:bg-slate-900 flex items-center justify-between group">
            <div class="flex items-center gap-3 min-w-0">
              <div class="truncate">
                <div class="font-bold text-slate-900 dark:text-white text-sm">${sanitizeHTML(displayName)} ${dev.canPublishPaid ? `<i class="ph-fill ph-coin text-yellow-500 inline-block ml-1" title="Can Publish Paid Apps"></i>` : ''}</div>
                <div class="text-[10px] font-mono text-slate-500 truncate">${sanitizeHTML(displayEmail)}</div>
              </div>
            </div>
            <button data-click="adminRemoveDevUid" data-arg="${dev.id}" class="text-slate-300 hover:text-red-500 dark:text-slate-600 dark:hover:text-red-400 p-2 transition-colors opacity-0 group-hover:opacity-100 flex-shrink-0" title="Revoke Access"><i class="ph-bold ph-trash"></i></button>
          </div>
        `}).join('');
      }
    };

    window.adminApproveDev = async (reqId, targetUid) => {
      try {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'allowed_devs', targetUid), { canPublishPaid: false, addedAt: Date.now() });
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'developer_requests', reqId));
        showToast('Approved', `User ${targetUid} is now a developer.`, 'ph-check-circle', 'emerald');
        logActivity('MODERATION', 'Developer Approved', `Approved standard dev access for ${targetUid}`);
      } catch(e) { console.error(e); }
    };

    window.adminApprovePaidDev = async (reqId, targetUid) => {
      try {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'allowed_devs', targetUid), { canPublishPaid: true, addedAt: Date.now() });
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'developer_requests', reqId));
        showToast('Approved', `User ${targetUid} can now publish paid apps.`, 'ph-coin', 'yellow');
        logActivity('MODERATION', 'Paid Developer Approved', `Approved paid app publishing access for ${targetUid}`);
      } catch(e) { console.error(e); }
    };
    
    window.adminRejectDev = async (reqId) => {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'developer_requests', reqId));
        showToast('Rejected', 'Developer request removed.', 'ph-x-circle', 'slate');
      } catch(e) { console.error(e); }
    };

    window.adminAddDevUid = async (e) => {
      e.preventDefault();
      const input = document.getElementById('admin-new-dev-uid');
      const inputVal = input.value.trim();
      if (!inputVal) return;
      
      let targetUid = inputVal;
      let targetName = inputVal;

      // Check if input looks like an email and fetch corresponding user
      if (inputVal.includes('@')) {
         const foundUser = systemUsers.find(u => u.email && u.email.toLowerCase() === inputVal.toLowerCase());
         if (foundUser) {
            targetUid = foundUser.uid;
            targetName = foundUser.customDisplayName || foundUser.displayName || foundUser.email;
         } else {
            showModal('User Not Found', `Could not find a registered account with the email: ${inputVal}`);
            return;
         }
      }

      try {
        await setDoc(doc(db, 'artifacts', appId, 'public', 'data', 'allowed_devs', targetUid), { canPublishPaid: true, addedAt: Date.now() });
        input.value = '';
        showToast('Developer Added', `${targetName} can now publish apps.`, 'ph-check-circle', 'emerald');
        logActivity('MODERATION', 'Developer Added', `Manually added dev ${targetName} (${targetUid})`);
      } catch(err) { console.error(err); }
    };

    window.adminRemoveDevUid = async (targetUid) => {
      try {
        await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'allowed_devs', targetUid));
        showToast('Removed', `User ${targetUid} removed from allowed developers.`, 'ph-trash', 'red');
        logActivity('MODERATION', 'Developer Removed', `Removed dev access for ${targetUid}`);
      } catch(err) { console.error(err); }
    };

    window.adminDeleteApp = async (targetAppId) => {
      window.isFromAdmin = true;
      deleteApp(targetAppId);
    };

    window.adminToggleVerify = async (targetAppId) => {
      const app = window.apps.find(a => a.id === targetAppId);
      if (!app) return;
      try {
        const newState = !app.isVerified;
        await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', targetAppId), {
          isVerified: newState
        });
        logActivity('MODERATION', 'App Verification', `${newState ? 'Verified' : 'Removed verification from'} ${app.title}`);
      } catch(e) { console.error(e); }
    };

    window.adminFlagApp = (targetAppId) => {
      const app = window.apps.find(a => a.id === targetAppId);
      if (!app) return;
      if (app.isBroken) {
        updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', targetAppId), {
          isBroken: false,
          brokenReason: null
        });
        return;
      }
      showPromptModal(
        `Flag ${app.title}`,
        `This will place a warning banner on the app's details page.`,
        `Reason (e.g., Servers down for maintenance)`,
        `Flag App`,
        `bg-amber-500 hover:bg-amber-600 shadow-amber-500/30`,
        async (val, modalId) => {
          if (!val) { document.getElementById(modalId).remove(); return; }
          try {
            await updateDoc(doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', targetAppId), {
              isBroken: true,
              brokenReason: val
            });
            logActivity('MODERATION', 'Flagged App', `Flagged ${app.title} as unavailable: ${val}`);
            document.getElementById(modalId).remove();
          } catch(e) { console.error(e); document.getElementById(`confirm-btn-${modalId}`).innerHTML = 'Error'; }
        }
      );
    };

    window.adminMessageUser = (uid, username) => {
      showPromptModal(
        `Message ${username}`,
        `Send a direct notification to this user's inbox.`,
        `Type message here...`,
        `Send Message`,
        `bg-pink-600 hover:bg-pink-500 shadow-pink-500/30`,
        async (val, modalId) => {
          if (!val) { document.getElementById(modalId).remove(); return; }
          try {
            await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'user_messages'), {
              recipientId: uid,
              text: val,
              timestamp: Date.now(),
              read: false,
              sender: currentUser.customDisplayName || 'Admin',
              senderId: currentUser.uid
            });
            logActivity('MODERATION', 'Sent Message', `Messaged user ${uid}`);
            document.getElementById(modalId).remove();
          } catch(e) { console.error(e); document.getElementById(`confirm-btn-${modalId}`).innerHTML = 'Error'; }
        }
      );
    };
