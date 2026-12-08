import { AppShell } from "@/components/AppShell";

/** Shared shell for the three primary tabs. It stays mounted while switching tabs. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
