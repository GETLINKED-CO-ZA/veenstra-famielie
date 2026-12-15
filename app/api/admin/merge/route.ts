import { NextResponse } from "next/server";
import { guard, fail } from "@/lib/adminApi";
import { deletePassword, safeEqual } from "@/lib/adminAuth";
export const runtime = "nodejs";

// Merges a duplicate into the profile to keep: every parent, spouse and other link that pointed
// at the duplicate is moved to the kept profile, then the duplicate is removed.
export async function POST(request: Request) {
  const g = await guard(); if ("error" in g) return g.error;
  const body = await request.json().catch(() => null);
  if (!body?.keep || !body?.remove) return fail("Choose the profile to keep and the one to remove.");
  if (typeof body.password !== "string" || !safeEqual(body.password, deletePassword())) return fail("Incorrect delete password.", 403);
  const { data: person } = await g.db.from("people").select("*").eq("id", body.remove).single();
  if (person) await g.db.from("profile_deletions").insert({ reason: `Merged into ${body.keep}`, person });
  const { error } = await g.db.rpc("admin_merge_people", { keep_id: body.keep, remove_id: body.remove });
  if (error) return fail(error.message, 500);
  return NextResponse.json({ ok: true });
}
