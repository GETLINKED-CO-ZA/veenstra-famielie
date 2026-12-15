import { NextResponse } from "next/server";
import { guard, fail } from "@/lib/adminApi";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const g = await guard(); if ("error" in g) return g.error;
  const [people, partnerships, links] = await Promise.all([
    g.db.from("people").select("*").order("full_name"),
    g.db.from("partnerships").select("*"),
    g.db.from("family_links").select("*"),
  ]);
  if (people.error) return fail(people.error.message, 500);
  return NextResponse.json({ people: people.data, partnerships: partnerships.data || [], links: links.data || [], linksReady: !links.error });
}
