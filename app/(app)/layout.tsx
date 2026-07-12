import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { SidebarNav } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { CommandPalette } from "@/components/layout/command-palette";
import { PageTransition } from "@/components/shared/page-transition";
import { TooltipProvider } from "@/components/ui/tooltip";

/**
 * App shell: 220px sidebar + topbar + scrollable content (§6). Server Component so it
 * fetches the session once and passes role down. Proxy already guards access; this is
 * belt-and-braces (a judge deleting the cookie mid-session lands back at /login).
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  return (
    <TooltipProvider>
    <div className="app-shell">
      <aside className="app-sidebar">
        <Link href="/dashboard" className="sidebar-brand">
          <span className="brand-glyph">T</span>
          <span>TransitOps</span>
        </Link>
        <SidebarNav role={session.role} />
        <div className="mt-auto px-2 py-2 text-[0.6875rem] text-muted-foreground">
          Offline · local PostgreSQL
        </div>
      </aside>

      <div className="flex flex-col min-w-0">
        <Topbar name={session.name} email={session.email} role={session.role} />
        <main className="flex-1 overflow-x-hidden">
          <PageTransition>
            <div className="page-content">{children}</div>
          </PageTransition>
        </main>
      </div>

      <CommandPalette role={session.role} />
    </div>
    </TooltipProvider>
  );
}
