import { integer, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";

/** Starter templates offered by Studio Pro when creating a project. */
export const studioTemplates = pgTable("studio_templates", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  name: varchar("name", { length: 80 }).notNull(),
  description: varchar("description", { length: 240 }).notNull().default(""),
  icon: varchar("icon", { length: 40 }).notNull().default("ph-code"),
  category: varchar("category", { length: 40 }).notNull().default("general"),
  code: text("code").notNull(),
  sortOrder: integer("sort_order").notNull().default(100),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Public, sandboxed preview links created from Studio ("Share preview"). */
export const studioShares = pgTable("studio_shares", {
  id: serial("id").primaryKey(),
  slug: varchar("slug", { length: 16 }).notNull().unique(),
  title: varchar("title", { length: 120 }).notNull().default("Untitled"),
  html: text("html").notNull(),
  views: integer("views").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
});
