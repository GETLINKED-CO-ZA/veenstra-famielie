import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "veenstra_admin";
const SESSION_HOURS = 8;
// Password needed (as a second check) before any profile is deleted or merged away.
export const deletePassword = () => process.env.ADMIN_DELETE_PASSWORD || "Veenstra Profile Delete";

function secret() {
  // ADMIN_PASSWORD is required. The session secret falls back to values only the server knows.
  return process.env.ADMIN_SESSION_SECRET || `${process.env.ADMIN_PASSWORD || ""}|${process.env.SUPABASE_SERVICE_ROLE_KEY || ""}`;
}
const sign = (payload: string) => createHmac("sha256", secret()).update(payload).digest("hex");

export function safeEqual(a: string, b: string) {
  const x = createHmac("sha256", "cmp").update(a).digest();
  const y = createHmac("sha256", "cmp").update(b).digest();
  return timingSafeEqual(x, y);
}

export const adminConfigured = () => !!process.env.ADMIN_PASSWORD && !!process.env.SUPABASE_SERVICE_ROLE_KEY;

export function makeToken() {
  const exp = Date.now() + SESSION_HOURS * 3600 * 1000;
  return `${exp}.${sign(String(exp))}`;
}

function validToken(token?: string | null) {
  if (!token || !adminConfigured()) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, sign(exp));
}

export async function isAdmin() {
  const jar = await cookies();
  return validToken(jar.get(ADMIN_COOKIE)?.value);
}

export const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/", maxAge: SESSION_HOURS * 3600 };
