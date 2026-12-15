import { createClient } from "@supabase/supabase-js";

// Server-only client that uses the Supabase service-role key. It bypasses row-level security,
// so it must NEVER be imported from a client component. The key is read from a Vercel
// environment variable that does not start with NEXT_PUBLIC_, so it is never sent to browsers.
export function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
