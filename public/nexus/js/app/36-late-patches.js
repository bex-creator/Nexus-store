'use strict';
    // Nexus Publishing Studio: clearer workflow, live listing preview, readiness checklist,
    // and local-only draft recovery (IndexedDB; no additional Firebase writes).
    (() => {
      const form = document.getElementById('upload-form');
      const uploadView = document.getElementById('view-upload');
      if (!form || !uploadView || form.dataset.nexusPublishingStudio === '1') return;
      form.dataset.nexusPublishingStudio = '1';

      const outerCard = uploadView.querySelector(':scope > .max-w-3xl, :scope > .max-w-6xl');
      if (outerCard) {
        outerCard.classList.remove('max-w-3xl');
        outerCard.classList.add('max-w-6xl');
      }

      const direct = Array.from(form.children);
      const containing = (id) => direct.find(node => node.querySelector('#' + id)) || null;
      const nodeDetails = [containing('app-title'), containing('app-category'), containing('app-version'), containing('app-description')].filter(Boolean);
      const nodeTransparency = containing('app-privacy-policy-url');
      const nodeRelease = containing('app-release-mode');
      const nodeMedia = containing('app-icon-input');

      // Listing visibility and release type answer different questions, so keep both
      // controls but group them together under Release plan to avoid contradictory UI.
      const visibilitySelect = document.getElementById('app-visibility');
      const visibilityField = visibilitySelect?.parentElement || null;
      const visibilityGrid = visibilityField?.parentElement || null;
      const releaseGrid = nodeRelease?.querySelector('#app-release-mode')?.parentElement?.parentElement || null;
      const releaseDateField = nodeRelease?.querySelector('#app-release-date')?.parentElement || null;
      if (visibilityField && visibilityGrid && releaseGrid && releaseDateField) {
        const visibilityLabel = visibilityField.querySelector('label');
        if (visibilityLabel) {
          visibilityLabel.textContent = 'Listing visibility';
          visibilityLabel.setAttribute('for', 'app-visibility');
        }
        const publicOption = visibilitySelect.querySelector('option[value="public"]');
        const privateOption = visibilitySelect.querySelector('option[value="private"]');
        if (publicOption) publicOption.textContent = 'Public listing';
        if (privateOption) privateOption.textContent = 'Private listing';

        if (!visibilityField.querySelector('.nexus-publish-visibility-note')) {
          const visibilityNote = document.createElement('p');
          visibilityNote.className = 'nexus-publish-visibility-note text-[11px] leading-relaxed text-slate-500 mt-1';
          visibilityNote.textContent = 'Controls whether the listing appears in the public catalogue. Release type controls when and how the app is launched.';
          visibilityField.appendChild(visibilityNote);
        }

        visibilityGrid.classList.remove('sm:grid-cols-3');
        visibilityGrid.classList.add('sm:grid-cols-2');
        releaseDateField.classList.add('sm:col-span-2');
        releaseGrid.insertBefore(visibilityField, releaseDateField);
      }
      const nodeBuild = containing('btn-payload-code');
      const nodeActions = containing('btn-submit');
      const assigned = new Set([...nodeDetails, nodeTransparency, nodeRelease, nodeMedia, nodeBuild, nodeActions].filter(Boolean));
      const extras = direct.filter(node => !assigned.has(node) && node.tagName !== 'HR');

      const main = document.createElement('div');
      main.className = 'min-w-0 space-y-5';
      main.innerHTML = `
        <div class="nexus-publish-hero">
          <div class="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div class="text-[10px] font-black uppercase tracking-[.2em] text-cyan-300 mb-2"><i class="ph-fill ph-rocket-launch mr-1"></i> Creator tools</div>
              <h2 class="text-2xl sm:text-3xl font-black tracking-tight text-white">Publishing Studio</h2>
              <p class="text-sm text-slate-400 mt-2 max-w-2xl">Prepare your listing, check the build, and review how it will appear before you publish.</p>
            </div>
            <div class="rounded-xl border border-white/10 bg-black/20 px-3 py-2 text-right">
              <div id="nexus-publish-draft-badge" class="text-xs font-bold text-slate-300"><i class="ph ph-cloud-check mr-1"></i> Local draft ready</div>
              <div id="nexus-publish-complete-count" class="text-[11px] text-slate-500 mt-1">0 of 7 checks complete</div>
            </div>
          </div>
          <div class="nexus-publish-progress mt-5"><span id="nexus-publish-progress-fill"></span></div>
          <div class="flex items-center justify-between gap-3 mt-2 text-[11px] text-slate-500"><span>Publishing readiness</span><span id="nexus-publish-progress-label">0%</span></div>
          <div id="nexus-publish-operation" class="nexus-publish-operation hidden" role="status" aria-live="polite" data-state="working">
            <div class="flex items-center justify-between gap-3"><span id="nexus-publish-operation-label" class="text-xs font-extrabold text-cyan-100">Preparing your release</span><span id="nexus-publish-operation-step" class="text-[10px] font-bold text-slate-400">Ready</span></div>
            <div class="nexus-publish-operation-track"><span id="nexus-publish-operation-fill"></span></div>
            <p id="nexus-publish-operation-detail" class="text-[10px] text-slate-400 mt-2">Keep this page open while Nexus Store saves your app.</p>
          </div>
        </div>
        <nav class="nexus-publish-step-nav" aria-label="Publish sections">
          <button type="button" class="nexus-publish-step-link" data-pub-jump="nexus-publish-step-details"><span class="nps-number">1</span><span>Details</span></button>
          <button type="button" class="nexus-publish-step-link" data-pub-jump="nexus-publish-step-media"><span class="nps-number">2</span><span>Artwork</span></button>
          <button type="button" class="nexus-publish-step-link" data-pub-jump="nexus-publish-step-build"><span class="nps-number">3</span><span>Build</span></button>
          <button type="button" class="nexus-publish-step-link" data-pub-jump="nexus-publish-step-release"><span class="nps-number">4</span><span>Release</span></button>
        </nav>
      `;
      const aside = document.createElement('aside');
      aside.className = 'nexus-publish-sidebar xl:sticky xl:top-24';
      aside.innerHTML = `
        <section id="nexus-publish-preview-page" class="nexus-publish-card overflow-hidden relative" aria-label="Live app page preview">
          <div id="nexus-publish-preview-page-background" aria-hidden="true"></div>
          <div id="nexus-publish-preview-page-tint" aria-hidden="true" style="background:linear-gradient(180deg,rgba(15,23,42,.70),rgba(8,14,24,.94));"></div>
          <div class="nexus-publish-preview-page-content p-4">
            <div class="flex items-center justify-between gap-2 mb-3"><h3 class="font-black text-sm text-white">Live app page preview</h3><span class="text-[9px] uppercase tracking-wider font-black text-cyan-300 border border-cyan-400/20 rounded-full px-2 py-1">Live</span></div>
            <div id="nexus-publish-preview-page-banner" class="relative mb-4 h-20 overflow-hidden rounded-xl border border-white/10" style="background:linear-gradient(135deg,rgba(14,116,144,.55),rgba(67,56,202,.45))">
              <div id="nexus-publish-preview-page-banner-image" class="absolute inset-0 bg-center bg-cover opacity-0"></div>
              <div class="absolute inset-0 bg-gradient-to-b from-slate-950/10 via-slate-950/15 to-slate-950/75"></div>
              <div class="absolute bottom-2 left-3 right-3 flex items-center justify-between gap-2"><span class="text-[9px] font-black uppercase tracking-[.16em] text-white/85">Full app page</span><span id="nexus-publish-preview-page-palette-label" class="text-[9px] font-bold text-white/75">Default colors</span></div>
            </div>
            <div class="flex items-start gap-3">
              <div id="nexus-publish-preview-icon-wrap" class="shrink-0"><div id="nexus-publish-preview-icon-fallback" class="nexus-publish-preview-icon grid place-items-center text-white text-2xl"><i class="ph-fill ph-app-window"></i></div><img id="nexus-publish-preview-icon" class="nexus-publish-preview-icon hidden" alt="App icon preview"></div>
              <div class="min-w-0 flex-1">
                <h4 id="nexus-publish-preview-title" class="font-black text-sm text-white break-words">Your app name</h4>
                <p id="nexus-publish-preview-developer" class="text-xs text-slate-200/80 mt-1">by your studio</p>
                <div class="flex flex-wrap gap-1.5 mt-2"><span id="nexus-publish-preview-category" class="text-[10px] rounded-full px-2 py-1 bg-slate-950/35 border border-white/15 text-white/90">Games</span><span id="nexus-publish-preview-price" class="text-[10px] rounded-full px-2 py-1 bg-emerald-400/15 border border-emerald-300/25 text-emerald-200">Free</span></div>
              </div>
            </div>
            <p id="nexus-publish-preview-description" class="text-xs leading-relaxed text-white/80 mt-4">Your description will appear here. Explain what makes your app useful or fun.</p>
            <div id="nexus-publish-preview-shots" class="hidden flex gap-2 mt-4 overflow-x-auto pb-1"></div>
            <div class="mt-4 pt-3 border-t border-white/15 flex items-center justify-between text-[10px] text-white/65"><span id="nexus-publish-preview-version">Version 1.0.0</span><span id="nexus-publish-preview-release">Public release</span></div>
            <div class="mt-4 rounded-xl border border-white/15 bg-slate-950/35 p-3"><div class="text-[10px] font-extrabold text-white/90">App page content</div><p class="text-[10px] text-white/65 mt-1">The background continues behind the header, screenshots, status, and details.</p></div>
          </div>
        </section>
        <section class="nexus-publish-card">
          <div class="flex items-center justify-between gap-2"><h3 class="font-black text-sm text-white">Pre-publish checks</h3><i class="ph-fill ph-list-checks text-cyan-300 text-lg"></i></div>
          <div id="nexus-publish-checklist" class="mt-3"></div>
          <p class="text-[10px] text-slate-500 mt-3 leading-relaxed">These checks help catch missing fields. They do not guarantee app safety or correct behavior.</p>
        </section>
        <section class="nexus-publish-card">
          <div class="font-black text-sm text-white">Draft recovery</div>
          <p class="text-xs text-slate-400 mt-1 mb-3">Drafts stay in this browser on this device. They are not uploaded to Firebase.</p>
          <div class="space-y-2">
            <button type="button" id="nexus-publish-save-draft" class="nexus-publish-local-btn"><i class="ph-bold ph-floppy-disk"></i> Save draft now</button>
            <button type="button" id="nexus-publish-restore-draft" class="nexus-publish-local-btn"><i class="ph-bold ph-clock-counter-clockwise"></i> Restore last draft</button>
            <button type="button" id="nexus-publish-clear-draft" class="nexus-publish-local-btn text-rose-300"><i class="ph-bold ph-trash"></i> Clear saved draft</button>
          </div>
          <p id="nexus-publish-draft-status" class="nexus-publish-draft-status mt-3" role="status" aria-live="polite">Changes will be saved locally as you work.</p>
        </section>
      `;

      const makeStep = (id, number, title, subtitle, icon) => {
        const section = document.createElement('section');
        section.id = id;
        section.className = 'nexus-publish-step space-y-4';
        section.innerHTML = `<div class="nexus-publish-step-head"><div class="nexus-publish-step-icon"><i class="ph-fill ${icon}"></i></div><div><div class="text-[10px] uppercase tracking-[.18em] font-black text-cyan-300">Step ${number}</div><h3 class="text-lg font-black text-white mt-1">${title}</h3><p class="text-xs text-slate-400 mt-1">${subtitle}</p></div></div>`;
        const content = document.createElement('div');
        content.className = 'space-y-4';
        section.appendChild(content);
        return {section, content};
      };

      const detailsStep = makeStep('nexus-publish-step-details', 1, 'Tell people about your app', 'A clear name and description help users understand what they are opening.', 'ph-text-aa');
      const mediaStep = makeStep('nexus-publish-step-media', 2, 'Make the listing stand out', 'Use a recognizable icon and real screenshots of the app.', 'ph-images');
      const buildStep = makeStep('nexus-publish-step-build', 3, 'Add the app itself', 'Use your HTML code or point to a website you control.', 'ph-code');
      const releaseStep = makeStep('nexus-publish-step-release', 4, 'Review release settings', 'Choose how the app appears, check the final preview, then publish.', 'ph-rocket-launch');

      form.className = 'grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_310px] gap-5 sm:gap-6 p-5 sm:p-8 items-start';
      form.replaceChildren(main, aside);
      nodeDetails.forEach(node => detailsStep.content.appendChild(node));
      if (nodeMedia) mediaStep.content.appendChild(nodeMedia);
      const pageBackgroundPanel = document.createElement('section');
      pageBackgroundPanel.className = 'nexus-publish-card space-y-3';
      pageBackgroundPanel.innerHTML = `
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <div class="flex items-center gap-2"><i class="ph-fill ph-panorama text-xl text-cyan-300"></i><h4 class="text-sm font-black text-white">App page background <span class="text-[10px] font-bold text-slate-500">OPTIONAL</span></h4></div>
            <p class="text-xs text-slate-400 mt-1">Upload an image for the entire app details page. It will sit behind the header, preview, status, and page content, with matching accent colors and a readability overlay.</p>
          </div>
          <span class="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-1 text-[9px] font-black uppercase tracking-wider text-cyan-200">Live preview</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_150px] gap-3 items-stretch">
          <label for="app-page-background-input" class="flex min-h-[112px] cursor-pointer items-center justify-center gap-3 rounded-2xl border border-dashed border-slate-600 bg-slate-900/55 p-4 text-center transition hover:border-cyan-400 hover:bg-cyan-500/5">
            <input id="app-page-background-input" type="file" accept=".jpg,.jpeg,.png,.webp,.avif,image/jpeg,image/png,image/webp,image/avif" aria-label="Choose app page background image" class="sr-only">
            <span class="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-cyan-400/10 text-cyan-300"><i class="ph-bold ph-upload-simple text-xl"></i></span>
            <span class="min-w-0 text-left"><span class="block text-xs font-extrabold text-slate-100">Choose background image</span><span class="mt-1 block text-[10px] leading-relaxed text-slate-500">JPG, PNG, WebP or AVIF · compressed automatically</span></span>
          </label>
          <div class="relative min-h-[112px] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900/70">
            <img id="nexus-publish-page-bg-thumb" class="absolute inset-0 h-full w-full object-cover hidden" alt="Uploaded app page background">
            <div id="nexus-publish-page-bg-thumb-empty" class="absolute inset-0 grid place-items-center text-slate-500"><span class="text-center"><i class="ph ph-image text-2xl"></i><span class="mt-1 block text-[10px]">No image selected</span></span></div>
            <button type="button" id="nexus-publish-page-bg-remove" class="absolute right-2 top-2 hidden rounded-lg border border-white/15 bg-slate-950/80 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-500/80">Remove</button>
          </div>
        </div>
        <div class="flex items-center justify-between gap-3"><p id="nexus-publish-page-bg-status" class="text-[10px] text-slate-500" role="status" aria-live="polite">No background selected. Your normal app page design will be used.</p><div id="nexus-publish-page-bg-swatches" class="flex items-center gap-1.5" aria-label="Matched theme colors"></div></div>
      `;
      mediaStep.content.appendChild(pageBackgroundPanel);
      if (nodeBuild) buildStep.content.appendChild(nodeBuild);
      if (nodeTransparency) releaseStep.content.appendChild(nodeTransparency);
      if (nodeRelease) releaseStep.content.appendChild(nodeRelease);
      extras.forEach(node => releaseStep.content.appendChild(node));
      if (nodeActions) releaseStep.content.appendChild(nodeActions);
      const stepSections = [detailsStep.section, mediaStep.section, buildStep.section, releaseStep.section];
      main.append(...stepSections);

      const stepJumpButtons = Array.from(main.querySelectorAll('[data-pub-jump]'));
      const setActiveStep = (sectionId) => {
        stepJumpButtons.forEach(button => {
          const active = button.dataset.pubJump === sectionId;
          button.classList.toggle('active', active);
          if (active) button.setAttribute('aria-current', 'step');
          else button.removeAttribute('aria-current');
        });
      };
      const jumpToStep = (sectionId, focusId = null) => {
        const section = document.getElementById(sectionId);
        if (!section) return;
        setActiveStep(sectionId);
        section.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (focusId) {
          window.setTimeout(() => {
            const field = document.getElementById(focusId);
            if (field && field.type !== 'file') field.focus({ preventScroll: true });
          }, 260);
        }
      };

      stepSections.forEach((step, index) => {
        const footer = document.createElement('div');
        footer.className = 'nexus-publish-step-footer';
        const back = document.createElement('button');
        back.type = 'button';
        back.innerHTML = '<i class="ph-bold ph-arrow-left"></i> Back';
        back.disabled = index === 0;
        back.style.visibility = index === 0 ? 'hidden' : 'visible';
        back.addEventListener('click', () => jumpToStep(stepSections[index - 1].id));
        const count = document.createElement('span');
        count.className = 'nps-step-count';
        count.textContent = `Step ${index + 1} of 4`;
        const next = document.createElement('button');
        next.type = 'button';
        next.className = 'primary';
        if (index < stepSections.length - 1) {
          next.innerHTML = 'Continue <i class="ph-bold ph-arrow-right"></i>';
          next.addEventListener('click', () => jumpToStep(stepSections[index + 1].id));
        } else {
          next.innerHTML = '<i class="ph-bold ph-arrow-up"></i> Back to top';
          next.addEventListener('click', () => jumpToStep(stepSections[0].id));
        }
        footer.append(back, count, next);
        step.appendChild(footer);
      });

      stepJumpButtons.forEach(button => button.addEventListener('click', () => jumpToStep(button.dataset.pubJump)));
      setActiveStep(stepSections[0].id);
      if ('IntersectionObserver' in window) {
        const stepObserver = new IntersectionObserver(entries => {
          const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
          if (visible) setActiveStep(visible.target.id);
        }, { root: null, rootMargin: '-18% 0px -62% 0px', threshold: [0, 0.15, 0.35, 0.6] });
        stepSections.forEach(step => stepObserver.observe(step));
      }

      const getEl = id => document.getElementById(id);
      const fieldIds = ['app-title','app-developer','app-category','app-visibility','app-price','app-dynamic-pricing','app-version','app-changelog','app-description','app-privacy-policy-url','app-external-links','app-release-mode','app-release-date','app-beta-testers','app-code','app-url','app-allow-download'];
      let draftTimer = null;
      let isRestoringDraft = false;
      let indexedDraftAvailable = false;
      const DB_NAME = 'nexus-publish-local-drafts-v1';
      const DRAFT_ID = 'current-app-publish';

      const openDraftDb = () => new Promise((resolve, reject) => {
        if (!('indexedDB' in window)) return reject(new Error('Local draft storage is not supported by this browser.'));
        const request = indexedDB.open(DB_NAME, 1);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('drafts')) db.createObjectStore('drafts', { keyPath: 'id' });
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error || new Error('Could not open local draft storage.'));
      });
      const dbGetDraft = async () => {
        const db = await openDraftDb();
        try { return await new Promise((resolve, reject) => { const tx=db.transaction('drafts','readonly'); const req=tx.objectStore('drafts').get(DRAFT_ID); req.onsuccess=()=>resolve(req.result || null); req.onerror=()=>reject(req.error); }); }
        finally { db.close(); }
      };
      const dbPutDraft = async value => {
        const db = await openDraftDb();
        try { await new Promise((resolve,reject) => { const tx=db.transaction('drafts','readwrite'); tx.objectStore('drafts').put(value); tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error || new Error('Draft save was cancelled.')); }); }
        finally { db.close(); }
      };
      const dbDeleteDraft = async () => {
        const db = await openDraftDb();
        try { await new Promise((resolve,reject) => { const tx=db.transaction('drafts','readwrite'); tx.objectStore('drafts').delete(DRAFT_ID); tx.oncomplete=resolve; tx.onerror=()=>reject(tx.error); tx.onabort=()=>reject(tx.error || new Error('Draft clear was cancelled.')); }); }
        finally { db.close(); }
      };

      const iconImgOriginal = getEl('icon-preview');
      const screenshotPreviewOriginal = getEl('screenshots-preview');
      const screenshotFallback = getEl('screenshots-placeholder');
      const previewFallback = getEl('nexus-publish-preview-icon-fallback');
      const previewIcon = getEl('nexus-publish-preview-icon');
      const safePreviewImage = source => typeof source === 'string' && (/^data:image\//i.test(source) || /^https?:\/\//i.test(source)) ? source : '';
      const setPreviewText = (id, value) => { const el=getEl(id); if (el) el.textContent=value; };

      const pageBackgroundInput = getEl('app-page-background-input');
      const pageBackgroundThumb = getEl('nexus-publish-page-bg-thumb');
      const pageBackgroundEmpty = getEl('nexus-publish-page-bg-thumb-empty');
      const pageBackgroundRemove = getEl('nexus-publish-page-bg-remove');
      const pageBackgroundStatus = getEl('nexus-publish-page-bg-status');
      const pageBackgroundSwatches = getEl('nexus-publish-page-bg-swatches');
      const pagePreviewCard = getEl('nexus-publish-preview-page');
      const pagePreviewBackground = getEl('nexus-publish-preview-page-background');
      const pagePreviewTint = getEl('nexus-publish-preview-page-tint');
      const pagePreviewBanner = getEl('nexus-publish-preview-page-banner');
      const pagePreviewBannerImage = getEl('nexus-publish-preview-page-banner-image');
      const validThemeHex = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value : '';
      const hexRgba = (hex, alpha) => {
        const safe = validThemeHex(hex) || '#22d3ee';
        const value = parseInt(safe.slice(1), 16);
        return `rgba(${(value >> 16) & 255},${(value >> 8) & 255},${value & 255},${Math.max(0,Math.min(1,alpha))})`;
      };
      const updatePageBackgroundEditor = () => {
        const hasImage = !!safePreviewImage(appPageBackgroundBase64);
        if (pageBackgroundThumb) {
          if (hasImage) { pageBackgroundThumb.src = appPageBackgroundBase64; pageBackgroundThumb.classList.remove('hidden'); }
          else { pageBackgroundThumb.removeAttribute('src'); pageBackgroundThumb.classList.add('hidden'); }
        }
        pageBackgroundEmpty?.classList.toggle('hidden', hasImage);
        pageBackgroundRemove?.classList.toggle('hidden', !hasImage);
        if (pageBackgroundStatus) pageBackgroundStatus.textContent = hasImage ? 'Background ready. The image and matched colors are applied across the entire app details page.' : 'No background selected. Your normal app page design will be used.';
        if (pageBackgroundSwatches) {
          pageBackgroundSwatches.replaceChildren();
          const colors = [validThemeHex(appPageThemeColors?.accent), validThemeHex(appPageThemeColors?.secondary)].filter(Boolean);
          colors.forEach(color => { const swatch=document.createElement('span'); swatch.title=color; swatch.style.cssText=`width:15px;height:15px;border-radius:50%;background:${color};border:1px solid rgba(255,255,255,.3);display:inline-block`; pageBackgroundSwatches.appendChild(swatch); });
        }
      };
      const updatePagePreviewTheme = () => {
        const hasImage = !!safePreviewImage(appPageBackgroundBase64);
        const accent = validThemeHex(appPageThemeColors?.accent) || '#22d3ee';
        const secondary = validThemeHex(appPageThemeColors?.secondary) || '#6366f1';
        if (pagePreviewCard) {
          pagePreviewCard.style.borderColor = hexRgba(accent, hasImage ? .58 : .16);
          pagePreviewCard.style.boxShadow = hasImage ? `0 18px 42px ${hexRgba(accent,.22)}` : '';
        }
        if (pagePreviewBackground) {
          pagePreviewBackground.style.backgroundImage = hasImage ? `url("${appPageBackgroundBase64}")` : '';
          pagePreviewBackground.style.opacity = hasImage ? '.84' : '0';
        }
        if (pagePreviewTint) {
          pagePreviewTint.style.background = hasImage
            ? `linear-gradient(145deg,${hexRgba(accent,.18)} 0%,${hexRgba(secondary,.12)} 46%,rgba(5,10,20,.38) 100%),linear-gradient(180deg,rgba(8,14,24,.06),rgba(8,14,24,.28))`
            : 'linear-gradient(180deg,rgba(15,23,42,.70),rgba(8,14,24,.94))';
        }
        if (pagePreviewBanner) pagePreviewBanner.style.background = `linear-gradient(135deg,${hexRgba(accent,.42)},${hexRgba(secondary,.34)})`;
        if (pagePreviewBannerImage) {
          pagePreviewBannerImage.style.backgroundImage = '';
          pagePreviewBannerImage.style.opacity = '0';
        }
        setPreviewText('nexus-publish-preview-page-palette-label', hasImage ? 'Full-page theme matched' : 'Default colors');
        updatePageBackgroundEditor();
      };
      if (pageBackgroundInput) {
        // Clear the input before the picker opens so selecting the same file again fires change.
        pageBackgroundInput.addEventListener('click', () => { pageBackgroundInput.value = ''; });
        pageBackgroundInput.addEventListener('change', async event => {
          const file = event.currentTarget.files?.[0];
          if (!file) return;
          if (pageBackgroundStatus) pageBackgroundStatus.textContent = 'Optimizing image…';
          pageBackgroundInput.disabled = true;
          try {
            const compressed = await compressAppPageBackground(file);
            // Palette matching is decorative; a palette failure must never discard the image.
            let palette = { accent: '#22d3ee', secondary: '#6366f1' };
            try {
              const extracted = await extractAppPageThemeColors(compressed);
              palette = {
                accent: validThemeHex(extracted?.accent) || palette.accent,
                secondary: validThemeHex(extracted?.secondary) || palette.secondary
              };
            } catch (paletteError) {
              console.warn('Could not extract background colors; using the default palette.', paletteError);
            }
            appPageBackgroundBase64 = compressed;
            appPageThemeColors = palette;
            updatePublishingPreview();
            if (pageBackgroundStatus) {
              pageBackgroundStatus.textContent = `Background added · ${(compressed.length * .75 / 1024).toFixed(0)} KB optimized · preview updated.`;
            }
            scheduleLocalDraftSave();
          } catch (error) {
            console.error('App page background processing failed:', error);
            if (pageBackgroundStatus) pageBackgroundStatus.textContent = error?.message || 'Could not process this background image.';
          } finally {
            pageBackgroundInput.disabled = false;
            pageBackgroundInput.value = '';
          }
        });
      }
      pageBackgroundRemove?.addEventListener('click', () => {
        appPageBackgroundBase64 = null;
        appPageThemeColors = null;
        if (pageBackgroundInput) pageBackgroundInput.value = '';
        updatePublishingPreview();
        scheduleLocalDraftSave();
      });

      const publishStageInfo = {
        'checking the app source': ['Checking your app source', 'Step 1', 12],
        'saving the private beta release': ['Saving the private beta and tester invites', 'Step 2', 52],
        'updating the app listing': ['Updating your Store listing', 'Step 2', 62],
        'creating the public app listing': ['Creating your Store listing', 'Step 2', 62],
        'saving the security review log': ['Saving security review details', 'Step 3', 78],
        'sending Coming Soon notifications': ['Sending Coming Soon notifications', 'Step 4', 88],
        'sending publisher-follow notification': ['Notifying followers', 'Step 5', 94]
      };
      window.nexusSetPublishStage = stage => {
        const panel=getEl('nexus-publish-operation'); if(!panel) return;
        const info=publishStageInfo[stage] || [String(stage || 'Publishing'), 'In progress', 35];
        panel.classList.remove('hidden'); panel.dataset.state='working';
        setPreviewText('nexus-publish-operation-label', info[0]);
        setPreviewText('nexus-publish-operation-step', info[1]);
        setPreviewText('nexus-publish-operation-detail', 'Keep this page open while Nexus Store saves your app.');
        const fill=getEl('nexus-publish-operation-fill'); if(fill) fill.style.width=info[2]+'%';
      };
      window.nexusSetPublishComplete = () => {
        const panel=getEl('nexus-publish-operation'); if(!panel) return;
        panel.classList.remove('hidden'); panel.dataset.state='success';
        setPreviewText('nexus-publish-operation-label', 'Published successfully');
        setPreviewText('nexus-publish-operation-step', 'Complete');
        setPreviewText('nexus-publish-operation-detail', 'Your Store listing was saved. You can now view it in Nexus Store.');
        const fill=getEl('nexus-publish-operation-fill'); if(fill) fill.style.width='100%';
      };
      window.nexusSetPublishFailure = (stage, detail) => {
        const panel=getEl('nexus-publish-operation'); if(!panel) return;
        panel.classList.remove('hidden'); panel.dataset.state='error';
        setPreviewText('nexus-publish-operation-label', 'Publishing could not finish');
        setPreviewText('nexus-publish-operation-step', 'Needs attention');
        setPreviewText('nexus-publish-operation-detail', `Stopped while ${stage || 'saving your app'}. ${String(detail || 'Review the error message and try again.').slice(0,180)}`);
        const fill=getEl('nexus-publish-operation-fill'); if(fill) fill.style.width='100%';
      };
      window.nexusSetPublishPaused = () => {
        const panel=getEl('nexus-publish-operation'); if(!panel) return;
        panel.classList.remove('hidden'); panel.dataset.state='error';
        setPreviewText('nexus-publish-operation-label', 'Publishing paused');
        setPreviewText('nexus-publish-operation-step', 'Review needed');
        setPreviewText('nexus-publish-operation-detail', 'Review the warning above, fix the highlighted section, and try again.');
      };
      window.nexusPublishingHandleValidationMessage = (title, message) => {
        if (uploadView.classList.contains('hidden') || form.classList.contains('hidden')) return;
        const text = `${title || ''} ${message || ''}`.toLowerCase();
        let sectionId = null, focusId = null;
        if (/missing media|app icon|screenshot|image could not be processed/.test(text)) {
          sectionId='nexus-publish-step-media';
          focusId=/screenshot/.test(text)?'app-screenshots-input':'app-icon-input';
        } else if (/missing content|html is too large|invalid link|missing or invalid link|app url|source code|security indicator/.test(text)) {
          sectionId='nexus-publish-step-build';
          focusId=payloadType==='url'?'app-url':'app-code';
        } else if (/beta|tester|privacy policy|external link|paid publishing|release/.test(text)) {
          sectionId='nexus-publish-step-release';
          focusId=/tester/.test(text)?'app-beta-testers':/privacy/.test(text)?'app-privacy-policy-url':/external/.test(text)?'app-external-links':'app-release-mode';
        } else if (/app details|app name|developer|description|category|version/.test(text)) {
          sectionId='nexus-publish-step-details';
          focusId=/developer/.test(text)?'app-developer':/description/.test(text)?'app-description':/version/.test(text)?'app-version':'app-title';
        } else if (/publish failed|permission-denied|firestore/.test(text)) {
          sectionId='nexus-publish-step-release';
        }
        if (sectionId) jumpToStep(sectionId, focusId);
      };

      const checkState = () => {
        const releaseMode = getEl('app-release-mode')?.value || 'public';
        const titleOk = !!getEl('app-title')?.value.trim();
        const devOk = !!getEl('app-developer')?.value.trim();
        const descOk = !!getEl('app-description')?.value.trim();
        const iconSrc = safePreviewImage(iconPreviewBase64) || safePreviewImage(iconImgOriginal?.getAttribute('src'));
        const iconOk = !!iconSrc;
        const shots = (Array.isArray(screenshotsBase64) ? screenshotsBase64 : []).filter(Boolean);
        const shotOk = shots.length > 0 || !!screenshotPreviewOriginal?.querySelector('img');
        const buildOk = releaseMode === 'comingSoon' || (payloadType === 'url'
          ? (() => { try { const u = new URL(getEl('app-url')?.value.trim() || ''); return ['http:','https:'].includes(u.protocol); } catch (_) { return false; } })()
          : (getEl('app-code')?.value.trim().length || 0) > 20);
        const betaEmails = (getEl('app-beta-testers')?.value || '').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
        const betaOk = releaseMode !== 'beta' || betaEmails.some(email => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email));
        const releaseOk = !!releaseMode && betaOk;
        return [
          {label:'App name',ok:titleOk},
          {label:'Developer / studio',ok:devOk},
          {label:'Description',ok:descOk},
          {label:'App icon',ok:iconOk},
          {label:'At least one screenshot',ok:shotOk},
          {label:'App build or valid URL',ok:buildOk},
          {label:'Release settings',ok:releaseOk}
        ];
      };

      getEl('btn-submit')?.addEventListener('click', () => {
        const firstMissing = checkState().find(item => !item.ok);
        if (!firstMissing) return;
        const routes = {
          'App name': ['nexus-publish-step-details','app-title'],
          'Developer / studio': ['nexus-publish-step-details','app-developer'],
          'Description': ['nexus-publish-step-details','app-description'],
          'App icon': ['nexus-publish-step-media','app-icon-input'],
          'At least one screenshot': ['nexus-publish-step-media','app-screenshots-input'],
          'App build or valid URL': ['nexus-publish-step-build',payloadType==='url'?'app-url':'app-code'],
          'Release settings': ['nexus-publish-step-release','app-release-mode']
        };
        const route=routes[firstMissing.label]; if(route) jumpToStep(route[0],route[1]);
      });
      form.addEventListener('invalid', event => {
        const section=event.target?.closest?.('.nexus-publish-step');
        if(section) setActiveStep(section.id);
      }, true);

      const updatePublishingPreview = () => {
        const title = getEl('app-title')?.value.trim() || 'Your app name';
        const developer = getEl('app-developer')?.value.trim() || 'your studio';
        const description = getEl('app-description')?.value.trim() || 'Your description will appear here. Explain what makes your app useful or fun.';
        const category = getEl('app-category')?.value || 'Games';
        const price = Math.max(0, Number(getEl('app-price')?.value) || 0);
        const version = getEl('app-version')?.value.trim() || '1.0.0';
        const releaseMode = getEl('app-release-mode')?.value || 'public';
        setPreviewText('nexus-publish-preview-title', title);
        setPreviewText('nexus-publish-preview-developer', 'by ' + developer);
        setPreviewText('nexus-publish-preview-description', description);
        setPreviewText('nexus-publish-preview-category', category);
        setPreviewText('nexus-publish-preview-price', price === 0 ? 'Free' : `${price.toLocaleString()} Coins`);
        setPreviewText('nexus-publish-preview-version', 'Version ' + version);
        setPreviewText('nexus-publish-preview-release', releaseMode === 'comingSoon' ? 'Coming Soon' : releaseMode === 'beta' ? 'Private beta' : 'Public release');

        const iconSrc = safePreviewImage(iconPreviewBase64) || safePreviewImage(iconImgOriginal?.getAttribute('src'));
        if (iconSrc) { previewIcon.src=iconSrc; previewIcon.classList.remove('hidden'); previewFallback.classList.add('hidden'); }
        else { previewIcon.removeAttribute('src'); previewIcon.classList.add('hidden'); previewFallback.classList.remove('hidden'); }

        updatePagePreviewTheme();

        const shotContainer = getEl('nexus-publish-preview-shots');
        const screenshotSources = (Array.isArray(screenshotsBase64) ? screenshotsBase64 : []).map(safePreviewImage).filter(Boolean);
        if (!screenshotSources.length && screenshotPreviewOriginal) screenshotPreviewOriginal.querySelectorAll('img').forEach(img => { const src=safePreviewImage(img.getAttribute('src')); if (src && !screenshotSources.includes(src)) screenshotSources.push(src); });
        shotContainer.replaceChildren();
        screenshotSources.slice(0,3).forEach(src => { const img=document.createElement('img'); img.className='nexus-publish-preview-shot'; img.src=src; img.alt='App screenshot preview'; shotContainer.appendChild(img); });
        shotContainer.classList.toggle('hidden', screenshotSources.length===0);

        const items = checkState();
        const complete = items.filter(item=>item.ok).length;
        const pct = Math.round(complete/items.length*100);
        getEl('nexus-publish-progress-fill').style.width = pct + '%';
        setPreviewText('nexus-publish-progress-label', pct + '%');
        setPreviewText('nexus-publish-complete-count', `${complete} of ${items.length} checks complete`);
        getEl('nexus-publish-checklist').replaceChildren();
        items.forEach(item => {
          const row=document.createElement('div'); row.className='nexus-publish-check'+(item.ok?' complete':'');
          const mark=document.createElement('span'); mark.className='nps-checkmark'; mark.innerHTML=item.ok?'<i class="ph-bold ph-check"></i>':'<i class="ph-bold ph-minus"></i>';
          const text=document.createElement('span'); text.textContent=item.label;
          row.append(mark,text); getEl('nexus-publish-checklist').appendChild(row);
        });
        const badge = getEl('nexus-publish-draft-badge');
        if (badge) badge.innerHTML = pct===100 ? '<i class="ph-fill ph-check-circle mr-1 text-emerald-300"></i> Ready for review' : '<i class="ph ph-list-checks mr-1"></i> In progress';
      };

      const updateDraftButtons = async () => {
        const disabled = !!editingAppId;
        getEl('nexus-publish-save-draft').disabled = disabled;
        getEl('nexus-publish-restore-draft').disabled = disabled || !indexedDraftAvailable;
        getEl('nexus-publish-clear-draft').disabled = disabled || !indexedDraftAvailable;
        if (disabled) setPreviewText('nexus-publish-draft-status', 'Local draft recovery is paused while editing an already-published app.');
      };

      const makeDraftRecord = () => {
        const values = {};
        fieldIds.forEach(id => {
          const el=getEl(id); if (!el) return;
          values[id] = el.type === 'checkbox' ? !!el.checked : String(el.value ?? '');
        });
        return {
          id: DRAFT_ID,
          savedAt: Date.now(),
          values,
          payloadType: payloadType === 'url' ? 'url' : 'code',
          icon: safePreviewImage(iconPreviewBase64) || safePreviewImage(iconImgOriginal?.getAttribute('src')) || null,
          screenshots: (Array.isArray(screenshotsBase64) ? screenshotsBase64 : []).map(safePreviewImage).filter(Boolean),
          pageBackground: safePreviewImage(appPageBackgroundBase64) || null,
          pageThemeColors: appPageThemeColors ? { accent: validThemeHex(appPageThemeColors.accent), secondary: validThemeHex(appPageThemeColors.secondary) } : null
        };
      };
      const saveLocalDraft = async (manual=false) => {
        if (editingAppId || isRestoringDraft) return;
        try {
          await dbPutDraft(makeDraftRecord());
          indexedDraftAvailable = true;
          const savedAt = new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
          setPreviewText('nexus-publish-draft-status', `Saved on this device at ${savedAt}. Not uploaded to Firebase.`);
          setPreviewText('nexus-publish-draft-badge', 'Draft saved locally');
          await updateDraftButtons();
        } catch (error) {
          console.warn('Could not save local publishing draft:', error);
          setPreviewText('nexus-publish-draft-status', 'Local save failed. Check this browser’s available storage.');
        }
      };
      const scheduleLocalDraftSave = () => {
        if (editingAppId || isRestoringDraft) return;
        clearTimeout(draftTimer);
        setPreviewText('nexus-publish-draft-status', 'Saving draft locally…');
        draftTimer = setTimeout(() => { void saveLocalDraft(false); }, 900);
      };

      getEl('nexus-publish-save-draft').addEventListener('click', () => { void saveLocalDraft(true); });
      getEl('nexus-publish-restore-draft').addEventListener('click', async () => {
        if (editingAppId) return;
        try {
          const record = await dbGetDraft();
          if (!record) { indexedDraftAvailable=false; await updateDraftButtons(); setPreviewText('nexus-publish-draft-status','No saved draft exists on this device yet.'); return; }
          if (!window.confirm('Restore your last local publishing draft? This will replace the fields currently in the form.')) return;
          isRestoringDraft = true;
          fieldIds.forEach(id => {
            const el=getEl(id); if (!el || !(id in (record.values||{}))) return;
            if (el.type === 'checkbox') el.checked = !!record.values[id];
            else el.value = String(record.values[id] ?? '');
          });
          iconPreviewBase64 = safePreviewImage(record.icon) || null;
          screenshotsBase64 = Array.isArray(record.screenshots) ? record.screenshots.map(safePreviewImage).filter(Boolean).slice(0,3) : [];
          appPageBackgroundBase64 = safePreviewImage(record.pageBackground) || null;
          appPageThemeColors = record.pageThemeColors && typeof record.pageThemeColors === 'object' ? {
            accent: validThemeHex(record.pageThemeColors.accent) || '#22d3ee',
            secondary: validThemeHex(record.pageThemeColors.secondary) || '#6366f1'
          } : null;
          if (pageBackgroundInput) pageBackgroundInput.value = '';
          if (iconImgOriginal) {
            if (iconPreviewBase64) { iconImgOriginal.src=iconPreviewBase64; iconImgOriginal.classList.remove('hidden'); getEl('icon-placeholder')?.classList.add('hidden'); }
            else { iconImgOriginal.removeAttribute('src'); iconImgOriginal.classList.add('hidden'); getEl('icon-placeholder')?.classList.remove('hidden'); }
          }
          if (screenshotPreviewOriginal) {
            screenshotPreviewOriginal.replaceChildren();
            screenshotsBase64.forEach(src => { const img=document.createElement('img'); img.src=src; img.alt='Saved screenshot preview'; img.className='h-32 w-auto rounded-2xl object-cover shadow-md border border-slate-200 dark:border-slate-700'; screenshotPreviewOriginal.appendChild(img); });
            screenshotPreviewOriginal.classList.toggle('hidden', screenshotsBase64.length===0);
            screenshotFallback?.classList.toggle('hidden', screenshotsBase64.length>0);
          }
          payloadType = record.payloadType === 'url' ? 'url' : 'code';
          updatePayloadToggleUI();
          getEl('app-code')?.dispatchEvent(new Event('input',{bubbles:true}));
          isRestoringDraft = false;
          updatePublishingPreview();
          setPreviewText('nexus-publish-draft-status', 'Draft restored from this device.');
          await updateDraftButtons();
        } catch (error) {
          isRestoringDraft = false;
          console.warn('Could not restore local publishing draft:', error);
          setPreviewText('nexus-publish-draft-status', 'Could not restore the draft from local browser storage.');
        }
      });
      getEl('nexus-publish-clear-draft').addEventListener('click', async () => {
        if (editingAppId) return;
        if (!window.confirm('Clear the saved publishing draft from this browser? This does not affect published apps.')) return;
        try { await dbDeleteDraft(); indexedDraftAvailable=false; setPreviewText('nexus-publish-draft-status','Saved local draft cleared. Current form values were not changed.'); await updateDraftButtons(); }
        catch(error) { console.warn(error); setPreviewText('nexus-publish-draft-status','Could not clear the local draft.'); }
      });

      form.addEventListener('input', () => { updatePublishingPreview(); scheduleLocalDraftSave(); });
      form.addEventListener('change', () => { updatePublishingPreview(); scheduleLocalDraftSave(); });
      const previewObserver = new MutationObserver(() => { updatePublishingPreview(); scheduleLocalDraftSave(); });
      if (iconImgOriginal) previewObserver.observe(iconImgOriginal,{attributes:true,attributeFilter:['src','class']});
      if (screenshotPreviewOriginal) previewObserver.observe(screenshotPreviewOriginal,{attributes:true,childList:true,subtree:true,attributeFilter:['src','class']});

      window.nexusDeleteLocalPublishDraft = async () => {
        try { await dbDeleteDraft(); indexedDraftAvailable=false; }
        catch (error) { console.warn('Could not clear published local draft:', error); }
      };
      window.nexusRefreshPublishingStudio = () => { updatePageBackgroundEditor(); updatePublishingPreview(); window.updatePublishRollbackButton?.(); void updateDraftButtons(); };
      updatePublishingPreview();
      dbGetDraft().then(record => {
        indexedDraftAvailable=!!record;
        if (record) setPreviewText('nexus-publish-draft-status', `A local draft from ${new Date(record.savedAt).toLocaleString()} is available to restore.`);
        void updateDraftButtons();
      }).catch(error => {
        console.warn('Local draft recovery unavailable:',error);
        setPreviewText('nexus-publish-draft-status','This browser does not support local draft recovery.');
      });
    })();
