import { asc } from "drizzle-orm";
import { db } from "@/db";
import { studioTemplates } from "@/db/schema";
import { ensureStudioTables } from "@/lib/db-init";

export const dynamic = "force-dynamic";

/** GET /api/studio/templates – the template gallery shown in Studio Pro. */
export async function GET() {
  try {
    await ensureStudioTables();
    const rows = await db
      .select()
      .from(studioTemplates)
      .orderBy(asc(studioTemplates.sortOrder), asc(studioTemplates.id));
    return Response.json(
      { templates: rows.map((r) => ({ id: r.slug, name: r.name, description: r.description, icon: r.icon, category: r.category, code: r.code })) },
      { headers: { "cache-control": "public, max-age=60" } },
    );
  } catch (error) {
    console.error("templates failed", error);
    return Response.json({ templates: [], error: "Templates are unavailable right now." }, { status: 200 });
  }
}
