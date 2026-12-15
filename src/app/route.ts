import { buildShell } from "@/lib/shell";

export const dynamic = "force-dynamic";

/** Serves the Nexus Store shell (HTML partials + split CSS/JS assets). */
export async function GET() {
  return new Response(buildShell(), {
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-cache",
      "x-content-type-options": "nosniff",
      "referrer-policy": "strict-origin-when-cross-origin",
    },
  });
}
