import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { studioShares } from "@/db/schema";
import { ensureStudioTables } from "@/lib/db-init";

export const dynamic = "force-dynamic";

const NOT_FOUND = `<!doctype html><meta charset="utf-8"><title>Not found</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0b1020;color:#e2e8f0;font:16px system-ui"><div style="text-align:center"><h1>Preview not found</h1><p style="color:#94a3b8">This share link doesn't exist or has expired.</p><a style="color:#67e8f9" href="/">Open Nexus Store</a></div>`;

/**
 * GET /p/:slug – serves a shared Studio project.
 * User code is served with a CSP `sandbox` (no allow-same-origin) so it runs in an
 * opaque origin and can never read the Store's storage or credentials.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const headers = {
    "content-type": "text/html; charset=utf-8",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "x-robots-tag": "noindex",
  };
  if (!/^[a-z0-9]{4,16}$/.test(slug)) return new Response(NOT_FOUND, { status: 404, headers });

  try {
    await ensureStudioTables();
    const [row] = await db.select().from(studioShares).where(eq(studioShares.slug, slug)).limit(1);
    if (!row || (row.expiresAt && row.expiresAt.getTime() < Date.now())) {
      return new Response(NOT_FOUND, { status: 404, headers });
    }
    await db.update(studioShares).set({ views: sql`${studioShares.views} + 1` }).where(eq(studioShares.id, row.id));
    return new Response(row.html, {
      headers: {
        ...headers,
        "cache-control": "no-store",
        "content-security-policy":
          "sandbox allow-scripts allow-forms allow-modals allow-popups allow-pointer-lock allow-downloads",
      },
    });
  } catch (error) {
    console.error("share view failed", error);
    return new Response(NOT_FOUND, { status: 500, headers });
  }
}
