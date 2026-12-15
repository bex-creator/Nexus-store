'use strict';
    // Conservative HTML/JS static scanner.
    // Ordinary browser APIs are findings, not proof of malicious behavior.
    // Only high-confidence exposed credentials or tightly coupled obfuscated execution block publishing.
    const nexusSecurityStripComments = (source) => {
      const text = String(source || '');
      let out = '', quote = '', escaped = false, lineComment = false, blockComment = false, htmlComment = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i], next = text[i + 1] || '';
        if (lineComment) { if (ch === '\n') { out += '\n'; lineComment = false; } continue; }
        if (blockComment) { if (ch === '*' && next === '/') { i++; blockComment = false; } else if (ch === '\n') out += '\n'; continue; }
        if (htmlComment) { if (text.startsWith('-->', i)) { i += 2; htmlComment = false; } else if (ch === '\n') out += '\n'; continue; }
        if (quote) {
          out += ch;
          if (escaped) escaped = false;
          else if (ch === '\\') escaped = true;
          else if (ch === quote) quote = '';
          continue;
        }
        if (ch === '"' || ch === "'" || ch === '`') { quote = ch; out += ch; continue; }
        if (text.startsWith('<!--', i)) { htmlComment = true; i += 3; continue; }
        if (ch === '/' && next === '*') { blockComment = true; i++; continue; }
        if (ch === '/' && next === '/') { lineComment = true; i++; continue; }
        out += ch;
      }
      return out;
    };

    const scanCodeForThreats = (code) => {
      const raw = String(code || '');
      if (!raw.trim()) return { isSus: false, block: false, needsReview: false, findings: [], reason: '' };
      const source = nexusSecurityStripComments(raw);
      const findings = [];
      const seen = new Set();
      const add = (id, severity, title, detail, block = false) => {
        if (seen.has(id)) return;
        seen.add(id); findings.push({ id, severity, title, detail, block });
      };

      // These patterns are strong indicators of actual credentials, not ordinary public web config.
      const secretPatterns = [
        { regex: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----[\s\S]{30,}?-----END (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/i, id: 'private-key', title: 'Private key material detected' },
        { regex: /\bgsk_[A-Za-z0-9_-]{20,}\b/, id: 'groq-key', title: 'Possible Groq secret key detected' },
        { regex: /\bAKIA[0-9A-Z]{16}\b/, id: 'aws-key', title: 'Possible cloud access key detected' },
        { regex: /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{25,}\b|\bgithub_pat_[A-Za-z0-9_]{30,}\b/, id: 'github-token', title: 'Possible source-control access token detected' },
        { regex: /\bxox[baprs]-[A-Za-z0-9-]{20,}\b/, id: 'slack-token', title: 'Possible workspace access token detected' },
        { regex: /\b(?:sk|rk)_live_[A-Za-z0-9]{16,}\b/, id: 'payment-live-key', title: 'Possible live payment secret detected' }
      ];
      for (const p of secretPatterns) if (p.regex.test(raw)) {
        add(p.id, 'critical', p.title, 'A recognizable secret format appears in the submitted source. Remove it and rotate the credential before publishing.', true);
      }

      // Public Firebase web API keys (AIza...) are not treated as secrets by themselves.
      // Dynamic execution alone is common in tooling; the block requires a decoder feeding the execution sink.
      const packedExecution = /(?:\beval\s*\(|\bnew\s+Function\s*\(|\bFunction\s*\()\s*(?:\(|\s)*(?:atob|unescape|decodeURIComponent|String\s*\.\s*fromCharCode|Buffer\s*\.\s*from)\s*\(/i;
      if (packedExecution.test(source)) {
        add('packed-dynamic-execution', 'high', 'Obfuscated dynamic code execution pattern', 'Decoded content appears to be executed dynamically. This combination is more concerning than eval() or base64 decoding on its own.', true);
      }

      // Medium/low confidence findings inform the publisher but never auto-disable an app by themselves.
      const ordinaryPatterns = [
        { regex: /\beval\s*\(/i, id: 'eval', title: 'Dynamic evaluation API', detail: 'eval() can be legitimate but makes code harder to inspect. Prefer structured alternatives when practical.', severity: 'medium' },
        { regex: /\bnew\s+Function\s*\(|\bFunction\s*\(/i, id: 'function-constructor', title: 'Dynamic function construction', detail: 'Function construction is not automatically malicious, but review where its input comes from.', severity: 'medium' },
        { regex: /\bdocument\s*\.\s*cookie\b/i, id: 'cookie-access', title: 'Cookie access', detail: 'Cookie access can be legitimate; check that sensitive values are not sent to unrelated services.', severity: 'medium' },
        { regex: /\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket)\b/i, id: 'network-api', title: 'Network request capability', detail: 'Network requests are normal for web apps. Review their destinations and what data is sent.', severity: 'info' },
        { regex: /\b(?:localStorage|sessionStorage)\s*\./i, id: 'browser-storage', title: 'Browser storage access', detail: 'Local/session storage is common. Avoid storing secrets and disclose any personal data handling.', severity: 'info' },
        { regex: /\bwindow\s*\.\s*(?:parent|top|opener)\b/i, id: 'window-relationships', title: 'Window relationship access', detail: 'This can be used for normal iframe communication. Check that messages and origins are validated.', severity: 'info' },
        { regex: /\bdocument\s*\.\s*write\s*\(/i, id: 'document-write', title: 'document.write() usage', detail: 'document.write() is sometimes used in older apps, but can affect loading behavior and is worth reviewing.', severity: 'info' },
        { regex: /\bjavascript\s*:/i, id: 'javascript-uri', title: 'JavaScript URL pattern', detail: 'Review the exact link or attribute context; this string alone does not prove malicious behavior.', severity: 'medium' }
      ];
      for (const p of ordinaryPatterns) if (p.regex.test(source)) add(p.id, p.severity, p.title, p.detail, false);

      const touchesCredentialInput = /type\s*=\s*["']password["']|\b(?:password|passwd|secret)\b.{0,80}(?:\.value|value\s*=)|\.value.{0,80}\b(?:password|passwd|secret)\b/i.test(source);
      const readsSensitiveStore = /document\s*\.\s*cookie|localStorage\s*\.\s*(?:getItem|password|token)|sessionStorage\s*\.\s*(?:getItem|password|token)/i.test(source);
      const makesNetworkCall = /\b(?:fetch|XMLHttpRequest|sendBeacon|WebSocket)\b/i.test(source);
      if ((touchesCredentialInput || readsSensitiveStore) && makesNetworkCall) {
        add('sensitive-data-with-network', 'medium', 'Review sensitive-data and network flows', 'The source includes both a sensitive-input/storage pattern and network capability. A static scan cannot prove data flow; confirm that only intended data is transmitted to expected destinations.', false);
      }

      // Third-party HTTPS scripts are common and are not blocked just because they are external.
      const insecureScript = /<script\b[^>]*\bsrc\s*=\s*["']http:\/\//i.test(source);
      if (insecureScript) add('http-script', 'medium', 'Script loaded over HTTP', 'An external script URL uses unencrypted HTTP. Prefer HTTPS to reduce tampering risk.', false);

      const blocking = findings.filter(f => f.block);
      const needsReview = findings.some(f => f.severity !== 'info');
      return {
        isSus: blocking.length > 0, // Backward-compatible field: only high-confidence blocking findings set this true.
        block: blocking.length > 0,
        needsReview,
        reason: blocking[0]?.title || findings[0]?.title || '',
        findings: findings.slice(0, 8)
      };
    };

    // Wrap in try/catch so a failing config won't stop default apps from rendering
    try {
      const firebaseConfig = myFirebaseConfig;

      if (Object.keys(firebaseConfig).length > 0) {
        const app = initializeApp(firebaseConfig);
        auth = getAuth(app);
        db = getFirestore(app);
        try { rtdb = getDatabase(app, firebaseConfig.databaseURL); }
        catch (rtdbInitError) { console.warn('Nexus Studio Realtime Database is not configured yet:', rtdbInitError); rtdb = null; }

        // SETUP PUBLIC LISTENERS
        const setupPublicListeners = () => {
            if (publicListenersAttached) return;
            publicListenersAttached = true;

            // Keep the public app catalogue live while the Store is open. This makes
            // published releases and listing edits appear on other devices immediately,
            // rather than waiting for the one-minute cache TTL or a tab-focus refresh.
            const publicAppsRef = collection(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps');
            publicUnsubs.push(onSnapshot(publicAppsRef, { includeMetadataChanges: true }, (snapshot) => {
              const isServerSnapshot = !snapshot.metadata?.fromCache;
              nexusApplyCatalogueSnapshot(snapshot, isServerSnapshot);
              if (isServerSnapshot) localStorage.setItem(NEXUS_CATALOGUE_LAST_FETCH_KEY, String(Date.now()));
            }, (error) => {
              console.warn('Live public app catalogue listener failed; trying a one-shot refresh:', error);
              void nexusRefreshPublicCatalogue(true);
            }));

            // Current user's profile only; the full directory is fetched only by authorized admin tools or targeted lookup.
            if (currentUser) {
              const ownUserRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
              publicUnsubs.push(onSnapshot(ownUserRef, (snapshot) => {
                if (!snapshot.exists()) return;
                const data = nexusRememberUser(snapshot.data(), snapshot.id);
                if (!snapshot.metadata?.fromCache) void nexusSyncPublicProfile(snapshot.id, data);
                window.NEXUS_ACTIVE_AI_KEY = String(data.customApiKey || '').trim();
                handleUserStatus(data.status || 'active');
                const balContainer = document.getElementById('coin-balance-container');
                const balText = document.getElementById('coin-balance-text');
                if (balContainer && balText) {
                  balContainer.classList.remove('hidden'); balContainer.classList.add('flex');
                  balText.textContent = Math.max(0, Number(data.balance) || 0);
                }
                if (data.username || data.displayName) currentUser.customDisplayName = data.username || data.displayName;
                updateUserProfileUI(currentUser);
                if (currentView === 'home') renderHome();
                if (currentView === 'profile' && selectedAppId) renderProfile(selectedAppId);
                window.nexusOsRefreshDesktopWidgets?.();
              }, (error) => console.warn('Firestore current-user profile error:', error)));
            }

            // Allowed Devs
            publicUnsubs.push(onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'allowed_devs')), (snapshot) => {
               allowedDevs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })); // using doc.id which is UID
               if (currentView === 'admin') renderAdminDevs();
            }, (error) => console.warn("Firestore allowed devs error:", error)));

            // Developer requests are loaded only while the authorized admin console is open.

            // Ordinary users receive only their own activity history. Admins load all logs only in the admin console.
            if (currentUser) {
              publicUnsubs.push(onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'activity_logs'), where('uid', '==', currentUser.uid)), (snapshot) => {
                if (!(window.isAuthorizedAdmin && currentView === 'admin')) {
                  activityLogs = snapshot.docs.map(logDoc => ({ id: logDoc.id, ...logDoc.data() }));
                  activityLogs.sort((a, b) => nexusActivityTimestamp(b.timestamp) - nexusActivityTimestamp(a.timestamp));
                }
                if (document.getElementById('nexus-os-window-wallet')) window.nexusOsRenderWallet?.();
              }, (error) => console.warn('Firestore current-user activity error:', error)));
            }

            // News Banners
            publicUnsubs.push(onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'news')), (snapshot) => {
              nexusServerSnapshotReady.add('news');
              newsItems = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
              void nexusWriteOfflineSnapshot('news', newsItems);
              newsItems.sort((a, b) => b.timestamp - a.timestamp);
              
              if (isNewsPanelOpen) renderNewsFeed();
              if (currentView === 'admin') renderAdminNews();
            }, (error) => console.warn("Firestore news error:", error)));

            // Direct messages: query only messages addressed to this user, never the whole messages collection.
            if (currentUser) {
              publicUnsubs.push(onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'user_messages'), where('recipientId', '==', currentUser.uid)), (snapshot) => {
                userMessages = snapshot.docs.map(messageDoc => ({ id: messageDoc.id, ...messageDoc.data() }))
                  .sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
                updateInboxBookmark();
                if (isInboxOpen) renderInboxFeed();
              }, (error) => console.warn('Firestore recipient messages error:', error)));
            }

            // Reviews are loaded on demand per selected app; home cards use rating/count metadata on the app listing.

            // Admin Feedback

            // Coin requests are loaded only while the authorized admin console is open.

            // Promoted Ads
            publicUnsubs.push(onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'promoted_ads')), (snapshot) => {
              nexusServerSnapshotReady.add('promoted_ads');
              promotedAds = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
              void nexusWriteOfflineSnapshot('promoted_ads', promotedAds);
              promotedAds.sort((a, b) => {
                const at = typeof a.timestamp === 'number' ? a.timestamp : (a.timestamp?.toMillis?.() || Date.parse(a.timestamp || '') || 0);
                const bt = typeof b.timestamp === 'number' ? b.timestamp : (b.timestamp?.toMillis?.() || Date.parse(b.timestamp || '') || 0);
                return bt - at;
              });
              if (currentView === 'home') renderHome();
              if (currentView === 'admin' && !document.getElementById('admin-tab-ads')?.classList.contains('hidden')) window.renderAdminPromotedAds?.();
            }, (error) => console.warn("Firestore ads error:", error)));
        };

        // Admin collections are never read for ordinary visitors. Subscribe only while an authorized admin is in the admin console.
        let nexusAdminListenersAttached = false;
        let nexusAdminUnsubs = [];
        window.nexusSetupAdminListeners = () => {
          if (!db || !currentUser || !window.isAuthorizedAdmin || nexusAdminListenersAttached) return;
          nexusAdminListenersAttached = true;
          const usersRef = collection(db, 'artifacts', appId, 'public', 'data', 'users');
          nexusAdminUnsubs.push(onSnapshot(query(usersRef), (snapshot) => {
            systemUsers = snapshot.docs.map(userDoc => ({ id: userDoc.id, uid: userDoc.id, ...userDoc.data() }));
            if (currentView === 'admin') renderAdminUsers();
            if (currentView === 'admin') renderAdminDevs();
          }, error => console.warn('Firestore admin users error:', error)));
          nexusAdminUnsubs.push(onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'developer_requests')), (snapshot) => {
            devRequests = snapshot.docs.map(requestDoc => ({ id: requestDoc.id, ...requestDoc.data() }));
            if (currentView === 'admin') renderAdminDevs();
          }, error => console.warn('Firestore admin developer requests error:', error)));
          // Activity logs use explicit paginated getDocs requests when the Logs tab is opened.
          // This avoids downloading every log just by opening the Admin Console.
          nexusAdminUnsubs.push(onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'feedback')), (snapshot) => {
            feedbackItems = snapshot.docs.map(feedbackDoc => ({ id: feedbackDoc.id, ...feedbackDoc.data() }));
            feedbackItems.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
            if (currentView === 'admin') renderAdminFeedback();
          }, error => console.warn('Firestore admin feedback error:', error)));
          nexusAdminUnsubs.push(onSnapshot(query(collection(db, 'artifacts', appId, 'public', 'data', 'coin_requests')), (snapshot) => {
            coinRequests = snapshot.docs.map(requestDoc => ({ id: requestDoc.id, ...requestDoc.data() }));
            coinRequests.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
            if (currentView === 'admin') renderAdminCoins();
          }, error => console.warn('Firestore admin coin requests error:', error)));
        };
        window.nexusStopAdminListeners = () => {
          nexusAdminUnsubs.forEach(unsubscribe => { try { unsubscribe(); } catch (_) {} });
          nexusAdminUnsubs = [];
          nexusAdminListenersAttached = false;
          // Keep only the signed-in user's profile in the ordinary session after leaving admin.
          if (currentUser) systemUsers = systemUsers.filter(user => user.uid === currentUser.uid);
          else systemUsers = [];
          activityLogs = currentUser ? activityLogs.filter(log => log.uid === currentUser.uid) : [];
          adminLogDocuments = [];
          adminLogCursor = null;
          adminLogHasMore = true;
          adminLogFetchInitialized = false;
          adminLogsAccessError = '';
          adminLogsLoading = false;
          devRequests = []; coinRequests = []; feedbackItems = [];
        };

        let hasInitializedAuth = false;

        onAuthStateChanged(auth, async (user) => {
          // FORCE LOGOUT ALL USERS ONCE TO ENFORCE NEW EMAIL AUTH SYSTEM
          if (!localStorage.getItem('nexus_auth_migrated_v2')) {
              localStorage.setItem('nexus_auth_migrated_v2', 'true');
              if (user) {
                  await signOut(auth);
                  return;
              }
          }

          // Block unverified email users from entering the app
          if (user && !user.isAnonymous && !user.emailVerified) {
              await signOut(auth);
              return;
          }

          // One-time initialization check to display the Auth Modal if no user is saved
          if (!hasInitializedAuth) {
              hasInitializedAuth = true;
              if (!user) {
                  // Show auth modal for new unauthenticated visitors
                  document.getElementById('auth-modal').classList.remove('hidden');
                  document.getElementById('auth-modal').classList.add('flex');
                  return;
              }
          }

          currentUser = user;
          if (!user) window.NEXUS_ACTIVE_AI_KEY = '';
          const balContainer = document.getElementById('coin-balance-container');
          const profileEl = document.getElementById('user-profile');

          if (!user) {
              nexusStopViewedProfile();
              if (balContainer) { balContainer.classList.add('hidden'); balContainer.classList.remove('flex'); }
              if (profileEl) { profileEl.classList.add('hidden'); profileEl.classList.remove('flex'); }
              
              window.isAuthorizedAdmin = false;
              
              publicUnsubs.forEach(unsub => unsub());
              publicUnsubs = [];
              publicListenersAttached = false;
              window.nexusStopAdminListeners?.();
              
              privateUnsubs.forEach(unsub => unsub());
              privateUnsubs = [];
              myFavorites.clear();
              userMessages = [];
              updateInboxBookmark();

              // Prompt sign in again
              document.getElementById('auth-modal').classList.remove('hidden');
              document.getElementById('auth-modal').classList.add('flex');
              return;
          }

          // User is Authenticated
          if (profileEl) { profileEl.classList.remove('hidden'); profileEl.classList.add('flex'); }

          if (localStorage.getItem('nexus_admin_verified') === 'true' && user && nexusIsAdminEmail(user.email)) {
              window.isAuthorizedAdmin = true;
          } else {
              window.isAuthorizedAdmin = false;
              localStorage.removeItem('nexus_admin_verified');
          }
          // Admin early-access presets may become available (or unavailable) after sign-in.
          window.nexusSyncSeasonalThemes?.();

          // Start listeners for authenticated users
          setupPublicListeners();

          // Manage User Document for moderation and Username logic
          const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', user.uid);
          const userSnap = await getDoc(userRef);
          
          if (!userSnap.exists()) {
            window.NEXUS_ACTIVE_AI_KEY = '';
            const initialUserData = {
              uid: user.uid,
              username: '',
              displayName: '',
              bio: '',
              email: user.email || '',
              isAnonymous: user.isAnonymous || false,
              usernameSet: false,
              status: 'active',
              role: 'user',
              balance: 500,
              isVIP: false,
              isNexusPlus: false,
              nexusPlusExpiry: null,
              lastDailyClaim: 0,
              purchasedApps: [],
              following: [],
              joinedAt: Date.now()
            };
            await setDoc(userRef, initialUserData);
            nexusRememberUser(initialUserData, user.uid);
            void nexusSyncPublicProfile(user.uid, initialUserData);
            handleUserStatus('active');
            
            // Show initial coin balance
            const balContainer = document.getElementById('coin-balance-container');
            const balText = document.getElementById('coin-balance-text');
            if (balContainer) { balContainer.classList.remove('hidden'); balContainer.classList.add('flex'); }
            if (balText) { balText.textContent = '500'; }

            showOnboarding();
          } else {
            const userData = userSnap.data();
            nexusRememberUser(userData, user.uid);
            if (!userSnap.metadata?.fromCache) void nexusSyncPublicProfile(user.uid, userData);
            currentUser.customDisplayName = userData.username || userData.displayName || currentUser.displayName || '';
            window.NEXUS_ACTIVE_AI_KEY = String(userData.customApiKey || '').trim();
            handleUserStatus(userData.status || 'active');

            // Show loaded coin balance immediately
            const balContainer = document.getElementById('coin-balance-container');
            const balText = document.getElementById('coin-balance-text');
            if (balContainer && balText) {
                balContainer.classList.remove('hidden');
                balContainer.classList.add('flex');
                let displayBal = userData.balance;
                if (isNaN(displayBal) || displayBal === undefined) displayBal = 0;
                balText.textContent = displayBal;
            }

            if (!userData.usernameSet) {
              showOnboarding();
            } else {
              currentUser.customDisplayName = userData.username || userData.displayName;
              updateUserProfileUI(currentUser);
            }
            
            // Check Nexus+ Expiry
            if (userData.isNexusPlus && userData.nexusPlusExpiry && Date.now() > userData.nexusPlusExpiry) {
                await updateDoc(userRef, { isNexusPlus: false, nexusPlusExpiry: null });
                userData.isNexusPlus = false;
                showToast('Nexus+ Expired', 'Your Nexus+ subscription has ended.', 'ph-star-half', 'slate');
            }

            // Backfill email and guest status for existing users
            const updates = {};
            if (!userData.email && user.email) updates.email = user.email;
            if (userData.isAnonymous === undefined) updates.isAnonymous = user.isAnonymous || false;
            
            if (Object.keys(updates).length > 0) {
                await updateDoc(userRef, updates);
            }
          }

          // SETUP PRIVATE LISTENERS
          const favsUnsub = onSnapshot(query(collection(db, 'artifacts', appId, 'users', user.uid, 'favorites')), (snapshot) => {
            myFavorites = new Set(snapshot.docs.map(doc => doc.id));
            if (currentView === 'profile') renderProfile(selectedAppId);
            if (currentView === 'details' && selectedAppId) renderDetails(selectedAppId);
          }, (error) => console.warn("Firestore favorites error:", error));
          privateUnsubs.push(favsUnsub);
          
          // SETUP PREFERENCES & MONTHLY FEEDBACK CHECK
          const userPrefsRef = doc(db, 'artifacts', appId, 'users', user.uid, 'preferences', 'general');
          try {
              const currentMonth = new Date().toISOString().slice(0, 7);
              window._currentFeedbackMonth = currentMonth;
              const localDismissalKey = `nexus_monthly_feedback_dismissed_${currentMonth}`;
              const dismissedLocally = localStorage.getItem(localDismissalKey) === '1';
              // Read general preferences once for both theme restoration and monthly feedback.
              const prefSnap = await getDoc(userPrefsRef);
              const savedPreferences = prefSnap.exists() ? prefSnap.data() : {};
              if (typeof window.nexusRestoreThemePreferences === 'function') {
                  window.nexusRestoreThemePreferences(savedPreferences);
              }
              if (!dismissedLocally && (savedPreferences.lastFeedbackMonth || '') !== currentMonth) {
                  const monthlyModal = document.getElementById('monthly-feedback-modal');
                  if (monthlyModal) {
                      monthlyModal.classList.remove('hidden');
                      monthlyModal.classList.add('flex');
                  }
              }
          } catch(err) { console.error("Preferences and monthly feedback check failed", err); }

          // Trigger re-render of current view to update app visibility and user UI elements
          if (currentView === 'home') renderHome();
          if (currentView === 'hub') window.renderNexusHub();
          if (currentView === 'details' && selectedAppId) renderDetails(selectedAppId);
          // Fetch and cache all app reviews in the background; no app detail page needs to be opened.
          void window.nexusSyncAllReviews?.(false);
        });
      } else {
        console.warn("No Firebase config found. Running Store in offline mode.");
      }
    } catch (e) {
      console.warn("Firebase could not initialize. Running Store in static mode.", e);
    }
