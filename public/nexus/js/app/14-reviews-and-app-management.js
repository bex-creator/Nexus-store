'use strict';
    // Dismiss the monthly feedback prompt locally first so a slow or denied
    // Firestore write can never trap the visitor behind the overlay.
    window.dismissMonthlyFeedback = (month) => {
        const feedbackMonth = month || window._currentFeedbackMonth || new Date().toISOString().slice(0, 7);
        try { localStorage.setItem(`nexus_monthly_feedback_dismissed_${feedbackMonth}`, '1'); } catch (_) {}
        const modal = document.getElementById('monthly-feedback-modal');
        if (modal) {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
        }
    };

    window.submitMonthlyFeedback = async () => {
        const input = document.getElementById('monthly-feedback-text');
        const text = String(input?.value || '').trim();
        if (!text) {
            showModal('Wait!', 'Please write a quick suggestion or feedback before submitting!');
            input?.focus();
            return;
        }

        const feedbackMonth = window._currentFeedbackMonth || new Date().toISOString().slice(0, 7);
        const draftKey = `nexus_monthly_feedback_draft_${feedbackMonth}`;
        try { localStorage.setItem(draftKey, text); } catch (_) {}
        window.dismissMonthlyFeedback(feedbackMonth);

        if (!currentUser || !db || !appId) {
            showToast('Feedback saved on this device', 'Sign in and submit it from the feedback page to send it to the admins.', 'ph-info', 'amber');
            return;
        }

        try {
            await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'feedback'), {
                uid: currentUser.uid,
                author: currentUser.customDisplayName || 'User',
                text: `[Monthly Check-in] ${text}`,
                timestamp: Date.now()
            });
            try { localStorage.removeItem(draftKey); } catch (_) {}
            showToast('Thanks!', 'Your feedback has been sent directly to the admins.', 'ph-check-circle', 'indigo');

            // Preference sync is best-effort; the local dismissal already keeps
            // the dialog closed if the write is denied or the connection drops.
            try {
                const userPrefsRef = doc(db, 'artifacts', appId, 'users', currentUser.uid, 'preferences', 'general');
                await setDoc(userPrefsRef, { lastFeedbackMonth: feedbackMonth }, { merge: true });
            } catch (preferenceError) {
                console.warn('Monthly feedback preference could not be synced:', preferenceError);
            }
        } catch (error) {
            console.error('Monthly feedback could not be sent:', error);
            showToast('Feedback kept as a draft', 'The dialog was closed. Your idea is saved on this device, but it could not be sent yet.', 'ph-info', 'amber');
        }
    };

    window.skipMonthlyFeedback = async () => {
        const feedbackMonth = window._currentFeedbackMonth || new Date().toISOString().slice(0, 7);
        window.dismissMonthlyFeedback(feedbackMonth);
        if (!currentUser || !db || !appId) return;
        try {
            const userPrefsRef = doc(db, 'artifacts', appId, 'users', currentUser.uid, 'preferences', 'general');
            await setDoc(userPrefsRef, { lastFeedbackMonth: feedbackMonth }, { merge: true });
        } catch (error) {
            console.warn('Monthly feedback dismissal could not be synced:', error);
        }
    };

    window.setReviewRating = (rating) => {
      currentReviewRating = rating;
      for(let i=1; i<=5; i++) {
        const star = document.getElementById(`star-${i}`);
        if(star) {
          if(i <= rating) {
            star.classList.replace('ph', 'ph-fill');
            star.classList.remove('text-slate-300', 'dark:text-slate-600');
            star.classList.add('text-yellow-400');
          } else {
            star.classList.replace('ph-fill', 'ph');
            star.classList.remove('text-yellow-400');
            star.classList.add('text-slate-300', 'dark:text-slate-600');
          }
        }
      }
    };

    window.submitReview = async (e, targetAppId) => {
      e.preventDefault();
      if (!currentUser) {
        showModal('Not Logged In', 'You must sign in to leave a review.');
        return;
      }
      if (currentUserStatus !== 'active') {
        showModal('Account Not Active', 'Your account must be active to post a review.');
        return;
      }
      if (!checkRateLimit('postReview', 5000)) return;

      const textInput = document.getElementById('review-text-input');
      const text = String(textInput?.value || '').trim();
      const rating = Math.max(1, Math.min(5, Number(currentReviewRating) || 5));
      if (!text) {
        textInput?.focus();
        return;
      }
      if (text.length > 2000) {
        showModal('Review Too Long', 'Reviews must be 2,000 characters or fewer.');
        return;
      }
      const appIdForReview = String(targetAppId || '');
      if (!appIdForReview) {
        showModal('App Not Found', 'Open the app details again and try posting your review.');
        return;
      }

      const btn = document.getElementById('submit-review-btn');
      if (btn) { btn.disabled = true; btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i> Saving locally…'; }
      const reviewTimestamp = Date.now();
      const authorName = String(currentUser.customDisplayName || currentUser.displayName || currentUser.email?.split('@')[0] || 'User').slice(0, 120);
      const randomPart = (window.crypto?.randomUUID?.() || `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
      const localReviewId = `local_${String(currentUser.uid).slice(0, 48)}_${reviewTimestamp}_${randomPart}`;
      const reviewItem = { id: localReviewId, targetAppId: appIdForReview, uid: currentUser.uid, author: authorName, rating, text, timestamp: reviewTimestamp, syncState: 'pending' };
      const existingRows = appReviews.filter(r => String(r.targetAppId) === appIdForReview);
      const localSaved = nexusMergeReviewsForApp(appIdForReview, [reviewItem, ...existingRows]);
      nexusLoadedReviewTimes.set(appIdForReview, Date.now());
      void nexusWriteOfflineSnapshot(`reviews_for_app_${appIdForReview}`, appReviews.filter(r => String(r.targetAppId) === appIdForReview), true);

      if (textInput) textInput.value = '';
      currentReviewRating = 5;
      try { renderDetails(appIdForReview); } catch (renderError) { console.warn('Local review saved, but the details view did not refresh cleanly:', renderError); }

      // Sync uses the same stable review ID on every retry, so an uncertain network result cannot create duplicates.
      let syncResult = { synced: 0, pending: 1 };
      try { syncResult = await nexusSyncPendingReviewsForApp(appIdForReview); }
      catch (syncError) { console.warn('Review is stored locally and will retry later:', syncError); }
      if (syncResult.synced > 0) {
        try { renderDetails(appIdForReview); } catch (renderError) { console.warn('Review synced, but the status label did not refresh:', renderError); }
      }
      try { logActivity('REVIEW', 'Posted Review', `Reviewed app ${appIdForReview}`); } catch (activityError) { console.warn('Review saved, but activity logging failed:', activityError); }
      if (btn) { btn.disabled = false; btn.innerHTML = 'Post Review'; }

      if (!localSaved) {
        showToast('Review sync needed', 'The review could not be written to this browser’s local storage. Firebase sync will be attempted when available.', 'ph-warning-circle', 'amber');
      } else if (syncResult.pending > 0) {
        showToast('Saved on this device', 'Your review is stored locally and will sync to the Store when Firebase is available.', 'ph-device-mobile', 'amber');
      } else {
        showToast('Review posted', 'Your review was saved on this device and synced to the Store.', 'ph-check-circle', 'emerald');
      }
    };

    window.deleteReview = (reviewId) => {
      const reviewRecord = appReviews.find(review => String(review.id) === String(reviewId));
      const reviewAppId = String(reviewRecord?.targetAppId || selectedAppId || '');
      const modalId = `modal-${Date.now()}`;
      const modalHtml = `
        <div id="${modalId}" class="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4">
          <div class="bg-white dark:bg-slate-900 rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-zoom-in">
            <h3 class="text-2xl font-black mb-2 text-slate-900 dark:text-white">Delete Review?</h3>
            <p class="text-slate-500 mb-8 font-medium">This action cannot be undone.</p>
            <div class="flex gap-4">
              <button data-click="closeModal" data-arg="${modalId}" class="flex-1 px-4 py-3 rounded-xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white transition-colors">Cancel</button>
              <button id="confirm-btn-${modalId}" class="flex-1 px-4 py-3 rounded-xl font-bold bg-red-500 hover:bg-red-600 text-white shadow-lg transition-all">Delete</button>
            </div>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', modalHtml);

      document.getElementById(`confirm-btn-${modalId}`).addEventListener('click', async () => {
        const btn = document.getElementById(`confirm-btn-${modalId}`);
        btn.disabled = true;
        btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i>';
        try {
          if (reviewRecord?.syncState !== 'pending') {
            if (!db || !appId || !navigator.onLine) throw new Error('Connect to the internet before deleting a review that has already synced.');
            await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'app_reviews', reviewId));
          }
          if (reviewAppId) {
            const remaining = appReviews.filter(review => String(review.id) !== String(reviewId) && String(review.targetAppId) === reviewAppId);
            nexusMergeReviewsForApp(reviewAppId, remaining);
            void nexusWriteOfflineSnapshot(`reviews_for_app_${reviewAppId}`, remaining, true);
            if (currentView === 'details' && String(selectedAppId) === reviewAppId) renderDetails(reviewAppId);
          }
          document.getElementById(modalId).remove();
          showToast('Deleted', 'Review has been removed from this device and the Store.', 'ph-trash', 'slate');
        } catch(e) { console.error(e); btn.innerHTML = 'Error'; showToast('Could not delete review', e?.message || 'Please try again when online.', 'ph-warning-circle', 'amber'); }
      });
    };

    window.deleteApp = async (targetAppId) => {
      if (document.getElementById('delete-modal')) return;
      
      const modalHtml = `
        <div id="delete-modal" class="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/50 backdrop-blur-sm px-4">
          <div class="bg-white dark:bg-slate-900 rounded-[2rem] p-8 max-w-sm w-full shadow-2xl border border-slate-100 dark:border-slate-800 animate-zoom-in">
            <h3 class="text-2xl font-black mb-2 text-slate-900 dark:text-white">Delete App?</h3>
            <p class="text-slate-500 mb-8 font-medium">Are you sure you want to permanently delete this app? This action cannot be undone.</p>
            <div class="flex gap-4">
              <button data-click="closeModal" data-arg="delete-modal" class="flex-1 px-4 py-3 rounded-xl font-bold bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white transition-colors">Cancel</button>
              <button id="confirm-delete" class="flex-1 px-4 py-3 rounded-xl font-bold bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/30 transition-all">Delete</button>
            </div>
          </div>
        </div>
      `;
      document.body.insertAdjacentHTML('beforeend', modalHtml);

      document.getElementById('confirm-delete').addEventListener('click', async () => {
        const btn = document.getElementById('confirm-delete');
        btn.innerHTML = '<i class="ph ph-spinner animate-spin"></i>';
        btn.disabled = true;
        try {
          const app = window.apps.find(a => a.id === targetAppId);
          await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', targetAppId));
          if(app) logActivity('DELETE', app.title, 'Deleted app from the store.');
          
          document.getElementById('delete-modal').remove();
          navigate(isFromAdmin ? 'admin' : 'home');
        } catch (err) {
          console.error("Error deleting app:", err);
          btn.innerHTML = 'Error';
        }
      });
    };
