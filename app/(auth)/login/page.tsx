import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { LoginForm } from "@/components/auth/login-form";
import { ShieldCheck, Truck, Users, Route } from "lucide-react";

const ROLES = [
  { icon: Truck, label: "Fleet Manager", desc: "Vehicles & maintenance" },
  { icon: Route, label: "Dispatcher", desc: "Trips & dispatch board" },
  { icon: ShieldCheck, label: "Safety Officer", desc: "Drivers & compliance" },
  { icon: Users, label: "Financial Analyst", desc: "Fuel, expenses & cost" },
];

export default async function LoginPage() {
  // Already signed in? Skip straight to the app.
  const session = await getSession();
  if (session) redirect("/dashboard");

  return (
    <div className="login-shell">
      {/* Left — dark brand panel */}
      <aside className="login-brand">
        <div className="brand-mark text-xl">
          <span className="brand-glyph">T</span> TransitOps
        </div>

        <div className="max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight mb-2">
            One login, four roles.
          </h2>
          <p className="text-sm text-white/70 mb-8">
            The operations console that replaces spreadsheets and paper logbooks —
            with business rules enforced automatically, atomically, at the database.
          </p>
          <ul className="space-y-3">
            {ROLES.map(({ icon: Icon, label, desc }) => (
              <li key={label} className="flex items-center gap-3">
                <span className="grid place-items-center size-9 rounded-lg bg-white/10">
                  <Icon className="size-4.5 text-white/90" />
                </span>
                <span>
                  <span className="block text-sm font-medium">{label}</span>
                  <span className="block text-xs text-white/55">{desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-white/40">
          Runs fully offline · local PostgreSQL · no cloud services
        </p>
      </aside>

      {/* Right — form */}
      <main className="login-form-panel">
        <Suspense fallback={null}>
          <LoginForm />
        </Suspense>
      </main>
    </div>
  );
}
