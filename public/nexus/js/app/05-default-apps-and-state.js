'use strict';
    // --- STATE & DATA ---
    const defaultApps = [
      { id: 'nexus-docs', title: 'Nexus Docs', developer: 'Nexus Corporation', category: 'Editor', description: 'Real-time P2P collaborative editor.', rating: '5.0', reviews: '12K', size: '2 MB', price: 0, payloadType: 'code', code: ['<','!DOCTYPE html>\n','<','html>\n','<','head>\n','<','title>Nexus Docs<','/title>\n','<','style>\nbody { font-family: sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; background: #f4f4f6; color: #333; }\n.card { background: white; padding: 40px; border-radius: 20px; box-shadow: 0 10px 30px rgba(0,0,0,0.1); text-align: center; max-width: 500px; }\ntextarea { width: 100%; height: 200px; margin-top: 20px; border-radius: 10px; border: 1px solid #ddd; padding: 15px; outline: none; }\n<','/style>\n','<','/head>\n','<','body>\n','<','div class="card">\n','<','h2>Nexus Docs<','/h2>\n','<','p>Real-time P2P collaboration environment initialized.<','/p>\n','<','textarea placeholder="Start typing..."><','/textarea>\n','<','/div>\n','<','/body>\n','<','/html>'].join(''), icon: null, bgClass: 'bg-gradient-to-br from-slate-400 to-slate-600', iconClass: 'ph-fill ph-file-text', screenshots: [] },
      { id: 'youtube', title: 'YouTube', developer: 'Google LLC', category: 'Video', description: "The world's largest video sharing platform.", rating: '4.9', reviews: '135M', size: 'Link', price: 0, payloadType: 'url', appUrl: 'https://www.youtube.com/', icon: null, bgClass: 'bg-gradient-to-br from-red-500 to-red-700', iconClass: 'ph-fill ph-youtube-logo', screenshots: [] },
      { id: 'google-gemini', title: 'Google Gemini', developer: 'Google LLC', category: 'AI Tool', description: 'Next-generation AI for brainstorming, writing, and analysis.', rating: '4.8', reviews: '8M', size: 'Link', price: 0, payloadType: 'url', appUrl: 'https://gemini.google.com/app', icon: null, bgClass: 'bg-gradient-to-br from-blue-500 to-blue-700', iconClass: 'ph-fill ph-sparkle', screenshots: [] },
      { id: 'focus-flow', title: 'Focus Flow', developer: 'Orean', category: 'Productivity', description: 'A minimal Pomodoro timer and task manager designed to keep you in the zone.', rating: '4.7', reviews: '142K', size: 'Link', price: 0, payloadType: 'url', appUrl: 'https://sites.google.com/students.cumberlandschools.org/focusflow/home', icon: null, bgClass: 'bg-gradient-to-br from-emerald-400 to-emerald-600', iconClass: 'ph-fill ph-timer', screenshots: [] },
      { id: 'chat-space', title: 'Chat Space', developer: 'The dev', category: 'Social', description: 'Minimal social space to chat, hang out, and connect with your friends.', rating: '4.1', reviews: '890K', size: 'Link', price: 0, payloadType: 'url', appUrl: 'https://bex-creator.github.io/chat/', icon: null, bgClass: 'bg-gradient-to-br from-blue-400 to-blue-600', iconClass: 'ph-fill ph-chat-circle', screenshots: [] },
      { id: 'shape-shooters', title: 'Shape Shooters', developer: 'Orean', category: 'Arcade', description: 'Fast-paced arcade action. Dodge, shoot, and survive the geometric onslaught.', rating: '4.6', reviews: '25K', size: 'Link', price: 0, payloadType: 'url', appUrl: 'https://shape-shooters.w3spaces.com/saved-from-Tryit-2025-12-02.html', icon: null, bgClass: 'bg-gradient-to-br from-purple-500 to-purple-700', iconClass: 'ph-fill ph-target', screenshots: [] },
      { id: 'neon-defense', title: 'Neon Defense', developer: 'Orean', category: 'Strategy', description: 'Strategic tower defense with a beautiful neon cyberpunk aesthetic.', rating: '4.3', reviews: '12K', size: 'Link', price: 0, payloadType: 'url', appUrl: 'https://sites.google.com/students.cumberlandschools.org/ugrughrogygrhreleoh/home', icon: null, bgClass: 'bg-gradient-to-br from-lime-400 to-lime-600', iconClass: 'ph-fill ph-shield-check', screenshots: [] },
      { id: 'doodle-jump', title: 'Doodle Jump', developer: 'ya jet', category: 'Game', description: 'Endless platformer fun. Jump as high as you can on the notebook paper!', rating: '4.7', reviews: '2.4M', size: 'Link', price: 0, payloadType: 'url', appUrl: 'https://sites.google.com/students.cumberlandschools.org/doodlejump/home', icon: null, bgClass: 'bg-gradient-to-br from-green-500 to-green-700', iconClass: 'ph-fill ph-arrow-fat-up', screenshots: [] },
      { id: 'oasis', title: 'Oasis', developer: 'Arcade Classics', category: 'Arcade', description: 'A massive collection of retro arcade games wrapped in a synthwave wrapper.', rating: '4.8', reviews: '55K', size: 'Link', price: 0, payloadType: 'url', appUrl: 'https://sites.google.com/view/oasisarcade', icon: null, bgClass: 'bg-gradient-to-br from-orange-400 to-orange-600', iconClass: 'ph-fill ph-palm-tree', screenshots: [] },
      { id: 'tiny-polis', title: 'Tiny Polis', developer: 'Orean', category: 'Sim', description: 'Micro world simulation. Build, manage, and watch your tiny city grow.', rating: '4.3', reviews: '18K', size: 'Link', price: 0, payloadType: 'url', appUrl: 'https://sites.google.com/students.cumberlandschools.org/tiny-polis/home', icon: null, bgClass: 'bg-gradient-to-br from-yellow-400 to-yellow-600', iconClass: 'ph-fill ph-buildings', screenshots: [] },
      { id: 'neon-racer', title: 'Neon Racer', developer: 'Orean', category: 'Racing', description: 'High velocity racing through cybernetic cityscapes.', rating: '4.5', reviews: '88K', size: 'Link', price: 0, payloadType: 'url', appUrl: 'https://sites.google.com/students.cumberlandschools.org/neon-racer/home', icon: null, bgClass: 'bg-gradient-to-br from-pink-500 to-pink-700', iconClass: 'ph-fill ph-car-profile', screenshots: [] }
    ];

    // Seed default versions
    defaultApps.forEach(app => {
       app.version = '1.0.0';
       app.changelog = 'Initial release of ' + app.title;
       app.versionHistory = [{
           version: '1.0.0',
           changelog: app.changelog,
           payloadType: app.payloadType,
           code: app.code,
           appUrl: app.appUrl,
           timestamp: Date.now() - 1000000
       }];
    });
    
    window.apps = [...defaultApps]; // Made global for True AI to access
    const nexusInitialFastCatalog = nexusReadFastCatalog();
    if (nexusOfflineCacheEnabled && nexusInitialFastCatalog.length) {
      window.apps = [...nexusInitialFastCatalog, ...defaultApps];
      window.nexusCacheStartingFast = true;
    }
    let systemUsers = [];
    let activityLogs = [];
    // Admin logs are loaded in small pages only when an authorized admin opens Logs.
    // This avoids a permanent full-collection listener while still allowing all pages to be viewed.
    let adminLogDocuments = [];
    let adminLogCursor = null;
    let adminLogHasMore = true;
    let adminLogFetchInitialized = false;
    let adminLogsAccessError = '';
    let adminLogsLoading = false;
    const ADMIN_LOGS_PAGE_SIZE = 100;
    // Historical log documents may contain numbers, ISO strings, Date values,
    // or Firestore Timestamp objects. Normalize all of them before sorting/rendering.
    function nexusActivityTimestamp(value) {
      try {
        if (value && typeof value.toMillis === 'function') return value.toMillis();
        if (value && typeof value.toDate === 'function') return value.toDate().getTime();
        if (value instanceof Date) return value.getTime();
        if (value && typeof value.seconds === 'number') {
          return value.seconds * 1000 + Math.floor((Number(value.nanoseconds) || 0) / 1e6);
        }
        if (typeof value === 'number' && Number.isFinite(value)) return value > 0 && value < 100000000000 ? value * 1000 : value;
        if (typeof value === 'string' && value.trim()) {
          const numeric = Number(value);
          if (Number.isFinite(numeric) && numeric > 0) return numeric < 100000000000 ? numeric * 1000 : numeric;
          const parsed = Date.parse(value);
          return Number.isFinite(parsed) ? parsed : 0;
        }
      } catch (_) {}
      return 0;
    }
    let newsItems = [];
    let userMessages = [];
    let appReviews = [];
    let feedbackItems = [];
    let currentReviewRating = 5;
    let isNewsPanelOpen = false;
    let isInboxOpen = false;
    let installedApps = new Set(JSON.parse(localStorage.getItem('nexus_installed') || '[]'));
    let myFavorites = new Set();
    let currentView = 'home';
    let searchQuery = '';
    let selectedCategory = 'All';
    let selectedSort = 'trending';
    let nexusAiPriceFilter = 'all'; // Ask AI filters catalog in-memory only; no Firestore reads/writes.
    let selectedAppId = null; // Reused for developerName in profile view
    let payloadType = 'code';
    let editingAppId = null;
    let isFromAdmin = false;
