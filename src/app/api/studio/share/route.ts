import { randomBytes } from "node:crypto";
import { db } from "@/db";
import { studioShares } from "@/db/schema";
import { ensureStudioTables } from "@/lib/db-init";
import { clientIp, rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const MAX_HTML_BYTES = 400_000;

/** POST /api/studio/share – publish a sandboxed preview link for a Studio project. */
export async function POST(req: Request) {
  const limit = rateLimit(`share:${clientIp(req)}`, 20, 60 * 60 * 1000);
  if (!limit.ok) {
    return Response.json({ error: "Too many share links created. Try again later." }, { status: 429, headers: { "retry-after": String(limit.retryAfter) } });
  }

  let body: { html?: unknown; title?: unknown; ttlDays?: unknown };
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const html = typeof body.html === "string" ? body.html : "";
  if (!html.trim()) return Response.json({ error: "There is no code to share yet." }, { status: 400 });
  if (Buffer.byteLength(html, "utf8") > MAX_HTML_BYTES) {
    return Response.json({ error: "Project is too large to share (400 KB limit)." }, { status: 413 });
  }

  const title = (typeof body.title === "string" ? body.title : "Untitled").replace(/[\r\n<>]/g, " ").trim().slice(0, 120) || "Untitled";
  const ttlDays = Math.min(365, Math.max(1, Number(body.ttlDays) || 30));
  const expiresAt = new Date(Date.now() + ttlDays * 86_400_000);

  try {
    await ensureStudioTables();
    const slug = randomBytes(6).toString("base64url").replace(/[-_]/g, "x").slice(0, 8).toLowerCase();
    await db.insert(studioShares).values({ slug, title, html, expiresAt });
    return Response.json({ slug, path: `/p/${slug}`, expiresAt: expiresAt.toISOString() }, { status: 201 });
  } catch (error) {
    console.error("share failed", error);
    return Response.json({ error: "Could not create the share link." }, { status: 500 });
  }
}
