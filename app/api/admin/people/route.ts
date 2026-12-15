import { NextResponse } from "next/server";
import { guard, fail } from "@/lib/adminApi";
export const runtime = "nodejs";

// Fields the administrator may change. Anything else in the request is ignored.
const TEXT = ["full_name", "country", "city", "bio", "photo_url", "spouse_name", "relationship_note", "achievements", "goals", "original_surname", "veenstra_ancestor_name", "pronouns", "added_by"] as const;
const BOOL = ["is_deceased", "is_divorced", "is_display_only", "is_hidden", "is_preliminary", "parents_divorced", "is_family_member"] as const;
const IDS = ["mother_id", "father_id", "stepmother_id", "stepfather_id", "veenstra_ancestor_id"] as const;
const CONN = ["original", "branch", "adopted", "married_in"];

// Update one profile.  Body: { id, changes: {...} }
export async function PATCH(request: Request) {
  const g = await guard(); if ("error" in g) return g.error;
  const body = await request.json().catch(() => null);
  if (!body?.id || typeof body.changes !== "object") return fail("Missing profile.");
  const c = body.changes as Record<string, unknown>;
  const update: Record<string, unknown> = { updated_by: "Administrator", updated_at: new Date().toISOString() };
  for (const k of TEXT) if (k in c) { const v = typeof c[k] === "string" ? (c[k] as string).trim() : null; update[k] = v || null; }
  for (const k of BOOL) if (k in c) update[k] = !!c[k];
  for (const k of IDS) if (k in c) { const v = c[k] || null; if (v === body.id) return fail("A profile cannot be its own parent or ancestor."); update[k] = v; }
  if ("birth_date" in c) update.birth_date = c.birth_date ? String(c.birth_date) : null;
  if ("veenstra_connection" in c) { const v = c.veenstra_connection || null; if (v && !CONN.includes(String(v))) return fail("Unknown Veenstra connection."); update.veenstra_connection = v; }
  if ("history_answers" in c && Array.isArray(c.history_answers)) update.history_answers = c.history_answers.map(x => String(x ?? ""));
  if ("full_name" in update && !update.full_name) return fail("A profile needs a name.");
  const { data, error } = await g.db.from("people").update(update).eq("id", body.id).select().single();
  if (error) return fail(error.message, 500);
  return NextResponse.json({ person: data });
}
