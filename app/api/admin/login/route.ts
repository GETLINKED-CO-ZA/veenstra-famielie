import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminConfigured, cookieOptions, makeToken, safeEqual } from "@/lib/adminAuth";
export const runtime = "nodejs";

// Slows down guessing: after 5 wrong tries from one address, wait 15 minutes.
const tries = new Map<string, { n: number; until: number }>();

export async function POST(request: Request) {
  if (!adminConfigured()) return NextResponse.json({ error: "Admin is not set up yet. Add ADMIN_PASSWORD and SUPABASE_SERVICE_ROLE_KEY in Vercel, then redeploy." }, { status: 503 });
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const rec = tries.get(ip);
  if (rec && rec.n >= 5 && rec.until > Date.now()) return NextResponse.json({ error: "Too many attempts. Please try again in 15 minutes." }, { status: 429 });
  const body = await request.json().catch(() => ({}));
  const password = typeof body.password === "string" ? body.password : "";
  await new Promise(r => setTimeout(r, 500));
  if (!password || !safeEqual(password, process.env.ADMIN_PASSWORD!)) {
    tries.set(ip, { n: (rec && rec.until > Date.now() ? rec.n : 0) + 1, until: Date.now() + 15 * 60 * 1000 });
    return NextResponse.json({ error: "Incorrect password." }, { status: 401 });
  }
  tries.delete(ip);
  const res = NextResponse.json({ ok: true });
  res.cookies.set(ADMIN_COOKIE, makeToken(), cookieOptions);
  return res;
}
