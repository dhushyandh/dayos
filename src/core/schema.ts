import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { z } from "zod";
export const currencies = ["INR", "USD", "EUR", "GBP"] as const;
export const themes = ["System", "Light", "Dark"] as const;
export const modules = ["Planner", "Finance", "Notes"] as const;
export const accountTypes = [
  "Cash",
  "Bank",
  "Wallet",
  "Credit card",
  "Other",
] as const;
export const setup = z.object({
  name: z.string().trim().min(1, "Enter a display name.").max(48),
  currency: z.enum(currencies),
  theme: z.enum(themes),
  modules: z.array(z.enum(modules)),
  lock: z.boolean(),
});
export type Profile = z.infer<typeof setup>;
export function parseMoney(raw: string) {
  const value = raw.trim() || "0";
  if (!/^-?\d{1,12}(\.\d{1,2})?$/.test(value))
    throw Error("Enter up to 12 digits and two decimal places.");
  const [whole, fraction = ""] = value.replace("-", "").split(".");
  const minor = BigInt(whole!) * 100n + BigInt(fraction.padEnd(2, "0"));
  return Number(value.startsWith("-") ? -minor : minor);
}
export const stamps = {
  created: integer().notNull(),
  updated: integer().notNull(),
};
export const profiles = sqliteTable("profile", {
  id: text().primaryKey(),
  ...stamps,
  name: text().notNull(),
  theme: text({ enum: themes }).notNull(),
  currency: text({ enum: currencies }).notNull(),
  modules: text({ mode: "json" }).$type<Profile["modules"]>().notNull(),
  lock: integer({ mode: "boolean" }).notNull(),
});
export const accounts = sqliteTable("accounts", {
  id: text().primaryKey(),
  created: integer().notNull(),
  updated: integer().notNull(),
  profile: text()
    .notNull()
    .references(() => profiles.id),
  name: text().notNull(),
  kind: text({ enum: accountTypes }).notNull(),
  currency: text({ enum: currencies }).notNull(),
  opening: integer().notNull(),
  archived: integer({ mode: "boolean" }).notNull().default(false),
});
export const entries = sqliteTable("entries", {
  id: text().primaryKey(),
  created: integer().notNull(),
  updated: integer().notNull(),
  profile: text()
    .notNull()
    .references(() => profiles.id),
  kind: text({ enum: ["Task", "Note"] }).notNull(),
  body: text().notNull(),
  day: text().notNull(),
  done: integer({ mode: "boolean" }).notNull(),
});
