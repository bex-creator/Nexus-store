import fs from "node:fs";
import path from "node:path";
import { BOOT_SCRIPTS, PATCH_SCRIPTS, STYLESHEETS } from "@/legacy/manifest";

const MARKUP_DIR = path.join(process.cwd(), "src", "legacy", "markup");
const BUILD_STAMP = Date.now().toString(36);

const BODY_CLASS =
  "transition-colors duration-300 min-h-screen font-sans selection:bg-cyan-500 selection:text-black";

let cache: string | null = null;

function readMarkup(): string {
  return fs
    .readdirSync(MARKUP_DIR)
    .filter((f) => f.endsWith(".html"))
    .sort()
    .map((f) => fs.readFileSync(path.join(MARKUP_DIR, f), "utf8"))
    .join("\n");
}

const v = (url: string) => `${url}?v=${BUILD_STAMP}`;

function head(): string {
  return `<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>NexusStore</title>
<meta name="description" content="NexusStore: discover, play and publish apps and games.">
<meta property="og:title" content="NexusStore"><meta property="og:description" content="Discover, play and publish apps and games.">
<meta name="theme-color" content="#1a1033">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="NexusStore">
<link rel="manifest" href="/nexus-store.webmanifest">
<link rel="icon" type="image/svg+xml" href="/nexus-icon.svg">
<link rel="apple-touch-icon" href="/nexus-icon.svg">
<link rel="preconnect" href="https://unpkg.com" crossorigin>
<link rel="preconnect" href="https://cdn.tailwindcss.com" crossorigin>
<link rel="preconnect" href="https://www.gstatic.com" crossorigin>
<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
<script src="${v("/nexus/js/config.js")}"></script>
<script src="https://cdn.tailwindcss.com"></script>
<script src="${v("/nexus/js/vendor/tailwind-config.js")}"></script>
<script src="https://unpkg.com/@phosphor-icons/web"></script>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&display=swap">
${STYLESHEETS.map((href) => `<link rel="stylesheet" href="${v(href)}">`).join("\n")}
<style id="nexus-boot-style">
#nexus-boot{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;background:#0b1020;color:#e2e8f0;font-family:system-ui,sans-serif;transition:opacity .35s ease}
#nexus-boot.done{opacity:0;pointer-events:none}
#nexus-boot .box{text-align:center;max-width:420px;padding:24px}
#nexus-boot .logo{width:64px;height:64px;margin:0 auto 18px;border-radius:18px;background:linear-gradient(135deg,#22d3ee,#6366f1 55%,#ec4899);display:grid;place-items:center;animation:nxPulse 1.4s ease-in-out infinite}
#nexus-boot .bar{height:4px;width:220px;margin:18px auto 8px;border-radius:99px;background:rgba(255,255,255,.1);overflow:hidden}
#nexus-boot .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#22d3ee,#a78bfa);transition:width .25s ease}
#nexus-boot small{color:#94a3b8;font-size:12px}
#nexus-boot button{margin-top:14px;border:0;border-radius:999px;padding:10px 20px;font-weight:800;background:#67e8f9;color:#0f172a;cursor:pointer}
@keyframes nxPulse{50%{transform:scale(1.07);filter:brightness(1.2)}}
</style>`;
}

function bootOverlay(): string {
  return `<div id="nexus-boot" role="status" aria-live="polite"><div class="box">
<div class="logo"><svg width="30" height="30" viewBox="0 0 256 256" fill="#fff"><path d="M194.86 113.43l-96-64A16 16 0 0074.5 63v130a16 16 0 0024.36 13.33l96-64a16 16 0 000-26.66z"/></svg></div>
<strong style="font-size:18px">Nexus Store</strong>
<div class="bar"><i id="nexus-boot-bar"></i></div>
<small id="nexus-boot-status">Starting…</small>
<noscript><p>Nexus Store needs JavaScript to run.</p></noscript>
</div></div>`;
}

export function buildShell(): string {
  if (cache && process.env.NODE_ENV === "production") return cache;
  const boot = {
    v: BUILD_STAMP,
    scripts: BOOT_SCRIPTS.map(v),
  };
  const html = `<!DOCTYPE html>
<html lang="en" class="dark">
<head>
${head()}
</head>
<body class="${BODY_CLASS}">
${bootOverlay()}
${readMarkup()}
<script>window.__NEXUS_BOOT=${JSON.stringify(boot)};</script>
${PATCH_SCRIPTS.map((src) => `<script src="${v(src)}"></script>`).join("\n")}
<script type="module" src="${v("/nexus/js/loader.js")}"></script>
</body>
</html>`;
  cache = html;
  return html;
}
