import { isAdmin, adminConfigured } from "@/lib/adminAuth";
import AdminApp from "@/components/AdminApp";
export const dynamic = "force-dynamic";

// The server decides whether to show the login form or the admin tools.
export default async function AdminPage() {
  const authed = await isAdmin();
  return <AdminApp authed={authed} configured={adminConfigured()} />;
}
