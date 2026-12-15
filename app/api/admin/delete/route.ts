import { NextResponse } from "next/server";
import { guard, fail } from "@/lib/adminApi";
import { deletePassword, safeEqual } from "@/lib/adminAuth";
export const runtime = "nodejs";

// Permanently deletes one profile. Needs the delete password as a second check.
// A copy of the profile is first saved to the profile_deletions table so a mistake can be repaired.
export async function POST(request: Request) {
  const g = await guard(); if ("error" in g) return g.error;
  const body = await request.json().catch(() => null);
  if (!body?.id) return fail("Missing profile.");
  if (typeof body.password !== "string" || !safeEqual(body.password, deletePassword())) return fail("Incorrect delete password.", 403);
  const { data: person, error: pe } = await g.db.from("people").select("*").eq("id", body.id).single();
  if (pe || !person) return fail("Profile not found.", 404);
  const [pa, fl] = await Promise.all([
    g.db.from("partnerships").select("*").or(`person_a_id.eq.${body.id},person_b_id.eq.${body.id}`),
    g.db.from("family_links").select("*").or(`person_id.eq.${body.id},related_id.eq.${body.id}`),
  ]);
  const log = await g.db.from("profile_deletions").insert({ reason: body.reason || "Deleted by administrator", person, partnerships: pa.data || [], family_links: fl.data || [] });
  if (log.error) return fail("Could not save the safety copy, so nothing was deleted: " + log.error.message, 500);
  const { error } = await g.db.from("people").delete().eq("id", body.id);
  if (error) return fail(error.message, 500);
  return NextResponse.json({ ok: true });
}
