'use strict';
// Boot helpers shared by every split script.
window.nexusOnReady = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn, { once: true }) : fn());
window.nexusOnLoad = (fn) => (document.readyState === 'complete' ? fn() : window.addEventListener('load', fn, { once: true }));
    // Security Enhancements: Robust HTML Sanitization (replaces escapeQuotes)
    const sanitizeHTML = (str) => {
        if (typeof str !== 'string') return '';
        return str.replace(/&/g, '&amp;')
                  .replace(/</g, '&lt;')
                  .replace(/>/g, '&gt;')
                  .replace(/"/g, '&quot;')
                  .replace(/'/g, '&#39;');
    };

    const getAvatarUrl = (userObj) => {
        if (!userObj) return `https://api.dicebear.com/7.x/initials/svg?seed=User&backgroundColor=6366f1`;
        if (userObj.photoURL) return userObj.photoURL;
        const style = userObj.avatarStyle || 'initials';
        const seed = sanitizeHTML(userObj.customDisplayName || userObj.displayName || userObj.username || 'User');
        return `https://api.dicebear.com/7.x/${style}/svg?seed=${seed}&backgroundColor=6366f1,8b5cf6,ec4899`;
    };

    // Security Enhancements: Anti-Spam Rate Limiter
    const userRateLimits = {};
    const checkRateLimit = (actionType, cooldownMs = 3000) => {
        const now = Date.now();
        if (userRateLimits[actionType] && now - userRateLimits[actionType] < cooldownMs) {
            showToast('Slow Down', 'Please wait a moment before doing that again.', 'ph-warning-circle', 'amber');
            return false;
        }
        userRateLimits[actionType] = now;
        return true;
    };

    const BANNER_URLS = {
        'default': '',
        'space': 'https://images.unsplash.com/photo-1462331940025-496dfbfc7564?w=1200&q=80',
        'forest': 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1200&q=80',
        'retro': 'https://images.unsplash.com/photo-1550684376-efcbd6e3f031?w=1200&q=80',
        'lava': 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&q=80',
        'ocean': 'https://images.unsplash.com/photo-1518837695005-2083093ee35b?w=1200&q=80',
        'neon': 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=1200&q=80'
    };

    // USER FIREBASE CONFIGURATION
    const myFirebaseConfig = {
      apiKey: ["AIzaSyCj0dXBXU_kE", "lLsrTZBpHYk232hPGO62ho"].join(''),
      authDomain: "app-store-e4605.firebaseapp.com",
      projectId: "app-store-e4605",
      // Copy the exact Realtime Database URL from Firebase Console → Realtime Database.
      // Default shown for newly-created default-region instances; regional instances use a different hostname.
      databaseURL: "https://app-store-e4605-default-rtdb.firebaseio.com",
      storageBucket: "app-store-e4605.firebasestorage.app",
      messagingSenderId: "69260653568",
      appId: "1:69260653568:web:4381084078ddecdffd54e5",
      measurementId: "G-KYY1FTGSQ1"
    };

    let db = null;
    let rtdb = null;
    let auth = null;
    let currentUser = null;
    let currentUserStatus = 'active'; // active, suspended, banned
    // Client-side Admin Console allowlist. This controls the UI only; Firestore
    // rules must independently allow global admin reads/writes.
    const NEXUS_ADMIN_EMAILS = new Set([
      'bexlebeau30@students.cumberlandschools.org',
      'benjamin.lebeau731@gmail.com'
    ]);
    const nexusIsAdminEmail = (email) =>
      NEXUS_ADMIN_EMAILS.has(String(email || '').trim().toLowerCase());
    window.isAuthorizedAdmin = localStorage.getItem('nexus_admin_verified') === 'true'; // Verified admin state
    const appId = typeof window.__app_id !== 'undefined' && window.__app_id ? window.__app_id : (typeof __app_id !== 'undefined' && __app_id ? __app_id : 'default-app-id');
