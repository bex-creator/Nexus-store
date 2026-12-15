'use strict';
    const nexusUserLookupCache = new Map();
    const nexusUserLookupInflight = new Map();
    let nexusViewedProfileUid = '';
    let nexusViewedProfileUnsub = null;
    const nexusLooksLikeUid = value => /^[A-Za-z0-9_-]{20,}$/.test(String(value || '').trim());
    const nexusRememberUser = (data, docId) => {
      if (!data) return null;
      // The Firestore document ID is the canonical auth UID. Put it last so an
      // absent or stale `uid` field in an older profile cannot break profile lookup.
      const canonicalUid = String(docId || data.uid || '').trim();
      const user = { ...data, id: String(docId || data.id || canonicalUid), uid: canonicalUid };
      const index = systemUsers.findIndex(item => String(item.uid || '') === canonicalUid);
      if (index >= 0) systemUsers[index] = { ...systemUsers[index], ...user };
      else systemUsers.push(user);
      return user;
    };

    // Public profile projection: deliberately excludes email, balance, role, API keys,
    // moderation fields, purchases, and other private account data from profile reads.
    const nexusPublicProfilesRef = () => collection(db, 'artifacts', appId, 'public', 'data', 'public_profiles');
    const nexusPublicProfileRef = uid => doc(db, 'artifacts', appId, 'public', 'data', 'public_profiles', String(uid));
    const nexusPublicProfileSyncCache = new Map();
    function nexusBuildPublicProfile(uid, data = {}) {
      const validAvatarStyles = new Set(['initials', 'bottts', 'pixel-art', 'adventurer', 'fun-emoji', 'shapes', 'micah']);
      const validBannerStyles = new Set(['default', 'space', 'forest', 'retro', 'lava', 'ocean', 'neon', 'custom']);
      const avatarStyle = String(data.avatarStyle || 'initials');
      const bannerStyle = String(data.bannerStyle || 'default');
      const displayName = String(data.username || data.displayName || '').trim().slice(0, 48);
      const safeLinks = Array.isArray(data.studioLinks) ? data.studioLinks.slice(0, 5).map(link => ({
        label: String(link?.label || '').trim().slice(0, 48),
        url: String(link?.url || '').trim().slice(0, 500)
      })).filter(link => /^https:\/\//i.test(link.url)) : [];
      const photoURL = /^https:\/\//i.test(String(data.photoURL || '')) ? String(data.photoURL).slice(0, 1000) : '';
      const publicProfile = {
        uid: String(uid),
        username: displayName,
        displayName,
        bio: String(data.bio || '').slice(0, 500),
        avatarStyle: validAvatarStyles.has(avatarStyle) ? avatarStyle : 'initials',
        bannerStyle: validBannerStyles.has(bannerStyle) ? bannerStyle : 'default',
        isNexusPlus: !!data.isNexusPlus,
        photoURL,
        studioAnnouncement: String(data.studioAnnouncement || '').slice(0, 400),
        studioLinks: safeLinks,
        studioDomainUrl: /^https:\/\//i.test(String(data.studioDomainUrl || '')) ? String(data.studioDomainUrl).slice(0, 500) : '',
        customBannerUrl: bannerStyle === 'custom' && typeof data.customBannerUrl === 'string' && data.customBannerUrl.length <= 800000 ? data.customBannerUrl : '',
        joinedAt: Number(data.joinedAt) || 0
      };
      return publicProfile;
    }
    async function nexusSyncPublicProfile(uid, data) {
      if (!db || !uid || !data) return false;
      const safeProfile = nexusBuildPublicProfile(uid, data);
      const signature = JSON.stringify(safeProfile);
      if (nexusPublicProfileSyncCache.get(String(uid)) === signature) return true;
      try {
        await setDoc(nexusPublicProfileRef(uid), safeProfile, { merge: true });
        nexusPublicProfileSyncCache.set(String(uid), signature);
        return true;
      } catch (error) {
        console.warn('Public profile sync failed:', error?.code || error?.message || error);
        return false;
      }
    }
    function nexusStopViewedProfile() {
      if (nexusViewedProfileUnsub) {
        try { nexusViewedProfileUnsub(); } catch (_) {}
      }
      nexusViewedProfileUnsub = null;
      nexusViewedProfileUid = '';
    }
    function nexusWatchViewedProfile(uidValue) {
      const uid = String(uidValue || '').trim();
      if (!db || !nexusLooksLikeUid(uid) || !currentUser || uid === currentUser.uid) return;
      if (nexusViewedProfileUid === uid && nexusViewedProfileUnsub) return;
      nexusStopViewedProfile();
      nexusViewedProfileUid = uid;
      const profileRef = nexusPublicProfileRef(uid);
      nexusViewedProfileUnsub = onSnapshot(profileRef, { includeMetadataChanges: true }, snapshot => {
        if (!snapshot.exists()) return;
        const profile = nexusRememberUser(snapshot.data(), snapshot.id);
        nexusUserLookupCache.set(`name:${uid.toLowerCase()}`, profile);
        if (currentView === 'profile' && String(selectedAppId || '') === uid) {
          renderProfile(uid, true);
        }
      }, error => {
        console.warn('Public developer profile live sync failed:', error?.code || error?.message || error);
      });
    }
    async function nexusFindUserByEmail(emailValue) {
      const email = String(emailValue || '').trim().toLowerCase();
      if (!email) return null;
      const known = systemUsers.find(user => String(user.email || '').trim().toLowerCase() === email && user.uid && !user.isAnonymous);
      if (known) return known;
      const key = `email:${email}`;
      if (nexusUserLookupCache.has(key)) {
        const cachedUser = nexusUserLookupCache.get(key);
        if (cachedUser) nexusRememberUser(cachedUser, cachedUser.id);
        return cachedUser;
      }
      if (nexusUserLookupInflight.has(key)) return nexusUserLookupInflight.get(key);
      const promise = (async () => {
        if (!db || !navigator.onLine) return null;
        const snapshot = await getDocs(query(collection(db, 'artifacts', appId, 'public', 'data', 'users'), where('email', '==', email)));
        const match = snapshot.docs.map(docSnap => nexusRememberUser(docSnap.data(), docSnap.id)).find(user => user && user.uid && !user.isAnonymous) || null;
        nexusUserLookupCache.set(key, match);
        return match;
      })().catch(error => { console.warn('Targeted user email lookup failed:', error); return null; })
        .finally(() => nexusUserLookupInflight.delete(key));
      nexusUserLookupInflight.set(key, promise);
      return promise;
    }
    async function nexusFindUserByName(nameValue) {
      const name = String(nameValue || '').trim();
      if (!name) return null;
      const cached = systemUsers.find(user => user.uid === name || [user.username, user.displayName, user.customDisplayName].some(v => String(v || '').trim().toLowerCase() === name.toLowerCase()));
      if (cached) return cached;
      const key = `name:${name.toLowerCase()}`;
      if (nexusUserLookupCache.has(key)) {
        const cachedUser = nexusUserLookupCache.get(key);
        if (cachedUser) nexusRememberUser(cachedUser, cachedUser.id);
        return cachedUser;
      }
      if (nexusUserLookupInflight.has(key)) return nexusUserLookupInflight.get(key);
      const promise = (async () => {
        if (!db || !navigator.onLine) return null;
        const usersRef = nexusPublicProfilesRef();
        // Public-profile lookups never read the private users collection.
        if (nexusLooksLikeUid(name)) {
          const byId = await getDoc(nexusPublicProfileRef(name));
          if (byId.exists()) { const found = nexusRememberUser(byId.data(), byId.id); nexusUserLookupCache.set(key, found); return found; }
        }
        for (const field of ['username', 'displayName', 'customDisplayName']) {
          const snap = await getDocs(query(usersRef, where(field, '==', name)));
          if (!snap.empty) {
            const found = nexusRememberUser(snap.docs[0].data(), snap.docs[0].id);
            nexusUserLookupCache.set(key, found);
            return found;
          }
        }
        nexusUserLookupCache.set(key, null);
        return null;
      })().catch(error => { console.warn('Targeted user profile lookup failed:', error); return null; })
        .finally(() => nexusUserLookupInflight.delete(key));
      nexusUserLookupInflight.set(key, promise);
      return promise;
    }
