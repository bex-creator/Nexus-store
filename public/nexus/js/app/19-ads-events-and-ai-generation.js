'use strict';
    window.showCreateAdModal = (targetAppId) => {
        const app = window.apps.find(a => a.id === targetAppId);
        if (!app) return;
        
        document.getElementById('ad-target-app-id').value = targetAppId;
        document.getElementById('create-ad-form').reset();
        
        currentAdImageBase64 = app.icon || null; 
        const preview = document.getElementById('ad-image-preview');
        const placeholder = document.getElementById('ad-image-placeholder');
        
        if (currentAdImageBase64) {
           preview.src = currentAdImageBase64;
           preview.classList.remove('hidden');
           placeholder.classList.add('hidden');
        } else {
           preview.classList.add('hidden');
           placeholder.classList.remove('hidden');
        }
        
        const modal = document.getElementById('create-ad-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
    };

    window.closeModal = (modalId) => {
        const el = document.getElementById(modalId);
        if (el) {
            if (['ai-modal', 'theme-modal', 'create-ad-modal', 'monthly-feedback-modal', 'edit-profile-modal', 'auth-modal', 'nexus-storage-modal', 'store-wallet-modal'].includes(modalId)) {
                el.classList.add('hidden');
                el.classList.remove('flex');
            } else {
                el.remove();
            }
        }
    };

    // WAF Bypass: Global Event Delegation
    document.addEventListener('click', (e) => {
      const contextMenu = document.getElementById('nexus-os-context-menu');
      if (contextMenu && !contextMenu.classList.contains('hidden') && !contextMenu.contains(e.target)) contextMenu.classList.add('hidden');
      // Close quick launcher menu if clicked outside
      if (window.isLauncherMenuOpen) {
          const menu = document.getElementById('quick-launcher-menu');
          const btn = document.getElementById('quick-launcher-btn');
          if (menu && btn && !menu.contains(e.target) && !btn.contains(e.target)) {
              window.toggleLauncherMenu();
          }
      }

      const target = e.target.closest('[data-click]');
      if (!target || target.disabled) return;
      if (target.dataset.stop === 'true') {
        e.stopPropagation();
        e.preventDefault();
      }

      const action = target.dataset.click;
      const arg1 = target.dataset.arg;
      const arg2 = target.dataset.arg2;

      if (action === 'navigate') window.navigate(arg1, arg2);
      else if (action === 'openNexusCoinWallet') window.openNexusCoinWallet();
      else if (action === 'nexusOsOpenWindow') window.nexusOsOpenWindow(arg1);
      else if (action === 'nexusOsCloseWindow') window.nexusOsCloseWindow(arg1);
      else if (action === 'nexusOsMinimizeWindow') window.nexusOsMinimizeWindow(arg1);
      else if (action === 'nexusOsToggleMaximizeWindow') window.nexusOsToggleMaximizeWindow(arg1);
      else if (action === 'nexusOsRestoreWindow') window.nexusOsRestoreWindow(arg1);
      else if (action === 'nexusOsToggleStart') window.nexusOsToggleStart();
      else if (action === 'nexusOsCloseShell') window.nexusOsCloseShell();
      else if (action === 'nexusOsOpenStoreDetails') window.nexusOsOpenStoreDetails(arg1);
      else if (action === 'nexusConnectLaunchDocs') window.nexusConnectLaunchDocs();
      else if (action === 'nexusConnectOpenStudio') window.nexusConnectOpenStudio();
      else if (action === 'nexusConnectShareAppToDocs') window.nexusConnectShareAppToDocs(arg1);
      else if (action === 'nexusOsLaunchApp') window.nexusOsLaunchApp(arg1);
      else if (action === 'nexusOsInstallDesktopApp') window.nexusOsInstallDesktopApp(arg1);
      else if (action === 'nexusOsRemoveDesktopApp') window.nexusOsRemoveDesktopApp(arg1);
      else if (action === 'nexusOsAskUninstallApp') window.nexusOsAskUninstallApp(arg1);
      else if (action === 'nexusOsConfirmUninstallApp') window.nexusOsConfirmUninstallApp();
      else if (action === 'nexusOsCancelUninstallApp') window.nexusOsCancelUninstallApp();
      else if (action === 'nexusOsContextAction') window.nexusOsRunContextAction(arg1, arg2);
      else if (action === 'nexusOsSetStoreFilter') window.nexusOsSetStoreFilter(arg1);
      else if (action === 'nexusOsLaunchAppInFullViewer') window.nexusOsLaunchAppInFullViewer(arg1);
      else if (action === 'nexusOsExitGameMode') window.nexusOsExitGameMode();
      else if (action === 'nexusOsRequestCoins') window.nexusOsRequestCoins();
      else if (action === 'nexusOsVerifyBalance') window.nexusOsVerifyBalance();
      else if (action === 'nexusOsRefreshOffline') window.nexusOsRefreshOffline();
      else if (action === 'nexusOsClearOffline') window.clearNexusOfflineCache().then(() => window.nexusOsRenderOffline());
      else if (action === 'nexusOsToggleOfflineCache') nexusSetOfflineCacheEnabled(!nexusOfflineCacheEnabled).then(() => window.nexusOsRenderOffline());
      else if (action === 'nexusOsOpenStorage') { window.nexusOsCloseShell(); window.openStorageManager(); }
      else if (action === 'nexusOsOpenHub') { window.nexusOsCloseShell(); window.navigate('hub'); }
      else if (action === 'nexusOsOpenStore') { window.nexusOsCloseShell(); window.navigate('home'); }
      else if (action === 'nexusOsOpenSettings') { window.nexusOsCloseShell(); window.showThemeModal(); }
      else if (action === 'nexusOsOpenFaq') { window.nexusOsCloseShell(); window.navigate('faq'); }
      else if (action === 'switchUploadTab') window.switchUploadTab(arg1);
      else if (action === 'setCategory') { nexusAiPriceFilter = 'all'; selectedCategory = arg1; renderHome(); }
      else if (action === 'showCreateAdModal') window.showCreateAdModal(arg1);
      else if (action === 'toggleNewsPanel') window.toggleNewsPanel();
      else if (action === 'toggleInboxPanel') window.toggleInboxPanel();
      else if (action === 'toggleDesktopMode') window.toggleDesktopMode();
      else if (action === 'switchAdminTab') window.switchAdminTab(arg1);
      else if (action === 'refreshAdminLogs') window.nexusLoadAdminLogs(true);
      else if (action === 'loadMoreAdminLogs') window.nexusLoadAdminLogs(false);
      else if (action === 'switchNexusHubTab') window.switchNexusHubTab(arg1);
      else if (action === 'enterNexusStudio') window.enterNexusStudio();
      else if (action === 'exitNexusStudio') window.exitNexusStudio();
      else if (action === 'nexusStudioShowDrawer') window.nexusStudioShowDrawer(arg1);
      else if (action === 'closeStudioDrawer') window.nexusStudioCloseDrawer();
      else if (action === 'toggleNexusStudioPreviewFocus') window.toggleNexusStudioPreviewFocus();
      else if (action === 'renderHubLibrary') window.renderHubLibrary();
      else if (action === 'filterHubLibrary') window.filterHubLibrary(arg1);
      else if (action === 'openBackupForApp') window.openBackupForApp(arg1);
      else if (action === 'refreshHubGifts') window.renderHubGifts(true);
      else if (action === 'acceptAppGift') window.acceptAppGift(arg1);
      else if (action === 'refreshStudioWorkspaceList') window.refreshStudioWorkspaceList();
      else if (action === 'openStudioProject') window.openStudioProject(arg1);
      else if (action === 'importAppToStudio') window.importAppToStudio();
      else if (action === 'runStudioPreview') window.runStudioPreview();
      else if (action === 'saveStudioCodeNow') window.saveStudioCodeNow();
      else if (action === 'downloadStudioCode') window.downloadStudioCode();
      else if (action === 'saveStudioProjectDocs') window.saveStudioProjectDocs();
      else if (action === 'fillStudioReadmeTemplate') window.fillStudioReadmeTemplate();
      else if (action === 'downloadStudioProjectReadme') window.downloadStudioProjectReadme();
      else if (action === 'openStudioDocsInNexusDocs') window.openStudioDocsInNexusDocs();
      else if (action === 'importNexusDocsInboxToStudio') window.importNexusDocsInboxToStudio();
      else if (action === 'loadRemoteStudioDocs') window.loadRemoteStudioDocs();
      else if (action === 'keepLocalStudioDocs') window.keepLocalStudioDocs();
      else if (action === 'loadRemoteStudioCode') window.loadRemoteStudioCode();
      else if (action === 'keepLocalStudioCode') window.keepLocalStudioCode();
      else if (action === 'removeStudioDeveloper') window.removeStudioDeveloper(arg1);
      else if (action === 'refreshBetaHub') window.renderBetaTesterHub();
      else if (action === 'exportStoreLibraryBackup') window.exportStoreLibraryBackup();
      else if (action === 'refreshAppBackups') window.renderAppBackups();
      else if (action === 'openStorageManager') window.openStorageManager();
      else if (action === 'refreshNexusStorageStats') window.refreshNexusStorageStats();
      else if (action === 'requestNexusPersistentStorage') window.requestNexusPersistentStorage();
      else if (action === 'clearNexusOfflineCache') window.clearNexusOfflineCache();
      else if (action === 'loadAppBackup') window.loadAppBackup(arg1);
      else if (action === 'downloadAppBackup') window.downloadAppBackup(arg1);
      else if (action === 'deleteAppBackup') window.deleteAppBackup(arg1);
      else if (action === 'restoreStoreLibraryBackup') window.restoreStoreLibraryBackup(arg1);
      else if (action === 'saveStudioVersionCheckpoint') window.saveStudioVersionCheckpoint();
      else if (action === 'toggleStudioVersions') window.toggleStudioVersions();
      else if (action === 'restoreStudioVersion') window.restoreStudioVersion(Number(arg1));
      else if (action === 'prepareStudioPublish') window.prepareStudioPublish();
      else if (action === 'saveStudioStage') window.saveStudioStage();
      else if (action === 'previewStudioStage') window.previewStudioStage();
      else if (action === 'cycleStudioRole') window.cycleStudioRole(arg1);
      else if (action === 'cycleStudioTask') window.cycleStudioTask(arg1);
      else if (action === 'deleteStudioTask') window.deleteStudioTask(arg1);
      else if (action === 'requestStudioReview') window.requestStudioReview();
      else if (action === 'completeStudioReview') window.completeStudioReview(arg1);
      else if (action === 'commentStudioReview') window.commentStudioReview(arg1);
      else if (action === 'removeStudioAsset') window.removeStudioAsset(Number(arg1));
      else if (action === 'saveStudioDemoUrl') window.saveStudioDemoUrl();
      else if (action === 'saveStudioPublicStats') window.saveStudioPublicStats();
      else if (action === 'toggleWatchedApp') window.toggleWatchedApp(arg1);
      else if (action === 'openInteractiveDemo') window.openInteractiveDemo(arg1);
      else if (action === 'installApp') window.installApp(arg1);
      else if (action === 'embedApp') window.embedApp(arg1);
      else if (action === 'runApp') window.runApp(arg1);
      else if (action === 'spectateApp') window.runApp(arg1, true);
      else if (action === 'downloadApp') window.downloadApp(arg1);
      else if (action === 'openPrivateBetaBuilds') window.openPrivateBetaBuilds(arg1);
      else if (action === 'launchPrivateBeta') window.launchPrivateBeta(arg1, arg2);
      else if (action === 'openBetaTesterManager') window.openBetaTesterManager();
      else if (action === 'removeBetaTester') window.removeBetaTester(arg1, arg2);
      else if (action === 'revokeBetaRelease') window.revokeBetaRelease(arg1);
      else if (action === 'openVersionComparison') window.openVersionComparison(arg1);
      else if (action === 'openAppTransparency') window.openAppTransparency(arg1);
      else if (action === 'openAppStatusEditor') window.openAppStatusEditor(arg1);
      else if (action === 'openStudioSettings') window.openStudioSettings();
      else if (action === 'notifyComingSoon') window.notifyComingSoon(arg1);
      else if (action === 'reportAppProblem') window.openAppBugReport(arg1);
      else if (action === 'viewAppBugReports') window.openAppBugReports(arg1);
      else if (action === 'shareApp') window.shareApp(arg1);
      else if (action === 'toggleFavorite') window.toggleFavorite(arg1);
      else if (action === 'toggleLauncherMenu') window.toggleLauncherMenu();
      else if (action === 'toggleConsoleMode') window.toggleConsoleMode();
      else if (action === 'toggleConsoleMenu') window.toggleConsoleMenu();
      else if (action === 'exitConsoleGame') window.exitConsoleGame();
      else if (action === 'deleteApp') window.deleteApp(arg1);
      else if (action === 'setReviewRating') window.setReviewRating(parseInt(arg1));
      else if (action === 'adminToggleVerify') window.adminToggleVerify(arg1);
      else if (action === 'adminFlagApp') window.adminFlagApp(arg1);
      else if (action === 'viewUserHistory') window.viewUserHistory(arg1, arg2);
      else if (action === 'adminMessageUser') window.adminMessageUser(arg1, arg2);
      else if (action === 'adminSetUserStatus') window.adminSetUserStatus(arg1, arg2);
      else if (action === 'adminDeleteUser') window.adminDeleteUser(arg1, arg2);
      else if (action === 'adminDeleteUserReviews') window.adminDeleteUserReviews(arg1, arg2);
      else if (action === 'adminDeleteNews') window.adminDeleteNews(arg1);
      else if (action === 'adminDeleteFeedback') window.adminDeleteFeedback(arg1);
      else if (action === 'markMessageRead') window.markMessageRead(arg1);
      else if (action === 'replyToMessage') window.replyToMessage(arg1, arg2);
      else if (action === 'showEditProfile') window.showEditProfile();
      else if (action === 'closeProfileModal') window.closeProfileModal();
      else if (action === 'closeModal') window.closeModal(arg1);
      else if (action === 'profileLink') {
        if (currentUser) {
            window.navigate('profile', currentUser.uid);
        } else {
            document.getElementById('auth-modal').classList.remove('hidden');
            document.getElementById('auth-modal').classList.add('flex');
        }
      }
      else if (action === 'navigateFromAdmin') {
        window.navigate(window.isFromAdmin ? 'admin' : 'home');
      }
      else if (action === 'showNexusPlusModal') {
          window.showCoinRequestModal();
      }
      else if (action === 'subscribeNexusPlus') window.subscribeNexusPlus(arg1);
      else if (action === 'clearSearch') {
          nexusAiPriceFilter = 'all';
          const searchInput = document.getElementById('search-input');
          if (searchInput) searchInput.value = '';
          searchQuery = '';
          const clearBtn = document.getElementById('clear-search-btn');
          if (clearBtn) clearBtn.classList.add('hidden');
          if (currentView !== 'home') window.navigate('home');
          else renderHome();
      }
      else if (action === 'showOnboarding') window.showOnboarding();
      else if (action === 'handlePublishClick') window.handlePublishClick();
      else if (action === 'adminApproveDev') window.adminApproveDev(arg1, arg2);
      else if (action === 'adminApprovePaidDev') window.adminApprovePaidDev(arg1, arg2);
      else if (action === 'adminRejectDev') window.adminRejectDev(arg1);
      else if (action === 'adminRemoveDevUid') window.adminRemoveDevUid(arg1);
      else if (action === 'adminManageCoins') window.adminManageCoins(arg1, arg2);
      else if (action === 'adminSetApiKey') window.adminSetApiKey(arg1, arg2);
      else if (action === 'deleteReview') window.deleteReview(arg1);
      else if (action === 'buyApp') window.buyApp(arg1);
      else if (action === 'promptGiftApp') window.promptGiftApp(arg1);
      else if (action === 'toggleFollow') window.toggleFollow(arg1, arg2);
      else if (action === 'showCoinRequestModal') window.showCoinRequestModal();
      else if (action === 'submitCoinRequest') window.submitCoinRequest(arg1, arg2, e);
      else if (action === 'sendCoinsToUser') window.sendCoinsToUser(arg1, arg2);
      else if (action === 'tipDeveloper') window.tipDeveloper(arg1, arg2);
      else if (action === 'openMysteryBox') window.openMysteryBox(arg1, arg2);
      else if (action === 'adminApproveCoinRequest') window.adminApproveCoinRequest(arg1, arg2);
      else if (action === 'adminRejectCoinRequest') window.adminRejectCoinRequest(arg1);
      else if (action === 'closeAppViewer') window.closeAppViewer();
      else if (action === 'openViewerInNewTab') window.openViewerInNewTab();
      else if (action === 'submitMonthlyFeedback') window.submitMonthlyFeedback();
      else if (action === 'skipMonthlyFeedback') window.skipMonthlyFeedback();
      else if (action === 'openAiModal' || action === 'askAiFromSearch') {
          if (!window.aiReady) {
            window.showToast?.('AI is starting', 'Wait a moment for Nexus AI to finish initializing, then try again.', 'ph-sparkle', 'amber');
            return;
          }
          const modal = document.getElementById('ai-modal');
          modal?.classList.remove('hidden');
          modal?.classList.add('flex');
          const hist = document.getElementById('ai-chat-history');
          if (hist) hist.scrollTop = hist.scrollHeight;
          const input = document.getElementById('ai-chat-input');
          if (action === 'askAiFromSearch' && input) {
            const searchText = document.getElementById('search-input')?.value?.trim() || '';
            if (searchText && !input.value.trim()) input.value = searchText;
          }
          if (input) input.focus();
      }
      else if (action === 'showThemeModal') window.showThemeModal();
      else if (action === 'setThemeAccent') window.setThemeAccent(arg1);
      else if (action === 'setThemeMode') window.setThemeMode(arg1);
      else if (action === 'setCursorStyle') window.setCursorStyle(arg1);
      else if (action === 'toggleAuthMode') window.toggleAuthMode();
      else if (action === 'handleSignOut') window.handleSignOut();
      else if (action === 'adminResetAllUsers') window.adminResetAllUsers();
      else if (action === 'forgotPassword') window.forgotPassword();
      else if (action === 'claimDailyCoins') window.claimDailyCoins(arg1);
      else if (action === 'adminToggleVIP') window.adminToggleVIP(arg1);
      else if (action === 'adminToggleNexusPlus') window.adminToggleNexusPlus(arg1);
      else if (action === 'generateAiApp') window.generateAiApp();
      else if (action === 'generateAiTheme') window.generateAiTheme();
      else if (action === 'promptAiEdit') window.promptAiEdit();
      else if (action === 'generateAiReviewSummary') window.generateAiReviewSummary(arg1);
      else if (action === 'runQA') window.runQA();
      else if (action === 'generateAutoChangelog') window.generateAutoChangelog();
      else if (action === 'openAppReleaseRollbackFromEditor') window.openAppReleaseRollbackFromEditor();
      else if (action === 'restorePublicAppRelease') window.restorePublicAppRelease(arg1, Number(arg2));
      else if (action === 'runNexusAiTool') window.runNexusAiTool(arg1);
      else if (action === 'generateDevInsights') window.generateDevInsights();
      else if (action === 'installPwa') window.installPwa();
      else if (action === 'refreshCreationEvents') window.refreshCreationEvents();
      else if (action === 'openAdminCreationEvents') window.openAdminCreationEvents();
      else if (action === 'viewCreationEventEntries') window.viewCreationEventEntries(arg1);
      else if (action === 'refreshAdminCreationEvents') window.refreshAdminCreationEvents();
      else if (action === 'activateCreationEvent') window.activateCreationEvent(arg1);
      else if (action === 'closeCreationEvent') window.closeCreationEvent(arg1);
      else if (action === 'loadAdminCreationEventEntries') window.loadAdminCreationEventEntries(arg1);
      else if (action === 'selectCreationEventWinner') window.selectCreationEventWinner(arg1, arg2);
    });

    document.addEventListener('submit', async (e) => {
      const target = e.target.closest('[data-submit]');
      if (!target) return;

      const action = target.dataset.submit;
      const arg1 = target.dataset.arg;

      if (action === 'submitUsername') window.submitUsername(e);
      else if (action === 'submitCreateAd') window.submitCreateAd(e);
      else if (action === 'submitPublishAd') window.submitPublishAd(e);
      else if (action === 'submitProfileEdits') window.submitProfileEdits(e);
      else if (action === 'adminCreateNews') window.adminCreateNews(e);
      else if (action === 'submitReview') window.submitReview(e, arg1);
      else if (action === 'submitAppBugReport') window.submitAppBugReport(e, arg1);
      else if (action === 'saveAppStatus') window.saveAppStatus(e, arg1);
      else if (action === 'sendAppGift') window.sendAppGift(e);
      else if (action === 'createStudioWorkspace') window.createStudioWorkspace(e);
      else if (action === 'inviteStudioDeveloper') window.inviteStudioDeveloper(e);
      else if (action === 'createStudioTask') window.createStudioTask(e);
      else if (action === 'addStudioAsset') window.addStudioAsset(e);
      else if (action === 'saveAppDataBackup') window.saveAppDataBackup(e);
      else if (action === 'submitStudioSettings') window.submitStudioSettings(e);
      else if (action === 'submitFeedback') window.submitFeedback(e);
      else if (action === 'adminAddDevUid') window.adminAddDevUid(e);
      else if (action === 'adminSaveCreationEvent') window.adminSaveCreationEvent(e);
      else if (action === 'submitCreationEventEntry') window.submitCreationEventEntry(e, arg1);
      else if (action === 'submitAuth') window.submitAuth(e);
      else if (action === 'submitSpectatorChat') {
         e.preventDefault();
         if (!checkRateLimit('spectatorChat', 1000)) return; // 1 message per second
         
         const input = document.getElementById('spectator-chat-input');
         const text = input.value.trim();
         if (!text) return;
         
         input.value = '';
         addDoc(collection(db, 'artifacts', appId, 'public', 'data', `live_chats_${window.currentSpectatorRoom}`), {
             author: currentUser.customDisplayName || 'Anonymous',
             text: text,
             timestamp: Date.now()
         }).catch(err => console.error(err));
      }
      else if (action === 'submitAiChat') {
        e.preventDefault();
        const inputEl = document.getElementById('ai-chat-input');
        const submitBtn = document.getElementById('ai-chat-submit');
        
        if (submitBtn.disabled || inputEl.disabled || window.currentTypingBubble) return;

        const hist = document.getElementById('ai-chat-history');
        const userTextRaw = inputEl.value.trim();
        const userText = userTextRaw.toLowerCase();
        
        if (!userText) return;
        
        // Append user msg
        hist.innerHTML += `
          <div class="bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 p-4 rounded-2xl rounded-tr-none max-w-[85%] self-end font-medium">
            ${sanitizeHTML(userTextRaw)}
          </div>
        `;
        inputEl.value = '';
        hist.scrollTop = hist.scrollHeight;
        
        submitBtn.disabled = true;
        inputEl.disabled = true;

        // Check for local hardcoded commands BEFORE hitting the heavy neural network
        let handledLocally = false;
        let localResponse = "";
        let actionToTake = null;

        // Nexus Store task router: deterministic local actions first (no Groq request for simple commands).
        // These actions stay within existing UI permissions; paid/privileged actions are not bypassed.
        if (/^(what can you do|what can nexus do|help commands|show commands|commands|ai help)$/.test(userText)) {
           localResponse = `Here are things I can do in the Store:<br><br><b>Navigate:</b> “open my hub”, “open desktop”, “open store”, “open settings”, “open offline center”, “open inbox”.<br><b>Apps:</b> “open Minesweeper”, “show free apps”, “show newest apps”, “show popular apps”, “find racing games”, “install Minesweeper”, “uninstall Minesweeper”.<br><b>Personalize:</b> “open my wallet”, “open my library”, “make it red”, “switch to light mode”.<br><b>Create:</b> “create an app [description]” opens AI Forge. The Store still asks for any required sign-in, purchase, or confirmation.`;
           handledLocally = true;
        }
        // Wallet and private user areas.
        else if (/^(open|show|view|check)\s+(my\s+)?(wallet|coins|coin history|balance)(\s+please)?$/.test(userText)) {
           localResponse = 'Opening your Nexus Wallet with your last synced balance and recorded coin activity.';
           actionToTake = () => window.openNexusCoinWallet();
           handledLocally = true;
        } else if (/^(open|show|view)\s+(my\s+)?(hub|my hub|library|app library|installed apps|my apps)$/.test(userText) || /^(open|show)\s+my\s+(hub|library|apps)$/.test(userText)) {
           localResponse = 'Opening My Hub so you can view your app library and account tools.';
           actionToTake = () => window.navigate('hub');
           handledLocally = true;
        } else if (/^(open|show|launch)\s+(the\s+)?(desktop|desktop mode|nexus os)$/.test(userText)) {
           localResponse = 'Opening the Nexus desktop.';
           actionToTake = () => {
             const shell = document.getElementById('nexus-os-shell');
             if (shell?.classList.contains('hidden')) window.toggleDesktopMode();
           };
           handledLocally = true;
        } else if (/^(open|show|browse)\s+(the\s+)?(desktop )?store$/.test(userText)) {
           localResponse = 'Opening the Nexus Store window.';
           actionToTake = () => window.nexusOsOpenWindow('store');
           handledLocally = true;
        } else if (/^(open|show|go to)\s+(the\s+)?(offline center|offline mode|cache manager)$/.test(userText)) {
           localResponse = 'Opening Offline Center, where you can check cached listings and refresh the catalogue.';
           actionToTake = () => window.nexusOsOpenWindow('offline');
           handledLocally = true;
        } else if (/^(open|show|go to)\s+(the\s+)?(storage manager|storage settings)$/.test(userText)) {
           localResponse = 'Opening Storage Manager.';
           actionToTake = () => window.openStorageManager();
           handledLocally = true;
        } else if (/^(open|show|go to)\s+(the\s+)?(settings|preferences|theme settings)$/.test(userText)) {
           localResponse = 'Opening Store settings.';
           actionToTake = () => window.showThemeModal();
           handledLocally = true;
        } else if (/^(open|show|view)\s+(the\s+)?(inbox|messages|notifications)$/.test(userText)) {
           localResponse = 'Opening your message inbox.';
           actionToTake = () => window.toggleInboxPanel();
           handledLocally = true;
        } else if (/^(open|show|view)\s+(the\s+)?(news|announcements)$/.test(userText)) {
           localResponse = 'Opening Store announcements.';
           actionToTake = () => window.toggleNewsPanel();
           handledLocally = true;
        }
        // Store sorting / price filters. The filter is local, needs no extra Firestore writes.
        else if (/^(show|find|browse|recommend)( me)?\s+(the\s+)?(free apps|free games|apps for free)$/.test(userText) || userText === 'show free apps' || userText === 'free apps') {
           const freeApps = (window.apps || []).filter(a => Number(a.price || 0) === 0 && a.releaseStatus !== 'comingSoon' && a.visibility !== 'private').sort((a,b)=>(Number(b.downloads)||0)-(Number(a.downloads)||0)).slice(0,5);
           localResponse = freeApps.length ? `Here are some free apps in the catalog: <b>${freeApps.map(a => sanitizeHTML(a.title)).join('</b>, <b>')}</b>. I'll open the Store filtered to free apps.` : 'I could not find any currently available free apps in the cached catalog.';
           actionToTake = () => { window.navigate('home'); nexusAiPriceFilter = 'free'; selectedCategory = 'All'; selectedSort = 'trending'; searchQuery = ''; const si = document.getElementById('search-input'); if (si) si.value = ''; renderHome(); };
           handledLocally = true;
        } else if (/^(show|find|browse)\s+(the\s+)?(paid apps|premium apps)$/.test(userText) || userText === 'paid apps') {
           localResponse = 'Opening the Store filtered to paid apps.';
           actionToTake = () => { window.navigate('home'); nexusAiPriceFilter = 'paid'; selectedCategory = 'All'; selectedSort = 'trending'; searchQuery = ''; const si = document.getElementById('search-input'); if (si) si.value = ''; renderHome(); };
           handledLocally = true;
        } else if (/^(show|browse|find)\s+(the\s+)?(popular|trending|most popular) apps$/.test(userText) || userText === 'show popular apps') {
           localResponse = 'Sorting the Store by trending apps.';
           actionToTake = () => { nexusAiPriceFilter = 'all'; window.navigate('home'); selectedCategory = 'All'; selectedSort = 'trending'; searchQuery = ''; const si = document.getElementById('search-input'); if (si) si.value = ''; renderHome(); };
           handledLocally = true;
        } else if (/^(show|browse|find)\s+(the\s+)?(newest|latest) apps$/.test(userText) || userText === 'show newest apps') {
           localResponse = 'Sorting the Store by newest releases.';
           actionToTake = () => { nexusAiPriceFilter = 'all'; window.navigate('home'); selectedCategory = 'All'; selectedSort = 'newest'; searchQuery = ''; const si = document.getElementById('search-input'); if (si) si.value = ''; renderHome(); };
           handledLocally = true;
        } else if (/^(show|browse|find)\s+(the\s+)?(highest rated|top rated) apps$/.test(userText) || userText === 'show top rated apps') {
           localResponse = 'Sorting the Store by top-rated apps.';
           actionToTake = () => { nexusAiPriceFilter = 'all'; window.navigate('home'); selectedCategory = 'All'; selectedSort = 'top_rated'; searchQuery = ''; const si = document.getElementById('search-input'); if (si) si.value = ''; renderHome(); };
           handledLocally = true;
        }
        // Create app: open the existing AI Forge form and optionally kick off generation from the supplied prompt.
        else if (/^(create|generate|build)( me)? (?:(?:a|an) )?(new )?(app|game|tool)(?:\s+|:|$)/.test(userText)) {
           const taskPrompt = userTextRaw.replace(/^(create|generate|build)( me)? (?:(?:a|an) )?(new )?(app|game|tool)(?:\s+|:|$)/i, '').trim();
           localResponse = taskPrompt ? 'Opening AI Forge and starting a draft from your prompt. You can review the generated code before publishing.' : 'Opening AI Forge. Describe the app or game you want to build, then use Generate Code.';
           actionToTake = () => {
             window.navigate('upload');
             const promptEl = document.getElementById('ai-forge-input');
             if (promptEl && taskPrompt) promptEl.value = taskPrompt;
             if (taskPrompt) setTimeout(() => window.generateAiApp?.(), 350);
             else setTimeout(() => promptEl?.focus(), 100);
           };
           handledLocally = true;
        }
        // Desktop install/uninstall commands use existing Store access checks and confirmation UI.
        else if (userText.startsWith('install ')) {
           const appName = userTextRaw.replace(/^install\s+/i, '').trim();
           const foundApp = (window.apps || []).find(a => (a.title || '').toLowerCase() === appName.toLowerCase()) || (window.apps || []).find(a => (a.title || '').toLowerCase().includes(appName.toLowerCase()));
           if (foundApp) {
             localResponse = `Checking access and preparing to install <b>${sanitizeHTML(foundApp.title)}</b> to your desktop.`;
             actionToTake = () => window.nexusOsInstallDesktopApp(foundApp.id);
           } else localResponse = `I couldn't find an app named “${sanitizeHTML(appName)}” in the current catalog.`;
           handledLocally = true;
        } else if (userText.startsWith('uninstall ')) {
           const appName = userTextRaw.replace(/^uninstall\s+/i, '').trim();
           const foundApp = (window.apps || []).find(a => (a.title || '').toLowerCase() === appName.toLowerCase()) || (window.apps || []).find(a => (a.title || '').toLowerCase().includes(appName.toLowerCase()));
           if (foundApp) {
             localResponse = `I'll ask you to confirm before uninstalling <b>${sanitizeHTML(foundApp.title)}</b>. Your purchase ownership is kept.`;
             actionToTake = () => window.nexusOsAskUninstallApp(foundApp.id);
           } else localResponse = `I couldn't find an app named “${sanitizeHTML(appName)}” in the current catalog.`;
           handledLocally = true;
        } else if (userText.startsWith('details for ') || userText.startsWith('open details for ')) {
           const appName = userTextRaw.replace(/^open details for |^details for /i, '').trim();
           const foundApp = (window.apps || []).find(a => (a.title || '').toLowerCase() === appName.toLowerCase()) || (window.apps || []).find(a => (a.title || '').toLowerCase().includes(appName.toLowerCase()));
           if (foundApp) {
             localResponse = `Opening the listing for <b>${sanitizeHTML(foundApp.title)}</b>.`;
             actionToTake = () => window.navigate('details', foundApp.id);
           } else localResponse = `I couldn't find an app named “${sanitizeHTML(appName)}” in the current catalog.`;
           handledLocally = true;
        }
        // Command: Theme Changes
        else if (userText.includes('light mode') || userText.includes('light theme')) {
           localResponse = "Switching to Light Mode! ☀️";
           actionToTake = () => window.setThemeMode('light');
           handledLocally = true;
        } else if (userText.includes('oled')) {
           localResponse = "Switching to OLED Dark Mode for deep blacks! 🦇";
           actionToTake = () => window.setThemeMode('oled');
           handledLocally = true;
        } else if (userText.includes('dark mode') || userText.includes('dark theme')) {
           localResponse = "Switching to Dark Mode! 🌙";
           actionToTake = () => window.setThemeMode('dark');
           handledLocally = true;
        } 
        // Command: Accent Colors
        else if (userText.includes('make it red') || userText.includes('rose accent')) {
           localResponse = "Applying the Rose theme accent! 🌹";
           actionToTake = () => window.setThemeAccent('rose');
           handledLocally = true;
        } else if (userText.includes('make it green') || userText.includes('emerald accent')) {
           localResponse = "Applying the Emerald theme accent! 🌲";
           actionToTake = () => window.setThemeAccent('emerald');
           handledLocally = true;
        } else if (userText.includes('make it blue') || userText.includes('indigo accent')) {
           localResponse = "Applying the Indigo theme accent! 🌊";
           actionToTake = () => window.setThemeAccent('indigo');
           handledLocally = true;
        }
        // Command: Navigation
        else if (userText === 'home' || userText === 'take me home' || userText.includes('main page')) {
           localResponse = "Taking you to the home page! 🏠";
           actionToTake = () => window.navigate('home');
           handledLocally = true;
        } else if (userText.includes('profile') || userText.includes('my account')) {
           if (currentUser && currentUser.customDisplayName) {
               localResponse = "Opening your profile! 👤";
               actionToTake = () => window.navigate('profile', currentUser.customDisplayName);
           } else {
               localResponse = "You need to log in to view your profile!";
           }
           handledLocally = true;
        } else if (userText.includes('upload') || userText.includes('publish') || userText.includes('new app')) {
           localResponse = "Let's publish a new app! 🚀 Opening the upload terminal.";
           actionToTake = () => window.navigate('upload');
           handledLocally = true;
        } else if (userText.includes('admin') || userText.includes('panel')) {
           if (window.isAuthorizedAdmin) {
               localResponse = "Accessing the Admin Control Panel. 🛡️";
               actionToTake = () => window.navigate('admin');
           } else {
               localResponse = "You don't have administrator privileges. 🛑";
           }
           handledLocally = true;
        } else if (userText.includes('help') || userText.includes('faq') || userText.includes('support')) {
           localResponse = "Taking you to the FAQ and Support page! ❓";
           actionToTake = () => window.navigate('faq');
           handledLocally = true;
        }
        // Command: Money / Coins
        else if (userText.includes('request coin') || userText.includes('need money') || userText.includes('claim daily')) {
           localResponse = "Opening the coin request menu for you! 💰 Don't forget to claim your daily allowance.";
           actionToTake = () => window.showCoinRequestModal();
           handledLocally = true;
        }
        // Command: Auth
        else if (userText.includes('log out') || userText.includes('sign out')) {
           localResponse = "Signing you out. See you later! 👋";
           actionToTake = () => window.handleSignOut();
           handledLocally = true;
        }
        // Command: Open/Launch Apps
        else if (userText.startsWith('open ') || userText.startsWith('launch ') || userText.startsWith('play ')) {
           let appName = userText.replace('open ', '').replace('launch ', '').replace('play ', '').trim();
           let foundApp = window.apps.find(a => a.title.toLowerCase() === appName);
           if (!foundApp) {
               foundApp = window.apps.find(a => a.title.toLowerCase().includes(appName));
           }
           
           if (foundApp) {
               if (foundApp.isBroken) {
                   localResponse = `Sorry, <b>${foundApp.title}</b> is currently disabled for maintenance. 🛠️`;
               } else {
                   let appPrice = Number(foundApp.price) || 0;
                   let hasAccess = appPrice === 0 || window.isAuthorizedAdmin;
                   let finalPrice = appPrice;
                   
                   if (!hasAccess && currentUser) {
                       const me = systemUsers.find(u => u.uid === currentUser.uid);
                       const purchasedApps = me?.purchasedApps || [];
                       if (me && me.isVIP) finalPrice = Math.floor(appPrice * 0.5);
                       
                       hasAccess = purchasedApps.includes(foundApp.id) || foundApp.authorId === currentUser.uid;
                   }
                   
                   if (hasAccess) {
                       localResponse = `Launching <b>${foundApp.title}</b> right away! 🚀`;
                       actionToTake = () => window.runApp(foundApp.id);
                   } else {
                       if (!currentUser) {
                           localResponse = `<b>${foundApp.title}</b> is a premium app. Please log in and purchase it first! 🔒`;
                       } else {
                           localResponse = `You don't own <b>${foundApp.title}</b> yet. It costs <i class="ph-fill ph-coin text-yellow-500"></i> ${finalPrice} coins. Head over to its store page to buy it! 🛒`;
                           actionToTake = () => window.navigate('details', foundApp.id);
                       }
                   }
               }
           } else {
               localResponse = `I couldn't find an app named "${appName}" in the store. 🤷‍♂️`;
           }
           handledLocally = true;
        }
        // Command: Buy Apps
        else if (userText.startsWith('buy ') || userText.startsWith('purchase ')) {
           let appName = userText.replace('buy ', '').replace('purchase ', '').trim();
           let foundApp = window.apps.find(a => a.title.toLowerCase() === appName) || window.apps.find(a => a.title.toLowerCase().includes(appName));
           if (foundApp) {
               localResponse = `Attempting to purchase <b>${foundApp.title}</b> for you! 💸`;
               actionToTake = () => window.buyApp(foundApp.id);
           } else {
               localResponse = `I couldn't find an app named "${appName}" to buy.`;
           }
           handledLocally = true;
        }
        // Command: Favorite
        else if (userText.startsWith('favorite ') || (userText.includes('add ') && userText.includes(' favorite'))) {
           let appName = userText.replace('favorite ', '').replace('add ', '').replace(' to favorites', '').replace(' to my favorites', '').trim();
           let foundApp = window.apps.find(a => a.title.toLowerCase() === appName) || window.apps.find(a => a.title.toLowerCase().includes(appName));
           if (foundApp) {
               localResponse = `Toggling <b>${foundApp.title}</b> in your favorites! ❤️`;
               actionToTake = () => window.toggleFavorite(foundApp.id);
           } else {
               localResponse = `I couldn't find an app named "${appName}" to favorite.`;
           }
           handledLocally = true;
        }
        // Command: Download
        else if (userText.startsWith('download ')) {
           let appName = userText.replace('download ', '').trim();
           let foundApp = window.apps.find(a => a.title.toLowerCase() === appName) || window.apps.find(a => a.title.toLowerCase().includes(appName));
           if (foundApp) {
               localResponse = `Initiating download for <b>${foundApp.title}</b> source code! 📥`;
               actionToTake = () => window.downloadApp(foundApp.id);
           } else {
               localResponse = `I couldn't find an app named "${appName}" to download.`;
           }
           handledLocally = true;
        }
        // Command: Share
        else if (userText.startsWith('share ')) {
           let appName = userText.replace('share ', '').trim();
           let foundApp = window.apps.find(a => a.title.toLowerCase() === appName) || window.apps.find(a => a.title.toLowerCase().includes(appName));
           if (foundApp) {
               localResponse = `Copying the share link for <b>${foundApp.title}</b> to your clipboard! 🔗`;
               actionToTake = () => window.shareApp(foundApp.title);
           } else {
               localResponse = `I couldn't find an app named "${appName}" to share.`;
           }
           handledLocally = true;
        }
        // Command: Follow Developer
        else if (userText.startsWith('follow ') || userText.startsWith('unfollow ')) {
           let devName = userText.replace('follow ', '').replace('unfollow ', '').trim();
           let foundApp = window.apps.find(a => (a.developer || '').toLowerCase() === devName);
           let exactDevName = foundApp ? foundApp.developer : userTextRaw.replace(/follow /i, '').replace(/unfollow /i, '').trim();
           
           localResponse = `Toggling follow status for <b>${exactDevName}</b>! 👥`;
           actionToTake = async () => {
             const creator = foundApp?.authorId ? { uid: foundApp.authorId } : await nexusFindUserByName(exactDevName);
             await window.toggleFollow(creator?.uid || exactDevName, exactDevName);
           };
           handledLocally = true;
        }
        // Command: Search / Find
        else if (userText.includes('find') || userText.includes('search') || userText.includes('show me') || userText.includes('looking for')) {
           const categories = ['games', 'productivity', 'social', 'arcade', 'utilities', 'sim', 'racing', 'education', 'editor', 'video', 'ai tool', 'strategy'];
           let foundCat = categories.find(c => userText.includes(c));
           
           if (foundCat) {
               localResponse = `Sure! Filtering the store to show you <b>${foundCat}</b> apps. 🔎`;
               actionToTake = () => {
                   window.navigate('home');
                   if(foundCat === 'ai tool') foundCat = 'AI Tool';
                   else foundCat = foundCat.charAt(0).toUpperCase() + foundCat.slice(1);
                   selectedCategory = foundCat;
                   searchQuery = '';
                   document.getElementById('search-input').value = '';
                   renderHome();
               };
           } else {
               let searchTerm = userText.replace('find', '').replace('search', '').replace('show me', '').replace('looking for', '').replace('a ', '').replace('an ', '').trim();
               if(searchTerm.length > 15) searchTerm = searchTerm.substring(0, 15);
               localResponse = `Searching the store for "<b>${searchTerm}</b>"... 🔎`;
               actionToTake = () => {
                   window.navigate('home');
                   selectedCategory = 'All';
                   searchQuery = searchTerm;
                   document.getElementById('search-input').value = searchTerm;
                   renderHome();
               };
           }
           handledLocally = true;
        } 
        // Command: Promote App
        else if (userText.startsWith('promote ') || userText.startsWith('advertise ')) {
           let appName = userText.replace('promote ', '').replace('advertise ', '').trim();
           let foundApp = window.apps.find(a => a.title.toLowerCase() === appName) || window.apps.find(a => a.title.toLowerCase().includes(appName));
           if (foundApp) {
               if (currentUser) {
                   localResponse = `Opening the Ad Campaign manager for <b>${foundApp.title}</b>! 📈`;
                   actionToTake = () => window.showCreateAdModal(foundApp.id);
               } else {
                   localResponse = `Please sign in before publishing an ad for <b>${foundApp.title}</b>.`;
               }
           } else {
               localResponse = `I couldn't find an app named "${appName}" to promote.`;
           }
           handledLocally = true;
        }
        // Command: Message User
        else if (userText.startsWith('message ') || userText.startsWith('dm ')) {
           let targetName = userText.replace('message ', '').replace('dm ', '').trim();
           let foundUser = await nexusFindUserByName(targetName);
           if (foundUser) {
               localResponse = `Opening a secure direct message channel to <b>${foundUser.username || foundUser.displayName}</b>! ✉️`;
               actionToTake = () => window.replyToMessage(foundUser.uid, foundUser.username || foundUser.displayName);
           } else {
               localResponse = `I couldn't find a user named "${targetName}" in the database.`;
           }
           handledLocally = true;
        }
        // Command: Verify App (Admin Only)
        else if (userText.startsWith('verify ')) {
           let appName = userText.replace('verify ', '').trim();
           let foundApp = window.apps.find(a => a.title.toLowerCase() === appName) || window.apps.find(a => a.title.toLowerCase().includes(appName));
           if (foundApp) {
               if (window.isAuthorizedAdmin) {
                   localResponse = `Admin Override: Granting the green Verified shield to <b>${foundApp.title}</b>! 🛡️`;
                   actionToTake = () => window.adminToggleVerify(foundApp.id);
               } else {
                   localResponse = `Security Override Denied: Only administrators can verify apps. 🛑`;
               }
           } else {
               localResponse = `I couldn't find an app named "${appName}" to verify.`;
           }
           handledLocally = true;
        }

        if (handledLocally) {
            hist.innerHTML += `
              <div class="bg-indigo-50 dark:bg-indigo-900/20 text-indigo-800 dark:text-indigo-200 p-4 rounded-2xl rounded-tl-none max-w-[85%] self-start font-medium leading-relaxed">
                ${localResponse}
              </div>
            `;
            hist.scrollTop = hist.scrollHeight;

            if (actionToTake) {
                setTimeout(() => {
                    actionToTake();
                    submitBtn.disabled = false;
                    inputEl.disabled = false;
                    inputEl.focus();
                    if(localResponse.includes('Opening') || localResponse.includes('Taking') || localResponse.includes('Searching') || localResponse.includes('Filtering') || localResponse.includes('Launching')) {
                        document.getElementById('ai-modal').classList.add('hidden');
                        document.getElementById('ai-modal').classList.remove('flex');
                    }
                }, 1000);
            } else {
                submitBtn.disabled = false;
                inputEl.disabled = false;
                inputEl.focus();
            }
        } else {
            // Hand off to True AI Worker
            if (!window.aiReady) {
                hist.innerHTML += `
                  <div class="bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200 p-4 rounded-2xl rounded-tl-none max-w-[85%] self-start font-medium leading-relaxed">
                    My neural engine is still booting up! Please wait a moment.
                  </div>
                `;
                hist.scrollTop = hist.scrollHeight;
                submitBtn.disabled = false;
                inputEl.disabled = false;
                return;
            }

            if (!window.nexusAIGetProvider?.()) {
                hist.innerHTML += `
                  <div class="bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 p-4 rounded-2xl rounded-tl-none max-w-[85%] self-start font-medium leading-relaxed">
                    Nexus AI needs setup for this account. A Store admin must assign an active Groq or Gemini API key before cloud AI requests can run. No AI usage was charged.
                  </div>
                `;
                hist.scrollTop = hist.scrollHeight;
                submitBtn.disabled = false;
                inputEl.disabled = false;
                inputEl.focus();
                return;
            }

            const me = currentUser ? systemUsers.find(u => u.uid === currentUser.uid) : null;

            // --- QUOTA ENFORCEMENT ---
            const todayStr = new Date().toDateString();
            const usageCount = me?.aiUsageDate === todayStr ? (me?.aiUsageCount || 0) : 0;
            const isLimitReached = usageCount >= 50 && !window.isAuthorizedAdmin;

            if (isLimitReached) {
                hist.innerHTML += `
                  <div class="bg-red-50 dark:bg-red-900/20 text-red-800 dark:text-red-200 p-4 rounded-2xl rounded-tl-none max-w-[85%] self-start font-medium leading-relaxed">
                    You have reached your daily limit of 50 AI responses. Please come back tomorrow!
                  </div>
                `;
                hist.scrollTop = hist.scrollHeight;
                submitBtn.disabled = false;
                inputEl.disabled = false;
                return;
            }

            if (currentUser && me) {
                try {
                    const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
                    if (me.aiUsageDate !== todayStr) {
                        updateDoc(userRef, { aiUsageDate: todayStr, aiUsageCount: 1 });
                    } else {
                        updateDoc(userRef, { aiUsageCount: increment(1) });
                    }
                } catch(e) { console.error("Quota update error:", e); }
            }
            // -------------------------

            const loadId = `msg-${Date.now()}`;
            hist.innerHTML += `
                <div id="${loadId}" class="is-typing bg-indigo-50 dark:bg-indigo-900/20 text-indigo-800 dark:text-indigo-200 p-4 rounded-2xl rounded-tl-none max-w-[85%] self-start flex flex-col font-medium min-w-[100px]">
                  <div id="text-${loadId}"><div class="dot-flashing my-2"></div></div>
                  <div id="timer-${loadId}" class="text-[10px] text-indigo-500/70 dark:text-indigo-400/70 font-mono text-right mt-1 self-end">0.0s</div>
                </div>
            `;
            hist.scrollTop = hist.scrollHeight;
            window.currentTypingBubble = document.getElementById(loadId);

            // Start Live Timer
            window.aiTimerStart = Date.now();
            if (window.aiTimerInterval) clearInterval(window.aiTimerInterval);
            window.aiTimerInterval = setInterval(() => {
                const timerEl = document.getElementById(`timer-${loadId}`);
                if (timerEl) {
                    timerEl.innerText = ((Date.now() - window.aiTimerStart) / 1000).toFixed(1) + 's';
                } else {
                    clearInterval(window.aiTimerInterval);
                }
            }, 100);

            // Add user message to AI history
            window.aiChatHistory.push({ role: "user", content: userTextRaw });

            // Bulletproof data extraction so the AI always gets the right name
            let resolvedUserContext = 'Anonymous Guest';
            if (currentUser) {
                const dispName = currentUser.customDisplayName || (me ? me.username || me.displayName : null) || 'Unknown';
                let bal = me?.balance;
                if (isNaN(bal) || bal === undefined) bal = 0;
                resolvedUserContext = `Name: ${dispName}\nRole: ${me?.role || 'user'}\nCoins/Balance: ${bal}\nStatus: ${me?.status || 'active'}\nIs VIP: ${me?.isVIP ? 'Yes' : 'No'}`;
            }

            // Post to Worker
            window.aiWorker.postMessage({
                action: 'chat',
                messages: window.aiChatHistory,
                userContext: resolvedUserContext,
                id: loadId
            });
        }
      }
    });

    window.generateAiApp = () => {
        if (!window.nexusAIGetProvider?.()) return showModal('AI Not Configured', 'A Store admin must assign an active Groq or Gemini API key to your account before AI Forge can generate code.');
        if (!window.aiReady) {
            showModal('AI Not Ready', 'The AI engine is still booting up. Please wait a moment.');
            return;
        }
        
        const inputEl = document.getElementById('ai-forge-input');
        const btn = document.getElementById('ai-forge-btn');
        const codeEditor = document.getElementById('app-code');
        const prompt = inputEl.value.trim();
        
        if (!prompt) {
            showModal('Empty Prompt', 'Please describe the app you want to generate first!');
            return;
        }
        
        btn.disabled = true;
        btn.innerHTML = '<i class="ph-bold ph-spinner animate-spin"></i> Generating...';
        
        codeEditor.value = '<!-- AI is analyzing your prompt and writing code. This may take 10-30 seconds... -->\n';
        
        // Hide preview while generating
        const frame = document.getElementById('ide-preview-frame');
        const placeholder = document.getElementById('ide-preview-placeholder');
        if (frame && placeholder) {
            frame.srcdoc = '';
            placeholder.classList.remove('hidden');
            placeholder.classList.add('flex');
            placeholder.innerHTML = '<i class="ph-fill ph-sparkle mb-2 text-4xl text-indigo-500 animate-pulse"></i><span class="text-indigo-400">AI Forge Building...</span><span class="text-xs font-normal opacity-70 mt-1">Generating your app</span>';
        }

        window.aiWorker.postMessage({
            action: 'generate_app',
            prompt: prompt,
            id: Date.now()
        });
        
        logActivity('UPLOAD', 'AI Forge', `Requested AI generation: ${prompt.substring(0, 30)}...`);
    };

    window.promptAiEdit = () => {
        if (!window.nexusAIGetProvider?.()) return showModal('AI Not Configured', 'A Store admin must assign an active Groq or Gemini API key to your account before AI Code Copilot can run.');
        if (!window.aiReady) return showModal('Not Ready', 'The AI engine is still booting up. Please wait.');
        const code = document.getElementById('app-code').value;
        if (!code || code.trim() === '' || code.includes('<!-- Write your HTML/CSS/JS app here -->')) {
            return showModal('No Code', 'You need to write or generate an app first before the AI can edit it!');
        }
        
        showPromptModal(
            'AI Code Copilot', 
            'What should the AI change or add to this code?', 
            'e.g. Make the background red, add a jump sound...', 
            'Execute Edit', 
            'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/30 text-white', 
            (val, modalId) => {
                if (!val) { document.getElementById(modalId).remove(); return; }
                document.getElementById(modalId).remove();
                
                const btn = document.querySelector('[data-click="promptAiEdit"]');
                if (btn) {
                    btn.innerHTML = '<i class="ph-bold ph-spinner animate-spin text-base"></i> Editing...';
                    btn.disabled = true;
                }
                
                // Hide preview while generating
                const frame = document.getElementById('ide-preview-frame');
                const placeholder = document.getElementById('ide-preview-placeholder');
                if (frame && placeholder) {
                    frame.srcdoc = '';
                    placeholder.classList.remove('hidden');
                    placeholder.classList.add('flex');
                    placeholder.innerHTML = '<i class="ph-fill ph-magic-wand mb-2 text-4xl text-indigo-500 animate-bounce"></i><span class="text-indigo-400">AI Rewriting Code...</span><span class="text-xs font-normal opacity-70 mt-1">Applying your modifications</span>';
                }

                window.aiWorker.postMessage({
                    action: 'generate_app',
                    prompt: `Modify the following HTML/JS code exactly according to this request: "${val}". ONLY output the modified complete raw HTML code. Do NOT wrap in markdown blocks.\n\nCode to modify:\n${code}`,
                    id: Date.now() + '_edit'
                });
                
                logActivity('UPLOAD', 'AI Copilot Edit', `AI edit requested: ${val.substring(0, 30)}...`);
        });
    };

    window.generateAiTheme = async () => {
        const promptInput = document.getElementById('ai-theme-prompt');
        const prompt = promptInput ? promptInput.value.trim() : '';
        if (!prompt) return showModal('Missing Vibe', 'Please describe the theme vibe you want!');
        if (!window.nexusAIGetProvider?.()) return showModal('AI Not Configured', 'A Store admin must assign an active Groq or Gemini API key to your account before AI theme generation can run.');
        
        const btn = document.querySelector('[data-click="generateAiTheme"]');
        if (btn) {
            btn.innerHTML = '<i class="ph-bold ph-spinner animate-spin text-lg"></i>';
            btn.disabled = true;
        }

        try {
            let content = await window.nexusAIRequest([
                { role: 'system', content: "You are a CSS theme generator. Return ONLY a valid JSON object matching the vibe the user describes. Keys must be exactly: 'accentRgb' (space-separated RGB values, e.g. '255 0 128'), and 'mode' ('dark' or 'light'). No markdown, just raw JSON." },
                { role: 'user', content: `Vibe: ${prompt}` }
            ], { json: true, maxOutputTokens: 256, temperature: 0.6 });
            
            // Clean markdown blocks if the model ignored the JSON-only instruction.
            content = content.trim();
            if (content.startsWith('```json')) content = content.substring(7);
            if (content.startsWith('```')) content = content.substring(3);
            if (content.endsWith('```')) content = content.substring(0, content.length - 3);
            
            let themeObj = JSON.parse(content.trim());
            
            if (themeObj.accentRgb) {
                const root = document.documentElement;
                root.style.setProperty('--theme-accent-400', themeObj.accentRgb);
                root.style.setProperty('--theme-accent-500', themeObj.accentRgb);
                root.style.setProperty('--theme-accent-600', themeObj.accentRgb);
            }
            
            if (themeObj.mode === 'light') {
                document.documentElement.classList.remove('dark');
            } else {
                document.documentElement.classList.add('dark');
            }
            
            // Reset background overrides just in case
            document.body.style.backgroundImage = 'none';
            document.body.classList.remove('bg-transparent');
            document.body.classList.add('bg-slate-50', 'dark:bg-slate-950');
            
            showToast('Vibe Applied', `Theme generated for "${prompt}"`, 'ph-palette', 'indigo');
            logActivity('ACCOUNT', 'AI Theme Gen', `Generated theme for: ${prompt}`);
            
            // Clear selections visually
            document.querySelectorAll('.accent-btn, .mode-btn').forEach(b => {
                b.classList.remove('ring-4', 'ring-offset-2', 'ring-offset-slate-100', 'dark:ring-offset-slate-900', 'ring-2', 'ring-indigo-500', 'bg-slate-100', 'dark:bg-slate-800', 'text-indigo-600', 'dark:text-indigo-400');
            });
            
        } catch (e) {
            console.error(e);
            showToast('Error', 'Failed to generate theme.', 'ph-warning-circle', 'red');
        } finally {
            if (btn) {
                btn.innerHTML = '<i class="ph-bold ph-palette"></i> Generate';
                btn.disabled = false;
            }
        }
    };

    window.generateAiReviewSummary = async (targetAppId) => {
        if (!window.nexusAIGetProvider?.()) return showModal('AI Not Configured', 'A Store admin must assign an active Groq or Gemini API key to your account before review summaries can run.');
        const container = document.getElementById('ai-review-summary-container');
        const btn = document.querySelector(`[data-click="generateAiReviewSummary"]`);
        
        const reviews = await nexusLoadReviewsForApp(targetAppId);
        if (reviews.length === 0) {
            return showModal('Not Enough Data', 'There are no user reviews to summarize yet!');
        }
        
        if (btn) { 
            btn.innerHTML = '<i class="ph-bold ph-spinner animate-spin text-lg"></i> Analyzing...'; 
            btn.disabled = true; 
        }
        
        container.classList.remove('hidden');
        container.innerHTML = '<div class="p-6 bg-indigo-50 dark:bg-indigo-900/20 rounded-[2rem] animate-pulse text-indigo-500 font-bold text-center border border-indigo-200 dark:border-indigo-800/50 shadow-inner flex flex-col items-center gap-2"><i class="ph-fill ph-sparkle text-3xl"></i> Reading all reviews...</div>';

        try {
            // Read up to 20 recent reviews to fit within reasonable context limits
            const reviewsText = reviews.slice(0, 20).map(r => `Rating: ${r.rating}/5 - ${r.text}`).join('\n');
            const summary = await window.nexusAIRequest([
                { role: 'system', content: "You are a helpful app store assistant. Summarize the following user reviews into a short, friendly 2-sentence consensus. Then, on a new line, list ONE major 'Pro' and ONE major 'Con'. Be concise." },
                { role: 'user', content: reviewsText }
            ], { maxOutputTokens: 500, temperature: 0.35 });
            
            container.innerHTML = `
                <div class="p-6 sm:p-8 bg-gradient-to-r from-indigo-500/10 to-purple-500/10 border border-indigo-500/30 rounded-[2rem] shadow-inner relative overflow-hidden animate-zoom-in">
                    <div class="absolute -right-4 -top-4 text-indigo-500/10"><i class="ph-fill ph-sparkle text-7xl"></i></div>
                    <h4 class="font-black text-xl text-indigo-600 dark:text-indigo-400 mb-3 flex items-center gap-2 relative z-10"><i class="ph-fill ph-sparkle"></i> AI Consensus</h4>
                    <p class="text-sm sm:text-base font-medium text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed relative z-10">${sanitizeHTML(summary)}</p>
                </div>
            `;
            logActivity('REVIEW', 'AI Summary', `Generated review summary for app ${targetAppId}`);
        } catch(e) {
            console.error(e);
            container.innerHTML = `<div class="text-red-500 font-bold p-4 bg-red-50 dark:bg-red-900/20 rounded-[2rem] text-center">${sanitizeHTML(e?.message || 'Failed to generate summary.')}</div>`;
        } finally {
            if (btn) { 
                btn.innerHTML = '<i class="ph-fill ph-check text-lg"></i> Analysis Complete'; 
                setTimeout(() => {
                    btn.innerHTML = '<i class="ph-fill ph-sparkle text-lg"></i> AI Summary'; 
                    btn.disabled = false;
                }, 3000);
            }
        }
    };

    document.getElementById('ad-image-input').addEventListener('change', async (e) => {
        const file = e.target.files?.[0];
        if (file) {
            currentAdImageBase64 = await compressImage(file, 800, 0.85);
            document.getElementById('ad-image-preview').src = currentAdImageBase64;
            document.getElementById('ad-image-preview').classList.remove('hidden');
            document.getElementById('ad-image-placeholder').classList.add('hidden');
        }
    });

    window.submitCreateAd = async (e) => {
        e.preventDefault();
        if (!currentUser) {
            showModal('Sign In Required', 'Please sign in before publishing an ad.');
            return;
        }

        const text = document.getElementById('ad-text')?.value?.trim() || '';
        const targetAppId = document.getElementById('ad-target-app-id')?.value;
        const btn = document.getElementById('create-ad-submit-btn');
        if (!targetAppId) {
            showModal('Choose an App', 'Choose the app you want to promote and try again.');
            return;
        }
        if (!text) {
            showModal('Missing Tagline', 'Enter a short tagline for your ad.');
            return;
        }

        if (btn) {
            btn.disabled = true;
            btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i> Publishing...';
        }

        try {
            await window.publishPromotedAd({
                targetAppId,
                text,
                imageUrl: currentAdImageBase64
            });

            const modal = document.getElementById('create-ad-modal');
            if (modal) {
                modal.classList.add('hidden');
                modal.classList.remove('flex');
            }
            const form = document.getElementById('create-ad-form');
            if (form) form.reset();
            currentAdImageBase64 = null;
            const imageInput = document.getElementById('ad-image-input');
            if (imageInput) imageInput.value = '';
            const preview = document.getElementById('ad-image-preview');
            const placeholder = document.getElementById('ad-image-placeholder');
            if (preview) {
                preview.removeAttribute('src');
                preview.classList.add('hidden');
            }
            if (placeholder) placeholder.classList.remove('hidden');
            showToast('Ad Published!', 'The selected app is now being promoted across NexusStore.', 'ph-megaphone', 'yellow');
        } catch (err) {
            console.error('Ad creation error:', err);
            if (err?.message === 'INSUFFICIENT_NEXUS_COINS') {
                showModal('Insufficient Funds', 'You need 10,000 Nexus Coins to run an ad. No coins were deducted.');
            } else {
                showModal('Could Not Publish Ad', sanitizeHTML(err?.message || 'Something went wrong. No coins were deducted unless the transaction completed.'));
            }
        } finally {
            if (btn) {
                btn.disabled = false;
                btn.innerHTML = 'Pay 10,000 <i class="ph-fill ph-coin"></i> & Publish';
            }
        }
    };
