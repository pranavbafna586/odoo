"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, LogIn } from "lucide-react";

const DEMO_ACCOUNTS = [
  { email: "admin@transitops.in", role: "Admin" },
  { email: "fleet@transitops.in", role: "Fleet Manager" },
  { email: "dispatch@transitops.in", role: "Dispatcher" },
  { email: "safety@transitops.in", role: "Safety Officer" },
  { email: "finance@transitops.in", role: "Financial Analyst" },
];

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next") || "/dashboard";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Login failed");
        return;
      }
      // Full navigation so the proxy re-runs and RSC data fetches fresh.
      router.push(next);
      router.refresh();
    } catch {
      setError("Network error — is the server running?");
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail: string) {
    setEmail(demoEmail);
    setPassword("demo1234");
    setError(null);
  }

  return (
    <div className="w-full max-w-sm">
      <div className="brand-mark text-lg mb-1 md:hidden">
        <span className="brand-glyph">T</span> TransitOps
      </div>
      <h1 className="text-2xl font-semibold tracking-tight mb-1">Welcome back</h1>
      <p className="text-sm text-muted-foreground mb-6">
        Sign in to your operations console.
      </p>

      <form onSubmit={submit} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            placeholder="you@transitops.in"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!error}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!error}
            required
          />
        </div>

        {error && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {error}
          </p>
        )}

        <Button type="submit" className="w-full" disabled={loading}>
          {loading ? (
            <Loader2 className="animate-spin" />
          ) : (
            <LogIn />
          )}
          Sign in
        </Button>
      </form>

      <div className="mt-8">
        <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
          Demo accounts · password{" "}
          <code className="text-foreground">demo1234</code>
        </p>
        <div className="space-y-1.5">
          {DEMO_ACCOUNTS.map((a) => (
            <button
              key={a.email}
              type="button"
              className="demo-account"
              onClick={() => fillDemo(a.email)}
            >
              <span className="tabular">{a.email}</span>
              <span className="text-muted-foreground">{a.role}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
