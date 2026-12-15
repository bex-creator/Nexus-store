'use strict';
    // --- WEB APP UPLOAD FORM LOGIC ---
    const btnPayloadCode = document.getElementById('btn-payload-code');
    const btnPayloadUrl = document.getElementById('btn-payload-url');
    const containerCode = document.getElementById('payload-code-container');
    const containerUrl = document.getElementById('payload-url-container');
    const inputCode = document.getElementById('app-code');
    const inputUrl = document.getElementById('app-url');

    function updatePayloadToggleUI() {
      const activeClasses = ['shadow-md', 'transform', 'scale-100', 'bg-white', 'text-slate-900', 'dark:bg-slate-700', 'dark:text-white'];
      const inactiveClasses = ['scale-95', 'text-slate-500', 'hover:text-slate-700', 'hover:bg-slate-200/50', 'dark:text-slate-400', 'dark:hover:text-slate-200', 'dark:hover:bg-slate-700/50'];
      [btnPayloadCode, btnPayloadUrl].forEach(btn => {
        if (!btn) return;
        btn.classList.remove(...activeClasses);
        btn.classList.add(...inactiveClasses);
      });
      containerCode.classList.toggle('hidden', payloadType !== 'code');
      containerUrl.classList.toggle('hidden', payloadType !== 'url');
      inputCode.required = payloadType === 'code';
      inputUrl.required = payloadType === 'url';
      if (payloadType === 'url') {
        btnPayloadUrl.classList.remove(...inactiveClasses); btnPayloadUrl.classList.add(...activeClasses);
      } else {
        payloadType = 'code';
        btnPayloadCode.classList.remove(...inactiveClasses); btnPayloadCode.classList.add(...activeClasses);
      }
      const mode = document.getElementById('app-release-mode')?.value;
      const betaBox = document.getElementById('beta-testers-container');
      if (betaBox) betaBox.classList.toggle('hidden', mode !== 'beta');
    }

    btnPayloadCode.addEventListener('click', () => { payloadType = 'code'; updatePayloadToggleUI(); });
    btnPayloadUrl.addEventListener('click', () => { payloadType = 'url'; updatePayloadToggleUI(); });
    document.getElementById('app-release-mode')?.addEventListener('change', updatePayloadToggleUI);

    // Populate from the entire store catalogue, not just apps owned by the current user.
    // De-duplicate by ID because built-in fallback apps can overlap Firestore entries.
    window.refreshPromotedAppOptions = () => {
        const dropdown = document.getElementById('publish-ad-target-app');
        if (!dropdown) return;

        const previousValue = dropdown.value;
        const seenIds = new Set();
        const allStoreApps = (Array.isArray(window.apps) ? window.apps : [])
            .filter(app => {
                if (!app || app.id === undefined || app.id === null || !String(app.id).trim() || !String(app.title || '').trim()) return false;
                const id = String(app.id);
                if (seenIds.has(id)) return false;
                seenIds.add(id);
                return true;
            })
            .sort((a, b) => String(a.title).localeCompare(String(b.title), undefined, { sensitivity: 'base' }));

        dropdown.replaceChildren();
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = allStoreApps.length ? 'Select an app to promote...' : 'No apps available';
        dropdown.appendChild(placeholder);

        allStoreApps.forEach(app => {
            const option = document.createElement('option');
            option.value = String(app.id);
            option.textContent = app.developer ? `${app.title} — ${app.developer}` : String(app.title);
            dropdown.appendChild(option);
        });

        dropdown.disabled = allStoreApps.length === 0;
        if (previousValue && allStoreApps.some(app => String(app.id) === previousValue)) {
            dropdown.value = previousValue;
        } else {
            dropdown.value = '';
        }
    };

    window.switchUploadTab = (tab) => {
        const btnApp = document.getElementById('tab-publish-app');
        const btnAd = document.getElementById('tab-publish-ad');
        const formApp = document.getElementById('upload-form');
        const formAd = document.getElementById('upload-ad-form');
        const activeClasses = ['shadow-md', 'transform', 'scale-100', 'bg-white', 'text-slate-900', 'dark:bg-slate-700', 'dark:text-white'];
        const inactiveClasses = ['scale-95', 'text-slate-500', 'hover:text-slate-700', 'hover:bg-slate-200/50', 'dark:text-slate-400', 'dark:hover:text-slate-200', 'dark:hover:bg-slate-700/50'];

        if (tab === 'app') {
            btnApp.classList.remove(...inactiveClasses);
            btnApp.classList.add(...activeClasses);
            btnAd.classList.remove(...activeClasses);
            btnAd.classList.add(...inactiveClasses);
            if (formApp) formApp.classList.remove('hidden');
            if (formAd) formAd.classList.add('hidden');
            document.getElementById('upload-title').textContent = editingAppId ? 'Edit App' : 'Publish to NexusStore';
        } else {
            btnAd.classList.remove(...inactiveClasses);
            btnAd.classList.add(...activeClasses);
            btnApp.classList.remove(...activeClasses);
            btnApp.classList.add(...inactiveClasses);
            if (formAd) formAd.classList.remove('hidden');
            if (formApp) formApp.classList.add('hidden');
            document.getElementById('upload-title').textContent = 'Create Ad Campaign';

            window.refreshPromotedAppOptions();
        }
    };

    // Advanced Image Compressor to prevent 1MB Firestore limit crashes
    const compressImage = async (file, maxWidth = 800, quality = 0.85) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    let width = img.width;
                    let height = img.height;
                    
                    if (width > maxWidth) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    }
                    
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    
                    // Fill background for transparent PNGs before converting to JPEG to prevent black backgrounds
                    ctx.fillStyle = '#1e293b'; 
                    ctx.fillRect(0, 0, width, height);
                    ctx.drawImage(img, 0, 0, width, height);
                    
                    resolve(canvas.toDataURL('image/jpeg', quality));
                };
                img.onerror = reject;
                img.src = event.target.result;
            };
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    };


    // App-page backgrounds are compressed to a Firestore-friendly JPEG data URL.
    // The old 150 KB data-URL ceiling rejected many ordinary photos after compression.
    const compressAppPageBackground = async (file) => {
      const supportedType = /^image\//i.test(file?.type || '');
      const supportedExtension = /\.(png|jpe?g|webp|avif)$/i.test(file?.name || '');
      if (!file || (!supportedType && !supportedExtension)) {
        throw new Error('Choose a JPG, PNG, WebP, or AVIF image.');
      }
      if (file.size > 12 * 1024 * 1024) {
        throw new Error('Choose an image smaller than 12 MB.');
      }

      const loadImage = () => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const image = new Image();
          image.decoding = 'async';
          image.onload = () => resolve(image);
          image.onerror = () => reject(new Error('The selected image could not be opened. Try a JPG or PNG version.'));
          image.src = String(reader.result || '');
        };
        reader.onerror = () => reject(new Error('The selected image could not be read.'));
        reader.readAsDataURL(file);
      });

      const image = await loadImage();
      const sourceWidth = image.naturalWidth || image.width;
      const sourceHeight = image.naturalHeight || image.height;
      if (!sourceWidth || !sourceHeight) throw new Error('The selected image has invalid dimensions.');
      if (sourceWidth * sourceHeight > 100000000) {
        throw new Error('This image has extremely large dimensions. Resize it and try again.');
      }

      const render = (maxEdge, quality) => {
        const scale = Math.min(1, maxEdge / Math.max(sourceWidth, sourceHeight));
        const width = Math.max(1, Math.round(sourceWidth * scale));
        const height = Math.max(1, Math.round(sourceHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) throw new Error('Image processing is not available in this browser.');
        ctx.fillStyle = '#101827';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(image, 0, 0, width, height);
        return canvas.toDataURL('image/jpeg', quality);
      };

      // Keep good-looking backgrounds while steadily reducing size for Firestore.
      const attempts = [
        [1280, 0.72],
        [1160, 0.65],
        [1040, 0.58],
        [920, 0.52],
        [820, 0.46],
        [720, 0.40]
      ];
      const maxDataUrlLength = 240000;
      let result = '';
      for (const [maxEdge, quality] of attempts) {
        result = render(maxEdge, quality);
        if (result.length <= maxDataUrlLength) return result;
      }
      throw new Error('This image is too detailed to fit in the app listing. Try a smaller image (under 12 MB) or resize it before uploading.');
    };

    const extractAppPageThemeColors = async (dataUrl) => {
      const image = new Image();
      image.src = dataUrl;
      if (typeof image.decode === 'function') await image.decode();
      else await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; });
      const canvas = document.createElement('canvas');
      canvas.width = 48; canvas.height = 48;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) return { accent: '#22d3ee', secondary: '#6366f1' };
      ctx.drawImage(image, 0, 0, 48, 48);
      const pixels = ctx.getImageData(0, 0, 48, 48).data;
      const buckets = new Map();
      for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], a = pixels[i + 3];
        if (a < 90) continue;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const saturation = max === 0 ? 0 : (max - min) / max;
        const brightness = (r + g + b) / 3;
        if (brightness < 22 || brightness > 246) continue;
        const qr = r >> 4, qg = g >> 4, qb = b >> 4;
        const key = `${qr},${qg},${qb}`;
        const entry = buckets.get(key) || { count: 0, sat: 0, r: 0, g: 0, b: 0 };
        entry.count++; entry.sat += saturation; entry.r += r; entry.g += g; entry.b += b;
        buckets.set(key, entry);
      }
      const ranked = [...buckets.values()].sort((a, b) => {
        const score = x => x.count * (0.65 + (x.sat / Math.max(1, x.count)) * 1.4);
        return score(b) - score(a);
      });
      const toHex = entry => {
        if (!entry) return '#22d3ee';
        const count = Math.max(1, entry.count);
        return '#' + [entry.r, entry.g, entry.b].map(v => Math.round(v / count).toString(16).padStart(2, '0')).join('');
      };
      return { accent: toHex(ranked[0]), secondary: toHex(ranked.find(x => x !== ranked[0]) || ranked[0]) };
    };

    document.getElementById('app-icon-input').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (file) {
        // Compress icon to 400px wide
        iconPreviewBase64 = await compressImage(file, 400, 0.9);
        document.getElementById('icon-preview').src = iconPreviewBase64;
        document.getElementById('icon-preview').classList.remove('hidden');
        document.getElementById('icon-placeholder').classList.add('hidden');
      }
    });

    document.getElementById('app-screenshots-input').addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []).slice(0, 3);
      if (files.length > 0) {
        // Compress screenshots to 1000px wide
        screenshotsBase64 = await Promise.all(files.map(f => compressImage(f, 1000, 0.8)));
        const previewContainer = document.getElementById('screenshots-preview');
        previewContainer.innerHTML = screenshotsBase64.map(src => 
          `<img src="${src}" class="h-32 w-auto rounded-2xl object-cover shadow-md border border-slate-200 dark:border-slate-700" />`
        ).join('');
        previewContainer.classList.remove('hidden');
        document.getElementById('screenshots-placeholder').classList.add('hidden');
      }
    });

    document.getElementById('upload-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!currentUser) return;
      if (currentUserStatus !== 'active') {
        showModal('Error', 'You do not have permission to publish.');
        return;
      }
      if (!checkRateLimit('publishApp', 10000)) return;
      if (!iconPreviewBase64) {
        showModal('Missing Media', 'An App Icon is required to publish your app. Please upload one before continuing.');
        return;
      }
      if (!screenshotsBase64 || screenshotsBase64.length === 0) {
        showModal('Missing Media', 'At least one screenshot is required to publish your app. Please upload one before continuing.');
        return;
      }

      const releaseMode = document.getElementById('app-release-mode')?.value || 'public';
      const releaseDate = document.getElementById('app-release-date')?.value || null;
      const rawBetaTesterEmails = (document.getElementById('app-beta-testers')?.value || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);
      const betaTesterEmails = [...new Set(rawBetaTesterEmails.map(x => x.toLowerCase()))];
      const betaTesterEmailPattern = /^[^\s/@,;@]+@[^\s/@,;@]+\.[^\s/@,;@]{2,}$/i;
      const invalidBetaTesterEmails = betaTesterEmails.filter(email => email.length > 254 || !betaTesterEmailPattern.test(email));
      const titleVal = document.getElementById('app-title').value.trim();
      const versionVal = document.getElementById('app-version').value.trim() || '1.0.0';
      const changelogVal = document.getElementById('app-changelog').value.trim() || 'Initial Release';
      const priceVal = parseInt(document.getElementById('app-price').value, 10) || 0;
      const dynamicPricingVal = document.getElementById('app-dynamic-pricing').checked;
      const devNameVal = document.getElementById('app-developer').value.trim();
      const descriptionVal = String(document.getElementById('app-description')?.value || '').trim();
      const categoryVal = String(document.getElementById('app-category')?.value || 'Games').trim();
      const categoryMax = 80;
      if (titleVal.length < 1 || titleVal.length > 160 || devNameVal.length < 1 || devNameVal.length > 120 || descriptionVal.length > 1000 || categoryVal.length > categoryMax || versionVal.length > 60) {
        showModal('Check app details', 'The Store limits are: app name 1–160 characters, developer name 1–120, description up to 1,000, category up to 80, and version up to 60 characters. Please correct the highlighted details and try again.'); return;
      }
      const canPublishPaid = allowedDevs.some(d => String(d.id) === String(currentUser.uid) && d.canPublishPaid === true);
      if (priceVal > 0 && !canPublishPaid) {
        showModal('Paid publishing is not enabled', 'Your account can publish free apps. Ask a Nexus admin to enable paid publishing for your developer account before setting a price above 0.'); return;
      }
      const privacyPolicyRaw = document.getElementById('app-privacy-policy-url')?.value.trim() || '';
      const privacyPolicyUrlVal = normalizeHttpUrl(privacyPolicyRaw);
      const externalLinksRaw = (document.getElementById('app-external-links')?.value || '').split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);
      const externalLinksVal = [...new Set(externalLinksRaw.map(normalizeHttpUrl).filter(Boolean))];
      const allowDownloadVal = document.getElementById('app-allow-download').checked;
      const existingApp = editingAppId ? window.apps.find(a => a.id === editingAppId) : null;
      const isBetaRelease = releaseMode === 'beta';
      const isComingSoon = releaseMode === 'comingSoon';
      let submitPayloadType = isComingSoon ? 'none' : payloadType;

      if (privacyPolicyRaw && !privacyPolicyUrlVal) {
        showModal('Invalid Privacy Policy URL', 'Use a valid http:// or https:// privacy policy URL.'); return;
      }
      if (externalLinksRaw.some(value => !normalizeHttpUrl(value))) {
        showModal('Invalid External Link', 'Every declared external link must be a valid http:// or https:// URL.'); return;
      }
      if (!isComingSoon && submitPayloadType === 'code' && !inputCode.value.trim()) {
        showModal('Missing Content', 'Please write or paste your HTML app code before publishing.'); return;
      }
      if (!isComingSoon && submitPayloadType === 'code' && inputCode.value.length > 650000) {
        showModal('HTML is too large', 'The Store publishing limit is 650,000 characters of HTML source per app. Remove embedded media or split large assets into separate files, then try again.'); return;
      }
      if (!isComingSoon && submitPayloadType === 'url' && String(inputUrl.value || '').trim().length > 2000) {
        showModal('Link is too long', 'The Store accepts app URLs up to 2,000 characters.'); return;
      }
      if (!isComingSoon && submitPayloadType === 'url') {
        let parsedUrl;
        try { parsedUrl = new URL(inputUrl.value.trim()); } catch (_) { parsedUrl = null; }
        if (!parsedUrl || !['https:', 'http:'].includes(parsedUrl.protocol)) {
          showModal('Missing or Invalid Link', 'Please provide a valid http:// or https:// URL.'); return;
        }
      }
      if (isBetaRelease && betaTesterEmails.length === 0) {
        showModal('Invite Testers', 'Enter at least one tester email address before publishing a private beta.'); return;
      }
      if (isBetaRelease && invalidBetaTesterEmails.length) {
        showModal('Invalid Tester Email', `Check these email address(es): ${invalidBetaTesterEmails.slice(0, 3).join(', ')}${invalidBetaTesterEmails.length > 3 ? '…' : ''}. Use valid addresses separated by commas or new lines.`); return;
      }
      if (isBetaRelease && betaTesterEmails.length > 50) {
        showModal('Too Many Testers', 'A beta release can invite up to 50 email addresses. Remove some addresses and try again.'); return;
      }
      if (isBetaRelease && currentUser?.email && betaTesterEmails.includes(String(currentUser.email).trim().toLowerCase())) {
        showModal('Publisher Already Has Access', 'The publisher automatically has access. Enter the email addresses of your testers instead.'); return;
      }
      if (isBetaRelease && existingApp && (existingApp.versionHistory || []).some(v => String(v.version) === String(versionVal) && (v.releaseTrack || 'public') === 'public')) {
        showModal('Choose a Distinct Beta Version', 'Use a distinct beta version label, such as 1.2.0-beta.1, so it does not overlap a public version.'); return;
      }

      const submitBtn = document.getElementById('btn-submit');
      submitBtn.innerHTML = '<i class="ph ph-spinner animate-spin text-xl"></i> Publishing…';
      submitBtn.disabled = true;
      let publishStage = 'checking the app source';
      let publishSucceeded = false;
      let publishFailed = false;
      window.nexusSetPublishStage?.(publishStage);

      try {
        let autoFlagged = false;
        let flagReason = null;
        if (submitPayloadType === 'code' && inputCode.value) {
          const scanResult = scanCodeForThreats(inputCode.value);
          if (scanResult.block || scanResult.isSus) {
            const topFinding = scanResult.findings?.find(f => f.block) || scanResult.findings?.[0];
            const why = String(topFinding?.title || scanResult.reason || 'high-confidence security indicator');
            showModal(
              'Upload paused for security',
              `${why}. This is a high-confidence indicator, so the source was not published. Remove any real secrets, rotate exposed credentials, or review the flagged pattern and try again. This scanner does not execute your code.`
            );
            return;
          }
          if (scanResult.needsReview) {
            const reviewNames = (scanResult.findings || []).slice(0, 3).map(f => f.title).join(', ');
            showToast(
              'Security review suggested',
              `${reviewNames}. These common patterns are not enough to block publishing by themselves; double-check their context before release.`,
              'ph-info',
              'amber'
            );
          }
        }
        // Beta releases use the same conservative high-confidence checks as public uploads.
        if (isBetaRelease && autoFlagged) {
          showModal('Beta Release Blocked', 'This code triggered a high-confidence security check and cannot be published as a beta. Review the code and try again.');
          return;
        }

        const now = Date.now();
        const versionEntry = {
          version: versionVal,
          changelog: changelogVal,
          payloadType: submitPayloadType,
          appUrl: submitPayloadType === 'url' ? inputUrl.value.trim() : null,
          code: submitPayloadType === 'code' ? inputCode.value : null,
          releaseTrack: 'public',
          timestamp: now
        };
        let publishedAppId = editingAppId || null;
        const previousReleaseStatus = existingApp?.releaseStatus || null;
        const appsPath = collection(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps');
        const privateBetaPath = collection(db, 'artifacts', appId, 'private', 'data', 'private_beta_releases');

        if (isBetaRelease) {
          publishStage = 'saving the private beta release';
          window.nexusSetPublishStage?.(publishStage);
          // Store the actual beta payload only in a separate private collection.
          // Firestore rules for this collection must restrict reads to the author and invited tester IDs.
          let appRef;
          if (existingApp) {
            publishedAppId = existingApp.id;
            appRef = doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', publishedAppId);
            const betaReleaseRef = doc(privateBetaPath);
            const betaBatch = writeBatch(db);
            betaBatch.set(betaReleaseRef, {
              targetAppId: String(publishedAppId), targetAppTitle: titleVal,
              authorId: currentUser.uid, version: versionVal,
              changelog: changelogVal, payloadType: submitPayloadType,
              appUrl: submitPayloadType === 'url' ? inputUrl.value.trim() : null,
              code: submitPayloadType === 'code' ? inputCode.value : null,
              releaseDate, status: 'active', createdAt: now
            });
            betaTesterEmails.forEach(email => betaBatch.set(
              doc(db, 'artifacts', appId, 'private', 'data', 'private_beta_invites', betaInviteDocId(betaReleaseRef.id, email)),
              { releaseId: betaReleaseRef.id, targetAppId: String(publishedAppId), authorId: currentUser.uid, email, status: 'active', createdAt: now }
            ));
            await betaBatch.commit();
            await updateDoc(appRef, {
              title: titleVal, developer: devNameVal,
              category: categoryVal,
              description: descriptionVal,
              price: priceVal, dynamicPricing: dynamicPricingVal,
              hasPrivateBeta: true,
              privacyPolicyUrl: privacyPolicyUrlVal,
              externalLinks: externalLinksVal,
              updatedAt: now,
              icon: iconPreviewBase64 || existingApp.icon || null,
              screenshots: screenshotsBase64.length ? screenshotsBase64 : (existingApp.screenshots || []),
              allowDownload: allowDownloadVal,
              pageBackground: appPageBackgroundBase64 || null, pageThemeColors: appPageThemeColors || null
            });
          } else {
            appRef = doc(appsPath);
            publishedAppId = appRef.id;
            const betaReleaseRef = doc(privateBetaPath);
            const betaBatch = writeBatch(db);
            betaBatch.set(betaReleaseRef, {
              targetAppId: String(publishedAppId), targetAppTitle: titleVal,
              authorId: currentUser.uid, version: versionVal,
              changelog: changelogVal, payloadType: submitPayloadType,
              appUrl: submitPayloadType === 'url' ? inputUrl.value.trim() : null,
              code: submitPayloadType === 'code' ? inputCode.value : null,
              releaseDate, status: 'active', createdAt: now
            });
            betaTesterEmails.forEach(email => betaBatch.set(
              doc(db, 'artifacts', appId, 'private', 'data', 'private_beta_invites', betaInviteDocId(betaReleaseRef.id, email)),
              { releaseId: betaReleaseRef.id, targetAppId: String(publishedAppId), authorId: currentUser.uid, email, status: 'active', createdAt: now }
            ));
            // The beta-only catalogue record contains metadata only. Create it in the
            // same batch as the private release so the rules can validate it via getAfter().
            // Beta-only listings are not sold; paid pricing is configured on public release.
            betaBatch.set(appRef, {
              title: titleVal, developer: devNameVal,
              category: categoryVal,
              visibility: document.getElementById('app-visibility').value,
              description: descriptionVal,
              price: 0, dynamicPricing: false,
              version: 'Beta', changelog: 'Invite-only beta available to approved testers.',
              versionHistory: [], rating: '0.0', reviews: '0', size: 'Private beta',
              payloadType: 'none', appUrl: null, code: null,
              releaseTrack: 'public', releaseStatus: 'betaOnly', hasPrivateBeta: true,
              releaseDate, icon: iconPreviewBase64 || null,
              privacyPolicyUrl: privacyPolicyUrlVal, externalLinks: externalLinksVal, updatedAt: now,
              bgClass: 'bg-gradient-to-br from-indigo-500 to-purple-600',
              iconClass: 'ph-fill ph-app-window', screenshots: screenshotsBase64,
              allowDownload: false, createdAt: now, authorId: currentUser.uid,
              pageBackground: appPageBackgroundBase64 || null, pageThemeColors: appPageThemeColors || null,
              isBroken: false, brokenReason: null
            });
            await betaBatch.commit();
          }
          logActivity('BETA_RELEASE', titleVal, `Published private web beta v${versionVal} for ${betaTesterEmails.length} invited tester(s).`);
        } else if (editingAppId && existingApp) {
          publishStage = 'updating the app listing';
          window.nexusSetPublishStage?.(publishStage);
          let newHistory = Array.isArray(existingApp.versionHistory) ? [...existingApp.versionHistory] : [];
          // Keep only supported public web releases in the public version history.
          newHistory = newHistory.filter(v => (v.releaseTrack || 'public') === 'public' && ['code', 'url', 'none'].includes(v.payloadType));
          const vIndex = newHistory.findIndex(v => String(v.version) === String(versionVal));
          if (vIndex >= 0) newHistory[vIndex] = versionEntry; else newHistory.push(versionEntry);
          const appRef = doc(db, 'artifacts', appId, 'public', 'data', 'uploaded_apps', editingAppId);
          await updateDoc(appRef, {
            title: titleVal, developer: devNameVal,
            category: categoryVal,
            visibility: document.getElementById('app-visibility').value,
            description: descriptionVal,
            price: priceVal, dynamicPricing: dynamicPricingVal,
            version: versionVal, changelog: changelogVal,
            versionHistory: newHistory,
            payloadType: submitPayloadType,
            appUrl: submitPayloadType === 'url' ? inputUrl.value.trim() : null,
            code: submitPayloadType === 'code' ? inputCode.value : null,
            releaseTrack: 'public', releaseStatus: isComingSoon ? 'comingSoon' : 'published',
            hasPrivateBeta: !!existingApp.hasPrivateBeta,
            releaseDate, icon: iconPreviewBase64 || null,
            privacyPolicyUrl: privacyPolicyUrlVal, externalLinks: externalLinksVal, updatedAt: now,
            screenshots: screenshotsBase64, allowDownload: allowDownloadVal,
            pageBackground: appPageBackgroundBase64 || null, pageThemeColors: appPageThemeColors || null,
            isBroken: autoFlagged ? true : (existingApp.isBroken || false),
            brokenReason: autoFlagged ? flagReason : (existingApp.brokenReason || null)
          });
          logActivity('EDIT', titleVal, `Updated app to v${versionVal}.`);
        } else {
          publishStage = 'creating the public app listing';
          window.nexusSetPublishStage?.(publishStage);
          const created = await addDoc(appsPath, {
            title: titleVal, developer: devNameVal,
            category: categoryVal,
            visibility: document.getElementById('app-visibility').value,
            description: descriptionVal,
            price: priceVal, dynamicPricing: dynamicPricingVal,
            version: versionVal, changelog: changelogVal,
            versionHistory: [versionEntry], rating: '0.0', reviews: '0',
            size: submitPayloadType === 'url' ? 'Link' : (submitPayloadType === 'none' ? 'Coming soon' : '1 MB'),
            payloadType: submitPayloadType,
            appUrl: submitPayloadType === 'url' ? inputUrl.value.trim() : null,
            code: submitPayloadType === 'code' ? inputCode.value : null,
            releaseTrack: 'public', hasPrivateBeta: false,
            releaseStatus: isComingSoon ? 'comingSoon' : 'published', releaseDate,
            icon: iconPreviewBase64 || null,
            privacyPolicyUrl: privacyPolicyUrlVal, externalLinks: externalLinksVal, updatedAt: now,
            bgClass: 'bg-gradient-to-br from-indigo-500 to-purple-600',
            iconClass: 'ph-fill ph-app-window', screenshots: screenshotsBase64,
            pageBackground: appPageBackgroundBase64 || null, pageThemeColors: appPageThemeColors || null,
            allowDownload: allowDownloadVal, createdAt: now, authorId: currentUser.uid,
            isBroken: autoFlagged, brokenReason: autoFlagged ? flagReason : null
          });
          publishedAppId = created.id;
          logActivity('UPLOAD', titleVal, isComingSoon ? 'Published a Coming Soon listing.' : `Published a new web app: v${versionVal}`);
        }

        if (autoFlagged) {
          publishStage = 'saving the security review log';
          window.nexusSetPublishStage?.(publishStage);
          await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'activity_logs'), {
            uid: currentUser.uid,
            displayName: currentUser.customDisplayName || currentUser.displayName || 'System Security',
            action: 'SECURITY_ALERT', targetName: titleVal, details: flagReason, timestamp: now
          });
        }

        // Notify subscribers when a Coming Soon listing receives a public launch.
        if (previousReleaseStatus === 'comingSoon' && releaseMode === 'public' && publishedAppId) {
          publishStage = 'sending Coming Soon notifications';
          window.nexusSetPublishStage?.(publishStage);
          try {
            const subs = await getDocs(query(collection(db, 'artifacts', appId, 'private', 'data', 'coming_soon_subscriptions'), where('targetAppId', '==', String(publishedAppId))));
            for (const sub of subs.docs) {
              const subscriber = sub.data();
              if (!subscriber.uid) continue;
              await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'user_messages'), {
                recipientId: subscriber.uid,
                text: `🚀 ${titleVal} is now available on Nexus Store!`,
                timestamp: Date.now(), read: false,
                sender: 'Nexus Notifications', senderId: null
              });
            }
          } catch (notifyErr) { console.warn('Coming Soon release alerts were not delivered:', notifyErr); }
        }

        if (!isBetaRelease && !isComingSoon) {
          publishStage = 'sending publisher-follow notification';
          window.nexusSetPublishStage?.(publishStage);
          try {
            // New follows are stored by stable publisher UID. Also check the publisher's
            // old display-name value once so existing followers keep receiving updates.
            const followersRef = collection(db, 'artifacts', appId, 'public', 'data', 'users');
            const followerSnapshots = await Promise.all([
              getDocs(query(followersRef, where('following', 'array-contains', currentUser.uid))),
              getDocs(query(followersRef, where('following', 'array-contains', devNameVal)))
            ]);
            const uniqueFollowers = new Map();
            followerSnapshots.forEach(snapshot => snapshot.docs.forEach(followerDoc => uniqueFollowers.set(followerDoc.id, followerDoc)));
            for (const followerDoc of uniqueFollowers.values()) {
              const follower = followerDoc.data();
              if (!followerDoc.id || followerDoc.id === currentUser.uid) continue;
              await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'user_messages'), {
                recipientId: follower.uid || followerDoc.id,
                text: `🔔 ${devNameVal} just ${editingAppId ? 'updated' : 'published'} ${titleVal} (v${versionVal})!`,
                timestamp: Date.now(), read: false, sender: 'Nexus Notifications', senderId: null
              });
            }
          } catch (notifyErr) { console.warn('Follower notifications could not be loaded:', notifyErr); }
        }

        publishSucceeded = true;
        window.nexusSetPublishComplete?.();
        if (!editingAppId) { void window.nexusDeleteLocalPublishDraft?.(); }
        e.target.reset();
        editingAppId = null;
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
        document.getElementById('app-dynamic-pricing').checked = false;
        await nexusRefreshPublicCatalogue(true);
        window.navigate(isFromAdmin ? 'admin' : 'home');
      } catch (err) {
        publishFailed = true;
        window.nexusSetPublishFailure?.(publishStage, err?.message);
        console.error('Publish error during ' + publishStage + ':', err);
        const code = err?.code ? `\nError code: ${err.code}` : '';
        showModal('Publish Failed', `The Store could not finish ${publishStage}.\n\n${err?.message || 'Unknown error'}${code}\n\nIf this is a permission-denied error, deploy the updated Nexus Store Firestore rules file included with this update.`);
      } finally {
        if (!publishSucceeded && !publishFailed) window.nexusSetPublishPaused?.();
        if (submitBtn) {
          submitBtn.innerHTML = '<i class="ph-fill ph-lightning text-xl"></i> Publish App';
          submitBtn.disabled = false;
        }
      }
    });

    let publishAdImageBase64 = null;
    const publishAdImgInput = document.getElementById('publish-ad-image-input');
    if (publishAdImgInput) {
        publishAdImgInput.addEventListener('change', async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            try {
                const compressed = await compressImage(file, 700, 0.72);
                // Firestore documents have a 1 MiB limit; leave room for the ad's other fields.
                if (compressed.length > 700000) {
                    publishAdImgInput.value = '';
                    showModal('Image Too Large', 'Please choose a smaller or simpler banner image.');
                    return;
                }
                publishAdImageBase64 = compressed;
                const preview = document.getElementById('publish-ad-image-preview');
                const placeholder = document.getElementById('publish-ad-image-placeholder');
                if (preview) {
                    preview.src = publishAdImageBase64;
                    preview.classList.remove('hidden');
                }
                if (placeholder) placeholder.classList.add('hidden');
            } catch (err) {
                console.error('Ad banner image error:', err);
                showModal('Image Error', 'That image could not be processed. Please try another image.');
            }
        });
    }

    // Publish the ad and charge the fee in one Firestore transaction so a failed
    // ad write cannot consume coins. Both ad entry points use this shared routine.
    window.publishPromotedAd = async ({ targetAppId, text, imageUrl = null }) => {
        if (!currentUser) throw new Error('Please sign in before publishing an ad.');
        if (currentUserStatus !== 'active') throw new Error('Your account must be active to publish ads.');

        const tagline = String(text || '').trim();
        if (!tagline) throw new Error('Please enter an ad tagline.');

        const targetApp = (window.apps || []).find(a => a.id === targetAppId);
        if (!targetApp) throw new Error('That app could not be found. Refresh the store and try again.');
        // Ad buyers may promote any app in the visible store catalogue, not only their own.

        const userRef = doc(db, 'artifacts', appId, 'public', 'data', 'users', currentUser.uid);
        const adRef = doc(collection(db, 'artifacts', appId, 'public', 'data', 'promoted_ads'));
        await runTransaction(db, async (transaction) => {
            const userSnap = await transaction.get(userRef);
            if (!userSnap.exists()) throw new Error('Your Nexus account record could not be found.');
            const balance = Number(userSnap.data().balance ?? 0);
            if (!Number.isFinite(balance) || balance < 10000) {
                throw new Error('INSUFFICIENT_NEXUS_COINS');
            }
            transaction.update(userRef, { balance: balance - 10000 });
            transaction.set(adRef, {
                appId: targetAppId,
                text: tagline.slice(0, 80),
                imageUrl: imageUrl || null,
                authorId: currentUser.uid,
                timestamp: Date.now()
            });
        });

        // Logging is non-critical: once the transaction commits, don't tell the
        // user publishing failed just because an activity log couldn't be written.
        try {
            logActivity('PURCHASE', 'Ad Campaign', `Purchased ad for ${targetAppId} for 10000 coins.`);
        } catch (logErr) {
            console.warn('Ad was published, but its activity log could not be recorded:', logErr);
        }
        return adRef.id;
    };

    window.submitPublishAd = async (e) => {
        e.preventDefault();
        if (!currentUser) {
            showModal('Sign In Required', 'Please sign in before publishing an ad.');
            return;
        }

        const targetAppId = document.getElementById('publish-ad-target-app')?.value;
        const text = document.getElementById('publish-ad-text')?.value?.trim() || '';
        const btn = document.getElementById('publish-ad-submit-btn');
        if (!targetAppId) {
            showModal('Choose an App', 'Select an app from the store to promote.');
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
                imageUrl: publishAdImageBase64
            });

            // Reset only elements that exist, so UI cleanup can't turn a successful
            // publish into a misleading error message.
            const form = document.getElementById('upload-ad-form');
            if (form) form.reset();
            publishAdImageBase64 = null;
            const preview = document.getElementById('publish-ad-image-preview');
            const placeholder = document.getElementById('publish-ad-image-placeholder');
            if (preview) {
                preview.removeAttribute('src');
                preview.classList.add('hidden');
            }
            if (placeholder) placeholder.classList.remove('hidden');
            showToast('Ad Published!', 'Your ad is now being promoted across NexusStore.', 'ph-megaphone', 'yellow');
            window.navigate(isFromAdmin ? 'admin' : 'home');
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
                btn.innerHTML = 'Pay 10,000 <i class="ph-fill ph-coin"></i> & Publish Ad';
            }
        }
    };

    // --- ADMIN LOGIC & KEYBOARD SHORTCUTS ---
    let secretBuffer = '';
    const secretCode = '07312012';
    
    document.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      
      if (e.key === '/') {
        e.preventDefault();
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
           searchInput.focus();
           window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }
      
      secretBuffer += e.key;
      if (secretBuffer.length > secretCode.length) {
        secretBuffer = secretBuffer.slice(-secretCode.length);
      }
      
      if (secretBuffer === secretCode) {
        secretBuffer = ''; 
        if (currentUser && nexusIsAdminEmail(currentUser.email)) {
            window.isAuthorizedAdmin = true;
            localStorage.setItem('nexus_admin_verified', 'true');
            window.nexusSyncSeasonalThemes?.();
            navigate('admin');
            if (currentView === 'details' && selectedAppId) renderDetails(selectedAppId);
        }
      }
    });
