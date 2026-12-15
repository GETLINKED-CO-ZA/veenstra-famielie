import { NextResponse } from "next/server";
import { isAdmin } from "@/lib/adminAuth";
import { adminDb } from "@/lib/supabaseAdmin";

// Every admin API route starts with this: it refuses anyone who is not the logged-in administrator.
export async function guard() {
  if (!(await isAdmin())) return { error: NextResponse.json({ error: "Not authorised." }, { status: 401 }) } as const;
  const db = adminDb();
  if (!db) return { error: NextResponse.json({ error: "Admin database key is missing (SUPABASE_SERVICE_ROLE_KEY)." }, { status: 500 }) } as const;
  return { db } as const;
}
export const fail = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
