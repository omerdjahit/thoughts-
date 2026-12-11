import type { Metadata } from "next";
import { AdminStats } from "./AdminStats";

// Private: not linked anywhere and kept out of search engines. The numbers themselves
// only come back from /api/admin/stats for ids on the ADMIN_USER_IDS list.
export const metadata: Metadata = { title: "thoughts?", robots: { index: false, follow: false } };

export default function AdminPage() {
  return <AdminStats />;
}
