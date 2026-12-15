'use strict';
    const nexusLoadedReviewTimes = new Map();
    const nexusReviewLoads = new Map();
    const nexusReviewSyncs = new Map();
    const NEXUS_REVIEW_CACHE_TTL_MS = 15 * 60 * 1000;
    const NEXUS_LOCAL_REVIEW_KEY = `nexus_store_reviews_v1_${appId}`;
    const NEXUS_LOCAL_REVIEW_MAX_CHARS = 1900000; // Keep a safe localStorage budget; IndexedDB holds the full review archive.

    const nexusReadLocalReviewStore = () => {
      try {
        const parsed = JSON.parse(localStorage.getItem(NEXUS_LOCAL_REVIEW_KEY) || '{}');
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
      } catch (_) { return {}; }
    };
    const nexusReadLocalReviewsForApp = (targetAppId) => {
      const bucket = nexusReadLocalReviewStore()[String(targetAppId || '')];
      return bucket && Array.isArray(bucket.reviews) ? bucket.reviews : [];
    };
    const nexusPersistLocalReviewStore = (store, keepAppId = '') => {
      try {
        let payload = JSON.stringify(store);
        if (payload.length > NEXUS_LOCAL_REVIEW_MAX_CHARS) {
          // Trim oldest already-synced reviews first, keeping every pending review and
          // retaining a few recent reviews for each app instead of deleting app buckets.
          const candidates = [];
          Object.entries(store).forEach(([id, bucket]) => {
            (Array.isArray(bucket?.reviews) ? bucket.reviews : []).forEach(review => {
              if (review?.syncState !== 'pending') candidates.push({ id, reviewId: String(review.id), timestamp: Number(review.timestamp) || 0 });
            });
          });
          candidates.sort((a, b) => a.timestamp - b.timestamp);
          for (const candidate of candidates) {
            if (payload.length <= NEXUS_LOCAL_REVIEW_MAX_CHARS) break;
            const bucket = store[candidate.id];
            if (!bucket || candidate.id === String(keepAppId) && (bucket.reviews || []).length <= 1) continue;
            bucket.reviews = (bucket.reviews || []).filter(review => String(review.id) !== candidate.reviewId);
            if (!bucket.reviews.length) delete store[candidate.id];
            payload = JSON.stringify(store);
          }
        }
        if (payload.length > NEXUS_LOCAL_REVIEW_MAX_CHARS) {
          console.warn('The localStorage review cache reached its size limit; the full review archive will remain in IndexedDB when available.');
          return false;
        }
        localStorage.setItem(NEXUS_LOCAL_REVIEW_KEY, payload);
        return true;
      } catch (error) {
        console.warn('Nexus could not save the local review cache:', error);
        return false;
      }
    };
    const nexusWriteLocalReviewsForApp = (targetAppId, reviews) => {
      const id = String(targetAppId || '');
      if (!id) return false;
      const normalized = (Array.isArray(reviews) ? reviews : []).filter(review => review && review.id).map(review => ({
        id: String(review.id),
        targetAppId: id,
        uid: String(review.uid || ''),
        author: String(review.author || 'User').slice(0, 120),
        rating: Math.max(1, Math.min(5, Number(review.rating) || 5)),
        text: String(review.text || '').slice(0, 2000),
        timestamp: Number(review.timestamp) || Date.now(),
        syncState: review.syncState === 'pending' ? 'pending' : 'saved'
      })).sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
      const store = nexusReadLocalReviewStore();
      store[id] = { updatedAt: Date.now(), reviews: normalized };
      return nexusPersistLocalReviewStore(store, id);
    };
    const nexusUniqueReviewRows = (...groups) => {
      const byId = new Map();
      groups.flat().filter(Boolean).forEach(review => {
        if (!review.id) return;
        const key = String(review.id);
        byId.set(key, { ...(byId.get(key) || {}), ...review, id: key });
      });
      return [...byId.values()].sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
    };
    const nexusMergeReviewsForApp = (targetAppId, reviews) => {
      const id = String(targetAppId);
      const merged = nexusUniqueReviewRows(reviews || []);
      appReviews = [...appReviews.filter(review => String(review.targetAppId) !== id), ...merged]
        .sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
      return nexusWriteLocalReviewsForApp(id, merged);
    };

    // Hydrate locally saved reviews immediately; detail pages no longer need a first cloud visit.
    try {
      const initialLocalReviews = nexusReadLocalReviewStore();
      Object.entries(initialLocalReviews).forEach(([id, bucket]) => {
        const rows = Array.isArray(bucket?.reviews) ? bucket.reviews : [];
        if (rows.length) {
          appReviews = nexusUniqueReviewRows(appReviews, rows.map(review => ({ ...review, targetAppId: id })));
          nexusLoadedReviewTimes.set(id, Number(bucket.updatedAt) || Date.now());
        }
      });
    } catch (error) { console.warn('Could not hydrate local Nexus reviews:', error); }

    async function nexusSyncPendingReviewsForApp(targetAppId) {
      const id = String(targetAppId || '');
      if (!id || !currentUser || !db || !appId || !navigator.onLine) return { synced: 0, pending: nexusReadLocalReviewsForApp(id).filter(r => r.syncState === 'pending').length };
      if (nexusReviewSyncs.has(id)) return nexusReviewSyncs.get(id);
      const promise = (async () => {
        let synced = 0;
        const localRows = nexusReadLocalReviewsForApp(id);
        const pendingRows = localRows.filter(review => review.syncState === 'pending' && review.uid === currentUser.uid);
        for (const review of pendingRows) {
          try {
            // A stable document ID makes retries idempotent after a lost network response.
            const reviewRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'app_reviews'), String(review.id));
            await setDoc(reviewRef, {
              targetAppId: id,
              uid: review.uid,
              author: review.author,
              rating: review.rating,
              text: review.text,
              timestamp: review.timestamp
            });
            const latest = nexusReadLocalReviewsForApp(id).map(row => row.id === review.id ? { ...row, syncState: 'saved' } : row);
            nexusMergeReviewsForApp(id, latest);
            synced++;
          } catch (error) {
            console.warn('A locally saved review is still waiting to sync:', error);
          }
        }
        const finalRows = nexusReadLocalReviewsForApp(id);
        void nexusWriteOfflineSnapshot(`reviews_for_app_${id}`, finalRows, true);
        return { synced, pending: finalRows.filter(r => r.syncState === 'pending' && r.uid === currentUser.uid).length };
      })().finally(() => nexusReviewSyncs.delete(id));
      nexusReviewSyncs.set(id, promise);
      return promise;
    }

    async function nexusLoadReviewsForApp(targetAppId, force = false) {
      const id = String(targetAppId || '');
      if (!id) return [];
      const local = nexusReadLocalReviewsForApp(id);
      if (local.length) nexusMergeReviewsForApp(id, local);
      const existing = appReviews.filter(review => String(review.targetAppId) === id);
      const loadedAt = nexusLoadedReviewTimes.get(id) || 0;
      if (!force && loadedAt && Date.now() - loadedAt < NEXUS_REVIEW_CACHE_TTL_MS) {
        void nexusSyncPendingReviewsForApp(id);
        return existing;
      }
      if (nexusReviewLoads.has(id)) return nexusReviewLoads.get(id);
      const promise = (async () => {
        const cacheKey = `reviews_for_app_${id}`;
        const cached = await nexusReadOfflineSnapshot(cacheKey);
        if (!force && cached && Date.now() - (Number(cached.updatedAt) || 0) < NEXUS_REVIEW_CACHE_TTL_MS) {
          const combined = nexusUniqueReviewRows(cached.data || [], nexusReadLocalReviewsForApp(id));
          nexusMergeReviewsForApp(id, combined);
          nexusLoadedReviewTimes.set(id, Number(cached.updatedAt) || Date.now());
          void nexusSyncPendingReviewsForApp(id);
          return combined;
        }
        if (!navigator.onLine || !db) {
          if (cached) {
            const combined = nexusUniqueReviewRows(cached.data || [], nexusReadLocalReviewsForApp(id));
            nexusMergeReviewsForApp(id, combined);
            nexusLoadedReviewTimes.set(id, Number(cached.updatedAt) || Date.now());
            return combined;
          }
          return existing;
        }
        const snapshot = await getDocs(query(collection(db, 'artifacts', appId, 'public', 'data', 'app_reviews'), where('targetAppId', '==', id)));
        const cloudReviews = snapshot.docs.map(reviewDoc => ({ id: reviewDoc.id, ...reviewDoc.data(), syncState: 'saved' }));
        const pendingLocal = nexusReadLocalReviewsForApp(id).filter(review => review.syncState === 'pending');
        const reviews = nexusUniqueReviewRows(cloudReviews, pendingLocal);
        nexusMergeReviewsForApp(id, reviews);
        nexusLoadedReviewTimes.set(id, Date.now());
        void nexusWriteOfflineSnapshot(cacheKey, reviews, true);
        void nexusSyncPendingReviewsForApp(id);
        return reviews;
      })().catch(error => {
        console.warn(`Could not load reviews for app ${id}:`, error);
        return appReviews.filter(review => String(review.targetAppId) === id);
      }).finally(() => nexusReviewLoads.delete(id));
      nexusReviewLoads.set(id, promise);
      return promise;
    }

    async function nexusLoadReviewsForApps(targetAppIds) {
      const ids = [...new Set((targetAppIds || []).map(String).filter(Boolean))];
      const now = Date.now();
      const pending = [];
      for (const id of ids) {
        const local = nexusReadLocalReviewsForApp(id);
        if (local.length) nexusMergeReviewsForApp(id, local);
        const loadedAt = nexusLoadedReviewTimes.get(id) || 0;
        if (loadedAt && now - loadedAt < NEXUS_REVIEW_CACHE_TTL_MS) {
          void nexusSyncPendingReviewsForApp(id);
          continue;
        }
        const cached = await nexusReadOfflineSnapshot(`reviews_for_app_${id}`);
        if (cached && now - (Number(cached.updatedAt) || 0) < NEXUS_REVIEW_CACHE_TTL_MS) {
          const combined = nexusUniqueReviewRows(cached.data || [], local);
          nexusMergeReviewsForApp(id, combined);
          nexusLoadedReviewTimes.set(id, Number(cached.updatedAt) || now);
          void nexusSyncPendingReviewsForApp(id);
        } else if (navigator.onLine && db) {
          pending.push(id);
        }
      }
      // Batch reviews for the developer's own apps into Firestore `in` queries (max 30 IDs each).
      // Result rows are the only reviews fetched; unrelated apps' reviews are never downloaded.
      for (let index = 0; index < pending.length; index += 30) {
        const chunk = pending.slice(index, index + 30);
        try {
          const snapshot = await getDocs(query(
            collection(db, 'artifacts', appId, 'public', 'data', 'app_reviews'),
            where('targetAppId', 'in', chunk)
          ));
          const rows = snapshot.docs.map(reviewDoc => ({ id: reviewDoc.id, ...reviewDoc.data(), syncState: 'saved' }));
          for (const id of chunk) {
            const cloudRows = rows.filter(review => String(review.targetAppId) === id);
            const pendingLocal = nexusReadLocalReviewsForApp(id).filter(review => review.syncState === 'pending');
            const reviews = nexusUniqueReviewRows(cloudRows, pendingLocal);
            nexusMergeReviewsForApp(id, reviews);
            nexusLoadedReviewTimes.set(id, Date.now());
            void nexusWriteOfflineSnapshot(`reviews_for_app_${id}`, reviews, true);
            void nexusSyncPendingReviewsForApp(id);
          }
        } catch (error) {
          console.warn('Could not batch-load reviews for selected apps:', error);
        }
      }
      return ids.map(id => appReviews.filter(review => String(review.targetAppId) === id));
    }

    let nexusAllReviewsSyncPromise = null;
    const NEXUS_ALL_REVIEWS_SYNC_KEY = `nexus_all_reviews_last_sync_v1_${appId}`;
    let nexusAllReviewsSyncedAt = Number(localStorage.getItem(NEXUS_ALL_REVIEWS_SYNC_KEY)) || 0;
    async function nexusSyncAllReviews(force = false) {
      if (!currentUser || !db || !appId || !navigator.onLine) {
        return { synced: 0, reviews: appReviews.length, offline: true };
      }
      if (nexusAllReviewsSyncPromise) return nexusAllReviewsSyncPromise;

      const work = (async () => {
        let uploaded = 0;
        // Flush all locally queued reviews for this account first, even when the cloud archive is fresh.
        const localBefore = nexusReadLocalReviewStore();
        for (const id of Object.keys(localBefore)) {
          const rows = Array.isArray(localBefore[id]?.reviews) ? localBefore[id].reviews : [];
          if (rows.some(review => review.syncState === 'pending' && review.uid === currentUser.uid)) {
            const result = await nexusSyncPendingReviewsForApp(id);
            uploaded += Number(result?.synced) || 0;
          }
        }
        if (!force && nexusAllReviewsSyncedAt && Date.now() - nexusAllReviewsSyncedAt < NEXUS_REVIEW_CACHE_TTL_MS) {
          return { synced: uploaded, reviews: appReviews.length, cached: true };
        }

        // Download every public review in pages. The document-ID cursor includes legacy reviews
        // that may not have a timestamp field, unlike an orderBy(timestamp) query.
        const reviewsCollection = collection(db, 'artifacts', appId, 'public', 'data', 'app_reviews');
        const cloudRows = [];
        let cursor = null;
        let pages = 0;
        while (true) {
          let pageQuery = query(reviewsCollection, orderBy(documentId()), limit(250));
          if (cursor) pageQuery = query(reviewsCollection, orderBy(documentId()), startAfter(cursor), limit(250));
          const snapshot = await getDocs(pageQuery);
          snapshot.docs.forEach(reviewDoc => {
            const data = reviewDoc.data() || {};
            if (data.targetAppId) cloudRows.push({ id: reviewDoc.id, ...data, syncState: 'saved' });
          });
          pages++;
          if (snapshot.docs.length < 250) break;
          cursor = snapshot.docs[snapshot.docs.length - 1];
          if (pages > 10000) throw new Error('Review sync safety limit reached.');
        }

        const currentLocalStore = nexusReadLocalReviewStore();
        const appIds = new Set([...Object.keys(currentLocalStore), ...cloudRows.map(review => String(review.targetAppId || '')).filter(Boolean)]);
        const cloudByApp = new Map();
        cloudRows.forEach(review => {
          const id = String(review.targetAppId || '');
          if (!id) return;
          if (!cloudByApp.has(id)) cloudByApp.set(id, []);
          cloudByApp.get(id).push(review);
        });

        const nextLocalStore = {};
        const allRows = [];
        const cacheWrites = [];
        const syncedAt = Date.now();
        for (const id of appIds) {
          const localRows = Array.isArray(currentLocalStore[id]?.reviews) ? currentLocalStore[id].reviews : [];
          // Cloud versions override a local pending marker when the same document is confirmed saved.
          const merged = nexusUniqueReviewRows(localRows, cloudByApp.get(id) || []).map(review => ({ ...review, targetAppId: id }));
          if (merged.length) {
            nextLocalStore[id] = { updatedAt: syncedAt, reviews: merged };
            allRows.push(...merged);
            nexusLoadedReviewTimes.set(id, syncedAt);
            cacheWrites.push(nexusWriteOfflineSnapshot(`reviews_for_app_${id}`, merged, true));
          }
        }
        allRows.sort((a, b) => (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
        appReviews = allRows;

        // localStorage is the fast per-app cache. IndexedDB stores the complete archive as a
        // second local copy so larger stores do not silently lose older reviews at quota limits.
        const localStorageSaved = nexusPersistLocalReviewStore(nextLocalStore);
        // Review archives are always stored locally, even when the optional catalogue cache is off.
        cacheWrites.push(nexusWriteOfflineSnapshot('app_reviews_all', allRows, true));
        await Promise.allSettled(cacheWrites);
        nexusAllReviewsSyncedAt = Date.now();
        try { localStorage.setItem(NEXUS_ALL_REVIEWS_SYNC_KEY, String(nexusAllReviewsSyncedAt)); } catch (_) {}
        const pendingCount = allRows.filter(review => review.syncState === 'pending' && review.uid === currentUser.uid).length;
        if (!localStorageSaved) console.warn('The complete review archive is stored in IndexedDB; localStorage has reached its available quota.');
        return { synced: uploaded, reviews: allRows.length, apps: appIds.size, pending: pendingCount, localStorageSaved };
      })();

      nexusAllReviewsSyncPromise = work.catch(error => {
        console.warn('Nexus background review sync failed; local reviews were kept:', error);
        return { synced: 0, reviews: appReviews.length, error: error?.message || 'Review sync failed' };
      }).finally(() => { nexusAllReviewsSyncPromise = null; });
      return nexusAllReviewsSyncPromise;
    }
    window.nexusSyncAllReviews = nexusSyncAllReviews;

    window.addEventListener('online', () => {
      if (!currentUser || !db) return;
      nexusAllReviewsSyncedAt = 0;
      void nexusSyncAllReviews(true);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && currentUser && db && navigator.onLine) void nexusSyncAllReviews(false);
    });

    // Rehydrate the full public catalogue and supporting public panels from local IndexedDB.
    // A successful live snapshot always wins, preventing stale data from overwriting fresh data.
    (async () => {
      const cachedAllReviews = await nexusReadOfflineSnapshot('app_reviews_all');
      if (cachedAllReviews && !nexusServerSnapshotReady.has('app_reviews_all')) {
        appReviews = nexusUniqueReviewRows(appReviews, cachedAllReviews.data || []);
        (cachedAllReviews.data || []).forEach(review => {
          if (review?.targetAppId) nexusLoadedReviewTimes.set(String(review.targetAppId), Number(cachedAllReviews.updatedAt) || Date.now());
        });
      }
      if (!nexusOfflineCacheEnabled) { nexusUpdateOfflineBanner(); return; }
      const cachedApps = await nexusReadOfflineSnapshot('uploaded_apps');
      if (cachedApps && !nexusServerSnapshotReady.has('uploaded_apps')) {
        const safeApps = cachedApps.data.map(a => nexusPublicCachedApp(a, a.id)).filter(Boolean);
        window.apps = [...safeApps, ...defaultApps];
        window.dispatchEvent(new Event('nexus-apps-updated'));
        window.nexusCacheStartingFast = true;
        nexusUpdateOfflineBanner();
        if (currentView === 'home') renderHome();
        // The fast localStorage catalogue omits large images. Re-render details once
        // IndexedDB supplies the full record so its saved pageBackground becomes visible.
        if (currentView === 'details' && selectedAppId) renderDetails(selectedAppId);
        if (currentView === 'profile' && selectedAppId) renderProfile(selectedAppId);
      }
      const cachedNews = await nexusReadOfflineSnapshot('news');
      if (cachedNews && !nexusServerSnapshotReady.has('news')) { newsItems = cachedNews.data; }
      const cachedAds = await nexusReadOfflineSnapshot('promoted_ads');
      if (cachedAds && !nexusServerSnapshotReady.has('promoted_ads')) { promotedAds = cachedAds.data; if (currentView === 'home') renderHome(); }
      nexusUpdateOfflineBanner();
    })();
