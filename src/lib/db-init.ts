import { sql } from "drizzle-orm";
import { db } from "@/db";
import { studioTemplates } from "@/db/schema";
import { TEMPLATE_SEEDS } from "@/lib/studio-templates";

let ready: Promise<void> | null = null;

/**
 * Creates the Studio tables (idempotent) and seeds the template gallery.
 * Runs lazily on first API use so the app also works on a fresh database
 * that has not had `drizzle-kit push` applied yet.
 */
export function ensureStudioTables(): Promise<void> {
  if (!ready) {
    ready = (async () => {
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS studio_templates (
          id serial PRIMARY KEY,
          slug varchar(64) NOT NULL UNIQUE,
          name varchar(80) NOT NULL,
          description varchar(240) NOT NULL DEFAULT '',
          icon varchar(40) NOT NULL DEFAULT 'ph-code',
          category varchar(40) NOT NULL DEFAULT 'general',
          code text NOT NULL,
          sort_order integer NOT NULL DEFAULT 100,
          created_at timestamptz NOT NULL DEFAULT now()
        )`);
      await db.execute(sql`
        CREATE TABLE IF NOT EXISTS studio_shares (
          id serial PRIMARY KEY,
          slug varchar(16) NOT NULL UNIQUE,
          title varchar(120) NOT NULL DEFAULT 'Untitled',
          html text NOT NULL,
          views integer NOT NULL DEFAULT 0,
          created_at timestamptz NOT NULL DEFAULT now(),
          expires_at timestamptz
        )`);
      await db
        .insert(studioTemplates)
        .values(TEMPLATE_SEEDS)
        .onConflictDoNothing({ target: studioTemplates.slug });
    })().catch((error) => {
      ready = null;
      throw error;
    });
  }
  return ready;
}
