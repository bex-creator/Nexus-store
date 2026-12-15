/* Nexus Store runtime configuration (runs before everything else). */
window.NEXUS_GROQ_API_KEY = (function () {
  try { return localStorage.getItem('nexus_groq_key') || ''; } catch (e) { return ''; }
})();
window.NEXUS_GROQ_MODEL = 'openai/gpt-oss-120b';
// AI requests go through the server-side proxy so no key ever ships to the browser.
// Set GROQ_API_KEY in the server environment to use your own key.
window.NEXUS_AI_PROXY = '/api/ai';
window.nexusSetGroqKey = function (k) {
  try {
    if (k) localStorage.setItem('nexus_groq_key', String(k).trim());
    else localStorage.removeItem('nexus_groq_key');
    location.reload();
  } catch (e) { /* storage unavailable */ }
};
