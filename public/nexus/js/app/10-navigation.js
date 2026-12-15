'use strict';
    window.navigate = function(viewName, targetData = null) {
      if (viewName === 'admin') {
        if (!window.isAuthorizedAdmin) {
            return;
        }
      }

      if (viewName === 'upload' && currentView === 'admin') {
        isFromAdmin = true;
      } else if (viewName !== 'upload') {
        isFromAdmin = false;
      }

      // Cancel playtime reward timer if user navigates away to browse the store
      if (playTimer) {
          clearTimeout(playTimer);
          playTimer = null;
      }

      if (viewName !== 'profile') nexusStopViewedProfile();
      currentView = viewName;
      selectedAppId = targetData;
      if (viewName !== 'details') {
        window.selectedAppVersion = null;
        window.selectedAppVersionAppId = null;
      }
      if (viewName !== 'admin') window.nexusStopAdminListeners?.(); 
      
      Object.keys(views).forEach(key => {
        if (key === viewName) {
          views[key].classList.remove('hidden');
          views[key].classList.add('block');
        } else {
          views[key].classList.remove('block');
          views[key].classList.add('hidden');
        }
      });

      if (viewName === 'home') {
        searchContainer.classList.remove('hidden');
        renderHome();
      } else {
        if (window.adRotationInterval) clearInterval(window.adRotationInterval);
        
        if (viewName === 'details' && targetData) {
          if (String(window.selectedAppVersionAppId || '') !== String(targetData)) {
            window.selectedAppVersion = null;
            window.selectedAppVersionAppId = String(targetData);
          }
          renderDetails(targetData);
          void nexusLoadReviewsForApp(targetData).then(() => {
            if (currentView === 'details' && String(selectedAppId) === String(targetData)) renderDetails(targetData);
          });
        } else if (viewName === 'profile' && targetData) {
          renderProfile(targetData);
        } else if (viewName === 'admin') {
          window.nexusSetupAdminListeners?.();
          renderAdmin();
        } else if (viewName === 'leaderboard') {
          renderLeaderboard();
        } else if (viewName === 'events') {
          void window.renderCreationEvents();
        } else if (viewName === 'hub') {
          window.renderNexusHub();
        } else if (viewName === 'upload') {
          window.switchUploadTab('app'); // Reset to default App Upload tab
          setTimeout(() => window.nexusRefreshPublishingStudio?.(), 0);
          
          if (currentUserStatus === 'suspended' || currentUserStatus === 'banned') {
            showModal("Account Restricted", `Your account is currently ${currentUserStatus}. You cannot publish or edit apps.`);
            navigate('home');
            return;
          }

          if (targetData) {
            editingAppId = targetData;
            const app = window.apps.find(a => a.id === targetData);
            document.getElementById('upload-title').textContent = 'Edit App';
            document.getElementById('btn-submit').innerHTML = '<i class="ph-fill ph-floppy-disk text-xl"></i> Save Changes';
            
            document.getElementById('app-title').value = app.title;
            document.getElementById('app-developer').value = app.developer;
            document.getElementById('app-category').value = app.category;
            document.getElementById('app-visibility').value = app.visibility || 'public';
            document.getElementById('app-price').value = app.price || 0;
            document.getElementById('app-dynamic-pricing').checked = app.dynamicPricing || false;
            document.getElementById('app-version').value = app.version || '1.0.0';
            document.getElementById('app-changelog').value = app.changelog || '';
            document.getElementById('app-description').value = app.description;
            document.getElementById('app-privacy-policy-url').value = app.privacyPolicyUrl || '';
            document.getElementById('app-external-links').value = Array.isArray(app.externalLinks) ? app.externalLinks.join('\n') : '';
            document.getElementById('app-allow-download').checked = app.allowDownload !== false;
            
            document.getElementById('btn-auto-changelog').classList.remove('hidden');
            document.getElementById('btn-auto-changelog').classList.add('inline-flex');
            window.updatePublishRollbackButton?.();
            
            document.getElementById('app-release-mode').value = app.releaseStatus === 'comingSoon' ? 'comingSoon' : (app.releaseStatus === 'betaOnly' ? 'beta' : 'public');
            document.getElementById('app-release-date').value = app.releaseDate || '';
            document.getElementById('app-beta-testers').value = ''; // Beta invites are per-release and are kept private; re-enter emails for each beta publish.
            payloadType = ['code', 'url'].includes(app.payloadType) ? app.payloadType : 'code';
            if (payloadType === 'url') {
              document.getElementById('app-url').value = app.appUrl || '';
              document.getElementById('app-code').value = '';
            } else {
              document.getElementById('app-code').value = app.code || '';
              document.getElementById('app-url').value = '';
            }
            updatePayloadToggleUI();

            iconPreviewBase64 = app.icon;
            appPageBackgroundBase64 = nexusSafeAppPageBackground(app.pageBackground) || null;
            appPageThemeColors = app.pageThemeColors && typeof app.pageThemeColors === 'object' ? {
              accent: typeof app.pageThemeColors.accent === 'string' && /^#[0-9a-f]{6}$/i.test(app.pageThemeColors.accent) ? app.pageThemeColors.accent : '#22d3ee',
              secondary: typeof app.pageThemeColors.secondary === 'string' && /^#[0-9a-f]{6}$/i.test(app.pageThemeColors.secondary) ? app.pageThemeColors.secondary : '#6366f1'
            } : null;
            if (iconPreviewBase64) {
              document.getElementById('icon-preview').src = iconPreviewBase64;
              document.getElementById('icon-preview').classList.remove('hidden');
              document.getElementById('icon-placeholder').classList.add('hidden');
            } else {
              document.getElementById('icon-preview').classList.add('hidden');
              document.getElementById('icon-placeholder').classList.remove('hidden');
            }
            
            screenshotsBase64 = app.screenshots || [];
            if (screenshotsBase64.length > 0) {
              const previewContainer = document.getElementById('screenshots-preview');
              previewContainer.innerHTML = screenshotsBase64.map(src => 
                `<img src="${src}" class="h-32 w-auto rounded-2xl object-cover shadow-md border border-slate-200 dark:border-slate-700" />`
              ).join('');
              previewContainer.classList.remove('hidden');
              document.getElementById('screenshots-placeholder').classList.add('hidden');
            } else {
              document.getElementById('screenshots-preview').classList.add('hidden');
              document.getElementById('screenshots-placeholder').classList.remove('hidden');
            }
          } else {
            editingAppId = null;
            document.getElementById('upload-title').textContent = 'Publish to NexusStore';
            document.getElementById('btn-submit').innerHTML = '<i class="ph-fill ph-lightning text-xl"></i> Publish App';
            document.getElementById('upload-form').reset();
            
            document.getElementById('btn-auto-changelog').classList.remove('hidden');
            document.getElementById('btn-auto-changelog').classList.add('inline-flex');
            document.getElementById('nexus-publish-rollback-card')?.classList.add('hidden');
            
            if (currentUser && currentUser.customDisplayName) {
               document.getElementById('app-developer').value = currentUser.customDisplayName;
            }
            document.getElementById('app-price').value = '0';
            document.getElementById('app-dynamic-pricing').checked = false;
            document.getElementById('app-version').value = '1.0.0';
            document.getElementById('app-changelog').value = 'Initial Release';
            document.getElementById('app-allow-download').checked = true;
            document.getElementById('app-release-mode').value = 'public';
            document.getElementById('app-release-date').value = '';
            document.getElementById('app-beta-testers').value = '';
            document.getElementById('app-privacy-policy-url').value = '';
            document.getElementById('app-external-links').value = '';

            iconPreviewBase64 = null;
            screenshotsBase64 = [];
            appPageBackgroundBase64 = null;
            appPageThemeColors = null;
            document.getElementById('icon-preview').classList.add('hidden');
            document.getElementById('icon-placeholder').classList.remove('hidden');
            document.getElementById('screenshots-preview').classList.add('hidden');
            document.getElementById('screenshots-placeholder').classList.remove('hidden');
            payloadType = 'code';
            updatePayloadToggleUI();
          }
          setTimeout(() => window.nexusRefreshPublishingStudio?.(), 0);
        }
      }
      
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    searchInput.addEventListener('input', (e) => {
      nexusAiPriceFilter = 'all';
      searchQuery = e.target.value;
      const clearBtn = document.getElementById('clear-search-btn');
      if (clearBtn) {
          if (searchQuery.length > 0) clearBtn.classList.remove('hidden');
          else clearBtn.classList.add('hidden');
      }
      if (currentView !== 'home') {
        window.navigate('home');
      } else {
        renderHome();
      }
    });

    window.setSort = (val) => {
        selectedSort = val;
        renderHome();
    };
