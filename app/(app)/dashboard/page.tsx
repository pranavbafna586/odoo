import { requireSession } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/types/domain";

// Placeholder — the real dashboard (KPIs, charts) arrives in Milestone 9.
export default async function DashboardPage() {
  const session = await requireSession();
  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      <p className="text-muted-foreground mt-1">
        Signed in as <strong>{session.name}</strong> ·{" "}
        {ROLE_LABELS[session.role]} · {session.email}
      </p>
    </div>
  );
}
