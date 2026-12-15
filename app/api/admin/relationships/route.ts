import { NextResponse } from "next/server";
import { guard, fail } from "@/lib/adminApi";
export const runtime = "nodejs";

const LINKS = ["sibling", "half_sibling", "step_sibling", "guardian", "godparent", "other"];
const SYMMETRIC = ["sibling", "half_sibling", "step_sibling", "other"];

// Spouse links and other family links.
// Body: { kind: "partnership" | "link", action: "save" | "delete", ... }
export async function POST(request: Request) {
  const g = await guard(); if ("error" in g) return g.error;
  const b = await request.json().catch(() => null);
  if (!b) return fail("Bad request.");

  if (b.kind === "partnership") {
    if (b.action === "delete") {
      const { error } = await g.db.from("partnerships").delete().eq("id", b.id);
      return error ? fail(error.message, 500) : NextResponse.json({ ok: true });
    }
    if (!b.a || !b.b || b.a === b.b) return fail("Choose two different people.");
    const [x, y] = [b.a, b.b].sort();
    const status = b.status === "divorced" ? "divorced" : "current";
    const { error } = await g.db.from("partnerships").upsert({ person_a_id: x, person_b_id: y, status, updated_by: "Administrator" }, { onConflict: "person_a_id,person_b_id" });
    return error ? fail(error.message, 500) : NextResponse.json({ ok: true });
  }

  if (b.kind === "link") {
    if (b.action === "delete") {
      const { error } = await g.db.from("family_links").delete().eq("id", b.id);
      return error ? fail(error.message, 500) : NextResponse.json({ ok: true });
    }
    if (!b.a || !b.b || b.a === b.b) return fail("Choose two different people.");
    if (!LINKS.includes(b.relation)) return fail("Unknown relationship.");
    const [x, y] = SYMMETRIC.includes(b.relation) ? [b.a, b.b].sort() : [b.a, b.b];
    const { error } = await g.db.from("family_links").upsert({ person_id: x, related_id: y, relation: b.relation, note: b.note || null, updated_by: "Administrator" }, { onConflict: "person_id,related_id,relation" });
    return error ? fail(error.message, 500) : NextResponse.json({ ok: true });
  }
  return fail("Bad request.");
}
