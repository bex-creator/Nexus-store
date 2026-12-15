'use strict';
    // Theme Management Logic
    const accents = {
      indigo: { 500: '99 102 241', hex: '#6366f1' },
      rose: { 500: '244 63 94', hex: '#ff007f' },
      emerald: { 500: '16 185 129', hex: '#00ff66' },
      amber: { 500: '245 158 11', hex: '#f97316' },
      cyan: { 500: '6 182 212', hex: '#00f2fe' }
    };
    
    const NEXUS_THEME_PREF_KEY = 'nexus_theme_preferences_v2';
    const NEXUS_THEME_MODES = new Set([
      'dark','retro','sunset','matrix','google','space','oled','light','aurora','ocean','dracula','sakura','forest','ember','midnight','arctic',
      'nebula','synthwave','holographic','toxic','candy','volcano','deepsea','champagne','lavender','monochrome',
      'raincity','starship','underwaterlab','hauntedmanor','cloudkingdom','pixelrealm','library','cybergarden','halloween','christmas'
    ]);
    const nexusReadThemePreferences = () => {
      try {
        const saved = JSON.parse(localStorage.getItem(NEXUS_THEME_PREF_KEY) || '{}');
        return saved && typeof saved === 'object' ? saved : {};
      } catch (_) { return {}; }
    };
    const savedThemePreferences = nexusReadThemePreferences();
    let currentAccent = String(savedThemePreferences.accent || localStorage.getItem('nexus_accent') || 'cyan');
    let currentMode = String(savedThemePreferences.mode || localStorage.getItem('nexus_mode') || 'dark');
    let currentCursor = String(savedThemePreferences.cursor || localStorage.getItem('nexus_cursor') || 'modern');
    if (!NEXUS_THEME_MODES.has(currentMode)) currentMode = 'dark';

    const nexusPersistThemePreferences = (syncCloud = true) => {
      const preferences = { mode: currentMode, accent: currentAccent, cursor: currentCursor, updatedAt: Date.now() };
      let savedLocally = false;
      try {
        localStorage.setItem(NEXUS_THEME_PREF_KEY, JSON.stringify(preferences));
        localStorage.setItem('nexus_mode', currentMode);
        localStorage.setItem('nexus_accent', currentAccent);
        localStorage.setItem('nexus_cursor', currentCursor);
        savedLocally = true;
      } catch (error) {
        console.warn('Could not persist Nexus theme preferences locally:', error);
      }
      if (syncCloud && currentUser && db && appId) {
        const prefsRef = doc(db, 'artifacts', appId, 'users', currentUser.uid, 'preferences', 'general');
        void setDoc(prefsRef, {
          themeMode: currentMode,
          themeAccent: currentAccent,
          themeCursor: currentCursor,
          themeUpdatedAt: Date.now()
        }, { merge: true }).catch(error => console.warn('Could not sync theme preferences to the account:', error));
      }
      return savedLocally;
    };

    window.nexusRestoreThemePreferences = (preferences = {}) => {
      const remoteMode = String(preferences.themeMode || '');
      if (NEXUS_THEME_MODES.has(remoteMode) && (!seasonalThemeWindows[remoteMode] || isSeasonalThemeAvailable(remoteMode))) currentMode = remoteMode;
      if (['cyan','rose','emerald','amber','indigo'].includes(String(preferences.themeAccent || ''))) currentAccent = String(preferences.themeAccent);
      if (['modern','classic','pixel','crosshair'].includes(String(preferences.themeCursor || ''))) currentCursor = String(preferences.themeCursor);
      nexusPersistThemePreferences(!remoteMode && !preferences.themeAccent && !preferences.themeCursor);
      window.applyTheme();
    };

    // Seasonal presets are public 50 days before each holiday. Authorized Store admins
    // receive a short early-access window. Local calendar dates avoid UTC date shifts.
    const seasonalThemeWindows = {
      halloween: {
        startMonth: 8, startDay: 11, // Public release: September 11 (50 days before Oct 31)
        adminStartMonth: 8, adminStartDay: 7, // Admin early access: September 7
        endMonth: 9, endDay: 31 // Ends after October 31
      },
      christmas: {
        startMonth: 10, startDay: 5, // Public release: November 5 (50 days before Dec 25)
        adminStartMonth: 10, adminStartDay: 1, // Admin early access: November 1
        endMonth: 11, endDay: 25 // Ends after December 25
      }
    };

    const isSeasonalThemeAvailable = (mode, date = new Date()) => {
      const season = seasonalThemeWindows[mode];
      if (!season) return true;
      const year = date.getFullYear();
      const today = new Date(year, date.getMonth(), date.getDate()).getTime();
      const publicStart = new Date(year, season.startMonth, season.startDay).getTime();
      const adminStart = new Date(year, season.adminStartMonth, season.adminStartDay).getTime();
      const end = new Date(year, season.endMonth, season.endDay).getTime();
      const publicWindowOpen = today >= publicStart && today <= end;
      // Require both the app's admin verification flag and the authenticated allowlisted account.
      const verifiedAdmin = !!window.isAuthorizedAdmin && !!currentUser && nexusIsAdminEmail(currentUser.email);
      const adminEarlyWindowOpen = verifiedAdmin && today >= adminStart && today <= end;
      return publicWindowOpen || adminEarlyWindowOpen;
    };

    window.nexusSyncSeasonalThemes = () => {
      Object.keys(seasonalThemeWindows).forEach(mode => {
        const button = document.getElementById(`theme-preset-${mode}`);
        if (button) button.style.display = isSeasonalThemeAvailable(mode) ? '' : 'none';
      });
    };

    window.applyTheme = () => {
      // If a saved holiday theme has expired, immediately restore the normal Cyberpunk theme.
      if (seasonalThemeWindows[currentMode] && !isSeasonalThemeAvailable(currentMode)) {
        currentMode = 'dark';
        localStorage.setItem('nexus_mode', 'dark');
      }
      window.nexusSyncSeasonalThemes();
      const root = document.documentElement;
      
      const themeColors = {
        dark: { bg: '#080b11', card: 'rgba(15, 21, 34, 0.85)', border: 'rgba(255, 255, 255, 0.07)', glow: 'rgba(0, 242, 254, 0.25)', text: '#f8fafc', isDark: true, name: 'Cyberpunk' },
        retro: { bg: '#0d001a', card: '#1c0330', border: '#ff007f', glow: 'rgba(255, 0, 127, 0.4)', text: '#ffe6f2', isDark: true, name: 'Retro Arcade 🕹️' },
        sunset: { bg: '#18081f', card: 'rgba(42, 14, 52, 0.85)', border: 'rgba(249, 115, 22, 0.35)', glow: 'rgba(249, 115, 22, 0.35)', text: '#fff7ed', isDark: true, name: 'Vaporwave 🌅' },
        matrix: { bg: '#020d06', card: 'rgba(4, 28, 14, 0.9)', border: 'rgba(0, 255, 102, 0.3)', glow: 'rgba(0, 255, 102, 0.25)', text: '#d1fae5', isDark: true, name: 'Matrix Code 📟' },
        google: { bg: '#202124', card: '#303134', border: '#3c4043', glow: 'rgba(1, 135, 95, 0.25)', text: '#ffffff', isDark: true, name: 'Play Store 🟢' },
        space: { bg: '#030712', card: 'rgba(15, 23, 42, 0.9)', border: 'rgba(99, 102, 241, 0.3)', glow: 'rgba(99, 102, 241, 0.35)', text: '#f1f5f9', isDark: true, name: 'Deep Space 🌌' },
        oled: { bg: '#000000', card: '#09090b', border: '#27272a', glow: 'rgba(56, 189, 248, 0.15)', text: '#ffffff', isDark: true, name: 'Pure OLED 🖤' },
        light: { bg: '#f8fafc', card: '#ffffff', border: '#e2e8f0', glow: 'rgba(2, 132, 199, 0.15)', text: '#0f172a', isDark: false, name: 'Clean Light ☀️' },
        aurora: { bg: '#07111f', card: 'rgba(13, 29, 49, 0.90)', border: 'rgba(45, 212, 191, 0.28)', glow: 'rgba(45, 212, 191, 0.24)', text: '#e6fffb', isDark: true, name: 'Aurora Borealis 🌌' },
        ocean: { bg: '#04121f', card: 'rgba(6, 34, 55, 0.90)', border: 'rgba(56, 189, 248, 0.28)', glow: 'rgba(14, 165, 233, 0.28)', text: '#e0f2fe', isDark: true, name: 'Ocean Depths 🌊' },
        dracula: { bg: '#171321', card: '#282338', border: 'rgba(189, 147, 249, 0.30)', glow: 'rgba(255, 121, 198, 0.22)', text: '#f8f8f2', isDark: true, name: 'Dracula 🧛' },
        sakura: { bg: '#1c101b', card: 'rgba(48, 25, 43, 0.90)', border: 'rgba(244, 114, 182, 0.30)', glow: 'rgba(244, 114, 182, 0.25)', text: '#fff1f7', isDark: true, name: 'Sakura Night 🌸' },
        forest: { bg: '#071711', card: 'rgba(13, 36, 27, 0.90)', border: 'rgba(74, 222, 128, 0.28)', glow: 'rgba(34, 197, 94, 0.22)', text: '#ecfdf5', isDark: true, name: 'Enchanted Forest 🌲' },
        ember: { bg: '#1b1110', card: 'rgba(43, 25, 21, 0.90)', border: 'rgba(251, 146, 60, 0.30)', glow: 'rgba(249, 115, 22, 0.25)', text: '#fff7ed', isDark: true, name: 'Ember Glow 🔥' },
        midnight: { bg: '#081126', card: 'rgba(15, 29, 58, 0.90)', border: 'rgba(129, 140, 248, 0.30)', glow: 'rgba(99, 102, 241, 0.26)', text: '#eef2ff', isDark: true, name: 'Midnight Blue 🌙' },
        arctic: { bg: '#091721', card: 'rgba(17, 40, 54, 0.88)', border: 'rgba(125, 211, 252, 0.28)', glow: 'rgba(103, 232, 249, 0.22)', text: '#ecfeff', isDark: true, name: 'Arctic Glass ❄️' },
        nebula: { bg: '#090b20', card: 'rgba(25, 22, 55, 0.88)', border: 'rgba(192, 132, 252, 0.28)', glow: 'rgba(168, 85, 247, 0.28)', text: '#f5efff', isDark: true, name: 'Cosmic Nebula 🌠' },
        synthwave: { bg: '#130923', card: 'rgba(38, 18, 57, 0.90)', border: 'rgba(244, 114, 182, 0.30)', glow: 'rgba(236, 72, 153, 0.30)', text: '#fff0fb', isDark: true, name: 'Neon Skyline 🌇' },
        holographic: { bg: '#0c1723', card: 'rgba(19, 34, 52, 0.86)', border: 'rgba(103, 232, 249, 0.28)', glow: 'rgba(192, 132, 252, 0.26)', text: '#f2fbff', isDark: true, name: 'Holographic 💎' },
        toxic: { bg: '#07150f', card: 'rgba(12, 34, 23, 0.91)', border: 'rgba(163, 230, 53, 0.28)', glow: 'rgba(132, 204, 22, 0.24)', text: '#f2ffe3', isDark: true, name: 'Toxic Glow ☢️' },
        candy: { bg: '#241126', card: 'rgba(57, 29, 59, 0.88)', border: 'rgba(249, 168, 212, 0.28)', glow: 'rgba(244, 114, 182, 0.28)', text: '#fff3fb', isDark: true, name: 'Candy Pop 🍬' },
        volcano: { bg: '#190b0a', card: 'rgba(48, 22, 18, 0.91)', border: 'rgba(251, 146, 60, 0.28)', glow: 'rgba(234, 88, 12, 0.29)', text: '#fff4ea', isDark: true, name: 'Magma Core 🌋' },
        deepsea: { bg: '#03151f', card: 'rgba(6, 37, 49, 0.90)', border: 'rgba(45, 212, 191, 0.26)', glow: 'rgba(20, 184, 166, 0.25)', text: '#e7fffd', isDark: true, name: 'Abyssal Glow 🪼' },
        champagne: { bg: '#17130c', card: 'rgba(43, 34, 20, 0.91)', border: 'rgba(234, 179, 8, 0.26)', glow: 'rgba(202, 138, 4, 0.24)', text: '#fff9e9', isDark: true, name: 'Champagne 🥂' },
        lavender: { bg: '#171327', card: 'rgba(42, 33, 63, 0.89)', border: 'rgba(196, 181, 253, 0.28)', glow: 'rgba(167, 139, 250, 0.25)', text: '#f7f2ff', isDark: true, name: 'Lavender Dream 🪻' },
        monochrome: { bg: '#101216', card: 'rgba(31, 35, 42, 0.92)', border: 'rgba(203, 213, 225, 0.18)', glow: 'rgba(148, 163, 184, 0.16)', text: '#f1f5f9', isDark: true, name: 'Graphite ⚫' },
        raincity: { bg: '#050b18', card: 'rgba(9, 20, 39, .88)', border: 'rgba(56, 189, 248, .26)', glow: 'rgba(34, 211, 238, .24)', text: '#e8f7ff', isDark: true, name: 'Rainy Cyber City 🌧️' },
        starship: { bg: '#050a16', card: 'rgba(13, 24, 43, .9)', border: 'rgba(125, 211, 252, .24)', glow: 'rgba(56, 189, 248, .22)', text: '#e6f5ff', isDark: true, name: 'Starship Bridge 🚀' },
        underwaterlab: { bg: '#03131f', card: 'rgba(4, 31, 48, .88)', border: 'rgba(94, 234, 212, .25)', glow: 'rgba(45, 212, 191, .22)', text: '#e2fffb', isDark: true, name: 'Underwater Observatory 🫧' },
        hauntedmanor: { bg: '#100b19', card: 'rgba(28, 19, 39, .9)', border: 'rgba(196, 181, 253, .22)', glow: 'rgba(167, 139, 250, .2)', text: '#f1ebff', isDark: true, name: 'Haunted Manor 🕯️' },
        cloudkingdom: { bg: '#172a48', card: 'rgba(28, 52, 81, .76)', border: 'rgba(224, 242, 254, .26)', glow: 'rgba(186, 230, 253, .25)', text: '#f3faff', isDark: true, name: 'Cloud Kingdom ☁️' },
        pixelrealm: { bg: '#10101b', card: 'rgba(30, 31, 51, .94)', border: 'rgba(250, 204, 21, .28)', glow: 'rgba(251, 146, 60, .2)', text: '#fff8e7', isDark: true, name: 'Pixel Realm 🧱' },
        library: { bg: '#17100d', card: 'rgba(43, 29, 21, .91)', border: 'rgba(217, 170, 101, .23)', glow: 'rgba(245, 185, 91, .18)', text: '#fff4df', isDark: true, name: 'Enchanted Library 📚' },
        cybergarden: { bg: '#061511', card: 'rgba(9, 34, 27, .9)', border: 'rgba(74, 222, 128, .25)', glow: 'rgba(45, 212, 191, .2)', text: '#eafff1', isDark: true, name: 'Cyber Garden 🌿' },
        halloween: { bg: '#100b1d', card: 'rgba(32, 20, 48, 0.91)', border: 'rgba(251, 146, 60, 0.24)', glow: 'rgba(249, 115, 22, 0.28)', text: '#fff7ed', isDark: true, name: 'Halloween Night 🎃' },
        christmas: { bg: '#081a13', card: 'rgba(13, 39, 29, 0.91)', border: 'rgba(220, 190, 125, 0.22)', glow: 'rgba(190, 45, 57, 0.24)', text: '#f5f7ef', isDark: true, name: 'Christmas Wonderland 🎄' }
      };

      const t = themeColors[currentMode] || themeColors.dark;

      // Preserve essential layout classes while resetting themes!
      document.body.className = 'transition-colors duration-300 min-h-screen font-sans selection:bg-cyan-500 selection:text-black';
      
      if (currentMode !== 'dark') {
        document.body.classList.add(`theme-${currentMode}`);
      }

      if (t.isDark) {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }

      const activeColor = accents[currentAccent] ? accents[currentAccent].hex : '#00f2fe';
      
      root.style.setProperty('--accent-color', activeColor);
      root.style.setProperty('--bg-color', t.bg);
      root.style.setProperty('--card-bg', t.card);
      root.style.setProperty('--card-border', t.border);
      root.style.setProperty('--glow-color', t.glow);
      root.style.setProperty('--text-main', t.text);
      
      // Update active tab styling
      const activeTabs = document.querySelectorAll('.nav-tab-btn.border-b-2');
      activeTabs.forEach(tab => {
        tab.style.borderColor = activeColor;
        tab.style.color = activeColor;
      });

      // --- DYNAMIC THEMED CURSORS ---
      const colors = accents[currentAccent] || accents.cyan;
      const fillRgb = `rgb(${colors[500].split(' ').join(',')})`;
      const strokeHex = t.isDark ? '#0f172a' : '#ffffff';
      
      let svgDefault = '';
      let svgPointer = '';
      let hotDefault = '2 2';
      let hotPointer = '12 12';

      switch(currentCursor) {
          case 'modern':
          default:
              svgDefault = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><polygon points="2,2 20,8 11,11 8,20" fill="${fillRgb}" stroke="${strokeHex}" stroke-width="1.5"/></svg>`;
              svgPointer = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8" fill="${fillRgb}" opacity="0.3"/><circle cx="12" cy="12" r="4" fill="${fillRgb}" stroke="${strokeHex}" stroke-width="1.5"/></svg>`;
              hotDefault = '2 2';
              hotPointer = '12 12';
              break;
      }

      const curDefaultUrl = `url("data:image/svg+xml;utf8,${encodeURIComponent(svgDefault)}") ${hotDefault}, auto`;
      const curPointerUrl = `url("data:image/svg+xml;utf8,${encodeURIComponent(svgPointer)}") ${hotPointer}, pointer`;

      let cursorStyleEl = document.getElementById('nexus-dynamic-cursors');
      if (!cursorStyleEl) {
          cursorStyleEl = document.createElement('style');
          cursorStyleEl.id = 'nexus-dynamic-cursors';
          document.head.appendChild(cursorStyleEl);
      }
      
      // Inject cursor tracking directly into the CSS DOM
      cursorStyleEl.innerHTML = `
        body, html, .view-section { cursor: ${curDefaultUrl}; }
        a, button, [data-click], [data-submit], select, label, .cursor-pointer { cursor: ${curPointerUrl} !important; }
        input[type="text"], input[type="password"], input[type="email"], input[type="url"], input[type="number"], textarea { cursor: text !important; }
        iframe { cursor: auto; }
      `;
      
      // Persist after applying too, so restored settings and seasonal fallbacks survive a reload.
      nexusPersistThemePreferences(false);
      return t.name;
    };

    window.showThemeModal = () => {
       window.nexusSyncSeasonalThemes();
       document.getElementById('theme-modal').classList.remove('hidden');
       document.getElementById('theme-modal').classList.add('flex');
       
       document.querySelectorAll('.accent-btn').forEach(btn => {
           if(btn.dataset.arg === currentAccent) btn.classList.add('ring-4', 'ring-offset-2', 'ring-offset-slate-100', 'dark:ring-offset-slate-900');
           else btn.classList.remove('ring-4', 'ring-offset-2', 'ring-offset-slate-100', 'dark:ring-offset-slate-900');
       });
       
       document.querySelectorAll('.theme-preset-btn').forEach(btn => {
           if(btn.dataset.arg === currentMode) btn.classList.add('ring-2', 'ring-indigo-500', 'shadow-[0_0_15px_rgba(99,102,241,0.5)]');
           else btn.classList.remove('ring-2', 'ring-indigo-500', 'shadow-[0_0_15px_rgba(99,102,241,0.5)]');
       });
    };

    window.setThemeAccent = (color) => {
      if (!accents[color]) return;
      currentAccent = color;
      nexusPersistThemePreferences(true);
      window.applyTheme();
      window.showThemeModal();
      window.showToast('Accent color updated!', '', 'ph-palette', 'cyan');
    };

    window.setThemeMode = (mode) => {
      if (!NEXUS_THEME_MODES.has(mode)) return;
      if (seasonalThemeWindows[mode] && !isSeasonalThemeAvailable(mode)) {
        window.nexusSyncSeasonalThemes();
        window.showToast('This seasonal theme is not available yet.', 'It will appear during its 50-day holiday window.', 'ph-calendar-star', 'orange');
        return;
      }
      currentMode = mode;
      const locallySaved = nexusPersistThemePreferences(true);
      const themeName = window.applyTheme();
      if (!locallySaved) window.showToast('Theme applied temporarily', 'Browser storage is unavailable, so this choice may not survive a reload.', 'ph-warning-circle', 'amber');
      window.showThemeModal();
      window.showToast(`Switched to ${themeName}`, '', 'ph-palette', 'cyan');
    };

    window.submitCoinRequest = async (amountStr, modalId, e) => {
        if (e) e.preventDefault();
        if (!currentUser) return;
        const amt = parseInt(amountStr);
        if (isNaN(amt) || amt <= 0) return;
        
        try {
            await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'coin_requests'), {
                uid: currentUser.uid,
                username: currentUser.customDisplayName || 'User',
                amount: amt,
                timestamp: Date.now()
            });
            showToast('Request Sent!', `Admins will review your request for ${amt} coins.`, 'ph-coin', 'yellow');
            const modalEl = document.getElementById(modalId);
            if (modalEl) modalEl.remove();
        } catch(err) {
            console.error(err);
            showModal('Error', 'Failed to send coin request.');
        }
    };

    window.forgotPassword = async () => {
        const email = document.getElementById('auth-email').value.trim();
        if (!email) {
            showModal('Email Required', 'Please enter your email address in the field above first to reset your password.');
            return;
        }
        try {
            await sendPasswordResetEmail(auth, email);
            showToast('Reset Link Sent', 'Check your email to reset your password.', 'ph-envelope', 'indigo');
        } catch (err) {
            console.error(err);
            showModal('Error', 'Failed to send password reset email.');
        }
    };
