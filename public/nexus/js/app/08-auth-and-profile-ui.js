'use strict';
    let iconPreviewBase64 = null;
    let screenshotsBase64 = [];
    // Optional creator-selected background and image-derived palette for the public app details page.
    let appPageBackgroundBase64 = null;
    let appPageThemeColors = null;

    const isMidnightHour = () => {
        const hour = new Date().getHours();
        return hour >= 0 && hour < 3;
    };

    const calculateAppPrice = (app) => {
        let basePrice = Number(app.price);
        if (isNaN(basePrice) || basePrice <= 0) return 0;

        if (app.dynamicPricing) {
            const hour = new Date().getHours();
            // Peak traffic hours: 5 PM to 10 PM (17 to 22) -> 1.5x Multiplier
            if (hour >= 17 && hour <= 22) return Math.ceil(basePrice * 1.5);
            // Low traffic hours: 3 AM to 9 AM (3 to 9) -> 0.5x Multiplier
            if (hour >= 3 && hour <= 9) return Math.max(1, Math.ceil(basePrice * 0.5));
        }
        return basePrice;
    };

    // --- ELEMENTS ---
    const views = {
      home: document.getElementById('view-home'),
      details: document.getElementById('view-details'),
      upload: document.getElementById('view-upload'),
      admin: document.getElementById('view-admin'),
      profile: document.getElementById('view-profile'),
      faq: document.getElementById('view-faq'),
      leaderboard: document.getElementById('view-leaderboard'),
      events: document.getElementById('view-events'),
      hub: document.getElementById('view-hub')
    };
    const searchContainer = document.getElementById('search-container');
    const searchInput = document.getElementById('search-input');

    // --- HELPER: AUTH MODAL LOGIC ---
    let authMode = 'login'; // 'login' or 'signup'

    window.toggleAuthMode = () => {
        authMode = authMode === 'login' ? 'signup' : 'login';
        document.getElementById('auth-title').textContent = authMode === 'login' ? 'Welcome Back' : 'Create Account';
        document.getElementById('auth-subtitle').textContent = authMode === 'login' ? 'Sign in to sync your apps and coins.' : 'Join NexusStore today.';
        document.getElementById('auth-submit-btn').textContent = authMode === 'login' ? 'Log In' : 'Sign Up';
        document.getElementById('auth-toggle-btn').textContent = authMode === 'login' ? 'Need an account? Sign up' : 'Already have an account? Log in';
        
        const forgotBtn = document.getElementById('auth-forgot-btn');
        if (forgotBtn) forgotBtn.style.display = authMode === 'login' ? 'block' : 'none';
    };

    window.submitAuth = async (e) => {
        e.preventDefault();
        const email = document.getElementById('auth-email').value.trim();
        const password = document.getElementById('auth-password').value;
        const btn = document.getElementById('auth-submit-btn');

        btn.disabled = true;
        btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i> Please wait...';

        try {
            if (authMode === 'signup') {
                const userCred = await createUserWithEmailAndPassword(auth, email, password);
                await sendEmailVerification(userCred.user);
                await signOut(auth); // Prevent auto-login until verified
                
                showModal('Verification Required', 'Account created successfully! We have sent a verification link to your email address.\n\nYou MUST click the link before you can log in. (Note: Please check your spam/junk folder if you do not see it!)');
                window.toggleAuthMode(); // Switch back to login mode UI
            } else {
                const userCred = await signInWithEmailAndPassword(auth, email, password);
                
                if (!userCred.user.emailVerified) {
                    try { await sendEmailVerification(userCred.user); } catch(e) {}
                    showModal('Email Not Verified', 'You must verify your email before logging in. A new verification link has been sent to your email address.\n\n(Note: Please check your spam/junk folder!)');
                    
                    btn.disabled = false;
                    btn.innerHTML = 'Log In';
                    return; // Stop execution here; onAuthStateChanged handles automatic token revocation
                }
                
                showToast('Welcome Back!', 'Successfully signed in.', 'ph-check-circle', 'emerald');
                document.getElementById('auth-modal').classList.add('hidden');
                document.getElementById('auth-modal').classList.remove('flex');
                document.getElementById('auth-form').reset();
            }
        } catch (err) {
            console.error(err);
            let msg = 'Authentication failed. Please try again.';
            if (err.code === 'auth/email-already-in-use') msg = 'This email is already registered. Please log in instead.';
            if (err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') msg = 'Invalid email or password.';
            if (err.code === 'auth/weak-password') msg = 'Your password must be at least 6 characters.';
            showModal('Error', msg);
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = authMode === 'login' ? 'Log In' : 'Sign Up';
            }
        }
    };

    window.showOnboarding = () => {
      document.getElementById('view-onboarding').classList.remove('hidden');
      document.getElementById('view-onboarding').classList.add('flex');
    };

    let editCustomBannerBase64 = null;
    document.getElementById('custom-banner-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (file) {
        editCustomBannerBase64 = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;
                    
                    // Compress image to fit within Firestore 1MB limits
                    const MAX_WIDTH = 1200;
                    if (width > MAX_WIDTH) {
                        height = Math.round((height * MAX_WIDTH) / width);
                        width = MAX_WIDTH;
                    }
                    
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#0f172a'; // Fill background for transparent PNGs
                    ctx.fillRect(0, 0, width, height);
                    ctx.drawImage(img, 0, 0, width, height);
                    
                    // Convert to high-efficiency JPEG
                    resolve(canvas.toDataURL('image/jpeg', 0.85));
                };
                img.onerror = reject;
                img.src = event.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
        document.getElementById('custom-banner-preview').src = editCustomBannerBase64;
        document.getElementById('custom-banner-preview').classList.remove('hidden');
      }
    });

    document.getElementById('edit-banner-style').addEventListener('change', (e) => {
        const container = document.getElementById('custom-banner-container');
        if (e.target.value === 'custom') {
            container.classList.remove('hidden');
        } else {
            container.classList.add('hidden');
        }
    });

    window.showEditProfile = () => {
       const modal = document.getElementById('edit-profile-modal');
       document.getElementById('edit-username').value = currentUser?.customDisplayName || currentUser?.displayName || '';
       const me = systemUsers.find(u => u.uid === currentUser?.uid) || {};
       document.getElementById('edit-bio').value = me.bio || '';
       
       // Populate Avatars
       const myAvatars = ['initials', ...(me.unlockedAvatars || [])];
       const avatarNames = { 'initials': 'Initials (Default)', 'bottts': 'Robots', 'pixel-art': 'Pixel Art', 'adventurer': 'Adventurer', 'fun-emoji': 'Fun Emoji', 'shapes': 'Shapes', 'micah': 'Micah' };
       document.getElementById('edit-avatar-style').innerHTML = myAvatars.map(a => `<option value="${a}" ${me.avatarStyle === a ? 'selected' : ''}>${avatarNames[a] || a}</option>`).join('');
       
       // Populate Banners
       const myBanners = ['default', ...(me.unlockedBanners || [])];
       if (me.hasCustomBanner) myBanners.push('custom');
       const bannerNames = { 'default': 'No Banner', 'space': 'Deep Space', 'forest': 'Lush Forest', 'retro': 'Synthwave Retro', 'lava': 'Abstract Lava', 'ocean': 'Deep Ocean', 'neon': 'Neon Cyberpunk', 'custom': '🌟 Custom Upload' };
       document.getElementById('edit-banner-style').innerHTML = myBanners.map(b => `<option value="${b}" ${me.bannerStyle === b ? 'selected' : ''}>${bannerNames[b] || b}</option>`).join('');

       // Custom Banner Logic
       if (me.hasCustomBanner) {
           document.getElementById('custom-banner-container').classList.remove('hidden');
           editCustomBannerBase64 = me.customBannerUrl || null;
           if (editCustomBannerBase64) {
               document.getElementById('custom-banner-preview').src = editCustomBannerBase64;
               document.getElementById('custom-banner-preview').classList.remove('hidden');
           }
       } else {
           document.getElementById('custom-banner-container').classList.add('hidden');
       }

       modal.classList.remove('hidden');
       modal.classList.add('flex');
    };

    window.closeProfileModal = () => {
       const modal = document.getElementById('edit-profile-modal');
       if (modal) {
          modal.classList.add('hidden');
          modal.classList.remove('flex');
       }
    };

    window.submitUsername = async (e) => {
      e.preventDefault();
      const usernameInput = document.getElementById('onboarding-username').value.trim();
      
      if (usernameInput.length < 3) return;

      const btn = document.getElementById('onboarding-submit-btn');
      btn.disabled = true;
      btn.innerHTML = '<i class="ph ph-spinner animate-spin text-xl"></i>';

      try {
        const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
        await updateDoc(userRef, {
          username: usernameInput,
          displayName: usernameInput,
          usernameSet: true
        });
        await nexusSyncPublicProfile(currentUser.uid, { ...(systemUsers.find(u => u.uid === currentUser.uid) || {}), username: usernameInput, displayName: usernameInput });

        currentUser.customDisplayName = usernameInput;
        nexusRememberUser({ ...(systemUsers.find(u => u.uid === currentUser.uid) || {}), uid: currentUser.uid, username: usernameInput, displayName: usernameInput, usernameSet: true }, currentUser.uid);
        updateUserProfileUI(currentUser);
        
        logActivity('ACCOUNT', 'Profile Created', `User set name to ${usernameInput}`);
        
        document.getElementById('view-onboarding').classList.add('hidden');
        document.getElementById('view-onboarding').classList.remove('flex');
      } catch (err) {
        console.error("Username save error:", err);
        showModal("Error", "Could not save your username. Please try again.");
        btn.disabled = false;
        btn.innerHTML = `Let's Go <i class="ph-bold ph-arrow-right ml-2 align-middle"></i>`;
      }
    };

    window.submitProfileEdits = async (e) => {
      e.preventDefault();
      const newUsername = document.getElementById('edit-username').value.trim();
      const newBio = document.getElementById('edit-bio').value.trim();
      const newAvatarStyle = document.getElementById('edit-avatar-style').value;
      const newBannerStyle = document.getElementById('edit-banner-style').value;

      const btn = document.getElementById('edit-profile-submit-btn');
      btn.disabled = true;
      btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i> Saving...';

      try {
        const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
        const profileChanges = {
          username: newUsername,
          displayName: newUsername,
          bio: newBio,
          avatarStyle: newAvatarStyle,
          bannerStyle: newBannerStyle,
          ...(newBannerStyle === 'custom' && editCustomBannerBase64 ? { customBannerUrl: editCustomBannerBase64, hasCustomBanner: true } : {})
        };
        await updateDoc(userRef, profileChanges);
        await nexusSyncPublicProfile(currentUser.uid, { ...(systemUsers.find(u => u.uid === currentUser.uid) || {}), ...profileChanges });

        currentUser.customDisplayName = newUsername;
        currentUser.avatarStyle = newAvatarStyle;
        nexusRememberUser({
          ...(systemUsers.find(u => u.uid === currentUser.uid) || {}),
          uid: currentUser.uid, username: newUsername, displayName: newUsername, bio: newBio,
          avatarStyle: newAvatarStyle, bannerStyle: newBannerStyle,
          ...(newBannerStyle === 'custom' && editCustomBannerBase64 ? { customBannerUrl: editCustomBannerBase64 } : {})
        }, currentUser.uid);
        updateUserProfileUI(currentUser);
        logActivity('ACCOUNT', 'Profile Updated', `Updated profile, bio, banner, and avatar`);
        if (currentView === 'profile') renderProfile(currentUser.uid);
      } catch (err) {
        console.error(err);
        let errorMsg = err.message;
        if (errorMsg.includes('payload is too large') || errorMsg.includes('exceeds')) {
            errorMsg = "Your custom banner image is too large! Please try uploading a smaller file.";
        }
        showModal('Error', 'Could not update profile. ' + errorMsg);
      } finally {
        btn.disabled = false;
        btn.innerHTML = 'Save Changes';
      }
    };

    const updateUserProfileUI = (user) => {
      const profileEl = document.getElementById('user-profile');
      if (profileEl) {
        profileEl.classList.remove('hidden');
        profileEl.classList.add('flex');
        
        const displayStr = user.customDisplayName || user.displayName || 'User';
        
        // Grab full user object to ensure we have avatarStyle
        const fullUser = systemUsers.find(u => u.uid === user.uid) || user;
        
        document.getElementById('user-name').textContent = displayStr;
        
        const avatarEl = document.getElementById('user-avatar');
        avatarEl.src = getAvatarUrl(fullUser);
        if (fullUser.isNexusPlus) {
            avatarEl.className = "w-9 h-9 rounded-full object-cover shadow-sm ring-2 ring-offset-2 ring-offset-white dark:ring-offset-slate-950 ring-purple-500 shadow-[0_0_15px_rgba(168,85,247,0.8)]";
        } else {
            avatarEl.className = "w-9 h-9 rounded-full object-cover border-2 border-indigo-500 shadow-sm";
        }
      }
    };

    // --- HELPER: ACTIVITY LOGGING ---
    const logActivity = async (action, targetName, details = "") => {
      if (!currentUser || !db) return;
      try {
        await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'activity_logs'), {
          uid: currentUser.uid,
          displayName: currentUser.customDisplayName || systemUsers.find(user => user.uid === currentUser.uid)?.username || systemUsers.find(user => user.uid === currentUser.uid)?.displayName || currentUser.displayName || 'Anonymous User',
          action: String(action || 'UNKNOWN').slice(0, 64),
          targetName: String(targetName || 'Activity').slice(0, 180),
          details: String(details || '').slice(0, 2000),
          timestamp: Date.now(),
          schemaVersion: 2
        });
      } catch (e) {
        console.error("Activity logging failed", e);
      }
    };

    // --- HELPER: SHOW PROMPT MODAL ---
    const showPromptModal = (title, message, placeholder, confirmText, confirmClass, onConfirm) => {
      const modalId = `modal-${Date.now()}`;
      const modalHtml = `
        <div id="${modalId}" class="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4">
          <div class="bg-white dark:bg-slate-900 rounded-[2rem] p-8 max-w-md w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-zoom-in text-center">
            <h3 class="text-2xl font-black mb-2 text-slate-900 dark:text-white">${title}</h3>
            <p class="text-slate-500 mb-6 font-medium">${message}</p>
            ${placeholder !== null ? `<input type="text" id="prompt-input-${modalId}" placeholder="${placeholder}" class="w-full border-2 rounded-2xl px-5 py-4 mb-6 focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-medium text-lg text-center bg-slate-50 border-slate-200 text-slate-900 placeholder-slate-400 dark:bg-slate-800 dark:border-slate-700 dark:text-white dark:placeholder-slate-500">` : ''}
            <div class="flex gap-4">
              <button data-click="closeModal" data-arg="${modalId}" class="flex-1 px-4 py-3 rounded-xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white transition-colors">Cancel</button>
              <button id="confirm-btn-${modalId}" class="flex-1 px-4 py-3 rounded-xl font-bold ${confirmClass} text-white shadow-lg transition-all">${confirmText}</button>
            </div>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', modalHtml);

      document.getElementById(`confirm-btn-${modalId}`).addEventListener('click', () => {
        const inputEl = document.getElementById(`prompt-input-${modalId}`);
        const val = inputEl ? inputEl.value.trim() : null;
        const btn = document.getElementById(`confirm-btn-${modalId}`);
        btn.disabled = true;
        btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i>';
        onConfirm(val, modalId);
      });
    };

    // --- HELPER: SHOW MODAL ---
    const showModal = (title, message) => {
      // The Publishing Studio can guide the publisher to the field that needs attention.
      // This is optional so unrelated dialogs and the rest of the Store are unaffected.
      try { window.nexusPublishingHandleValidationMessage?.(title, message); } catch (routeError) { console.debug('Publish guidance skipped:', routeError); }
      const modalId = `modal-${Date.now()}`;
      const modalHtml = `
        <div id="${modalId}" class="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4">
          <div class="bg-white dark:bg-slate-900 rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-zoom-in text-center">
            <div class="w-16 h-16 mx-auto bg-amber-100 text-amber-500 dark:bg-amber-900/30 dark:text-amber-400 rounded-2xl flex items-center justify-center mb-4">
              <i class="ph-fill ph-warning-circle text-3xl"></i>
            </div>
            <h3 class="text-2xl font-black mb-2 text-slate-900 dark:text-white">${title}</h3>
            <p class="text-slate-500 mb-8 font-medium">${message}</p>
            <button data-click="closeModal" data-arg="${modalId}" class="w-full px-4 py-3 rounded-xl font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/30 transition-all">Okay</button>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', modalHtml);
    }

    // --- HELPER: SHOW TOAST NOTIFICATION ---
    window.showToast = (title, message = '', icon = 'ph-check-circle', color = 'emerald') => {
      const toastId = `toast-${Date.now()}`;
      const toastHtml = `
        <div id="${toastId}" class="pointer-events-auto flex items-start gap-3 bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 shadow-[0_10px_40px_rgba(0,0,0,0.1)] rounded-2xl p-4 w-80 transform transition-all duration-300 translate-y-10 opacity-0">
          <div class="text-${color}-500 bg-${color}-50 dark:bg-${color}-900/20 p-2 rounded-xl flex-shrink-0">
            <i class="ph-fill ${icon} text-xl"></i>
          </div>
          <div>
            <h4 class="text-sm font-bold text-slate-900 dark:text-white">${title}</h4>
            ${message ? `<p class="text-xs font-medium text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">${message}</p>` : ''}
          </div>
        </div>
      `;
      document.getElementById('toast-container').insertAdjacentHTML('beforeend', toastHtml);
      const toastEl = document.getElementById(toastId);
      
      // Animate in
      requestAnimationFrame(() => {
        toastEl.classList.remove('translate-y-10', 'opacity-0');
      });

      // Remove after 3 seconds
      setTimeout(() => {
        toastEl.classList.add('opacity-0', 'translate-y-2', 'scale-95');
        setTimeout(() => toastEl.remove(), 300);
      }, 3000);
    };

    // --- APP LOGIC ---
    window.handlePublishClick = async () => {
      if (!currentUser) return;
      window.navigate('upload');
    };
