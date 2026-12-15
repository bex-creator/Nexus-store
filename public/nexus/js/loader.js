/* Nexus boot loader.
 * 1. Loads the Firebase SDK (ES modules) and exposes it on window.
 * 2. Loads the split application scripts sequentially (they share one global scope).
 */
const boot = window.__NEXUS_BOOT || { scripts: [], v: '' };
const overlay = document.getElementById('nexus-boot');
const bar = document.getElementById('nexus-boot-bar');
const label = document.getElementById('nexus-boot-status');

const setProgress = (done, total, text) => {
  if (bar) bar.style.width = Math.round((done / Math.max(1, total)) * 100) + '%';
  if (label && text) label.textContent = text;
};

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.async = false;
    el.onload = resolve;
    el.onerror = () => reject(new Error('Could not load ' + src.split('?')[0]));
    document.body.appendChild(el);
  });
}

function fail(error) {
  console.error('Nexus failed to start:', error);
  if (!overlay) return;
  overlay.classList.remove('done');
  const box = overlay.querySelector('.box');
  if (box) {
    box.innerHTML = '<strong style="font-size:18px">Nexus Store could not start</strong>' +
      '<p style="color:#94a3b8;font-size:13px;margin-top:8px">' + String((error && error.message) || error).replace(/[<>&]/g, '') + '</p>' +
      '<button type="button" onclick="location.reload()">Try again</button>';
  }
}

try {
  const total = boot.scripts.length + 1;
  setProgress(0, total, 'Connecting to services…');
  await import('./firebase-bridge.js?v=' + boot.v);
  let n = 1;
  for (const src of boot.scripts) {
    const name = (src.split('/').pop() || '').split('?')[0].replace(/^\d+-|\.js$/g, '').replace(/-/g, ' ');
    setProgress(n++, total, 'Loading ' + name + '…');
    await loadScript(src);
  }
  setProgress(1, 1, 'Ready');
  window.dispatchEvent(new CustomEvent('nexus:ready'));
  if (overlay) {
    overlay.classList.add('done');
    setTimeout(() => overlay.remove(), 450);
  }
} catch (error) {
  fail(error);
}
