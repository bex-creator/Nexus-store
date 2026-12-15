/**
 * Asset manifest for the Nexus Store front-end.
 *
 * The original single-file app was split into:
 *   public/nexus/css/*.css          – one stylesheet per concern (order matters)
 *   public/nexus/js/patches/*.js    – small classic scripts that run while the body parses
 *   public/nexus/js/ai/*.js         – Nexus AI client (provider routing, chat worker shim)
 *   public/nexus/js/app/*.js        – the main application, split by feature
 *   public/nexus/js/studio-pro/*.js – Studio Pro (Monaco editor, preview tools, AI, templates)
 *   public/nexus/js/platform/*.js   – cross-cutting UX (command palette, shortcuts…)
 *   src/legacy/markup/*.html        – HTML partials, concatenated in filename order
 *
 * `app` scripts are classic scripts that share one global scope (they were a single
 * ES module before), so they MUST be loaded sequentially in the order listed here.
 */
import generated from "./assets.json";

export const STYLESHEETS: string[] = [
  ...generated.css.map((f) => `/nexus/css/${f}`),
  "/nexus/css/studio-pro.css",
  "/nexus/css/platform.css",
];

/** Classic scripts executed while the body is parsed (before the module loader). */
export const PATCH_SCRIPTS: string[] = generated.patches.map((f) => `/nexus/js/patches/${f}`);

/** Scripts injected sequentially by /nexus/js/loader.js once Firebase is ready. */
export const BOOT_SCRIPTS: string[] = [
  "/nexus/js/ai/nexus-ai.js",
  ...generated.app.map((f) => `/nexus/js/app/${f}`),
  "/nexus/js/studio-pro/00-core.js",
  "/nexus/js/studio-pro/10-editor.js",
  "/nexus/js/studio-pro/20-preview.js",
  "/nexus/js/studio-pro/30-workbench.js",
  "/nexus/js/studio-pro/40-ai-assist.js",
  "/nexus/js/platform/command-palette.js",
  "/nexus/js/platform/quality-of-life.js",
];
