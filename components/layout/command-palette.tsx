"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Command,
  CommandDialog,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { NAV_ITEMS } from "@/lib/nav";
import { canView } from "@/lib/auth/rbac";
import { Truck, Users, Route as RouteIcon } from "lucide-react";
import type { UserRole } from "@/types/domain";

interface SearchResult {
  type: string;
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

const TYPE_ICON: Record<string, typeof Truck> = {
  Vehicle: Truck,
  Driver: Users,
  Trip: RouteIcon,
};

/**
 * ⌘K command palette. Jumps to any screen (RBAC-filtered) or any vehicle/driver/trip
 * by name, code, reg-no, or route. Feels like a real product — a low-risk, high-signal
 * polish win. Opened from the topbar search box or the ⌘K / Ctrl+K shortcut.
 */
export function CommandPalette({ role }: { role: UserRole }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Global shortcut + a custom event so the topbar button can open it too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener("transitops:open-command", onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("transitops:open-command", onOpen);
    };
  }, []);

  // Debounced entity search.
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!q.trim()) {
      setResults([]);
      return;
    }
    timer.current = setTimeout(async () => {
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data.results ?? []);
        }
      } catch {
        /* offline / aborted — ignore */
      }
    }, 160);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [q]);

  const go = useCallback(
    (href: string) => {
      setOpen(false);
      setQ("");
      router.push(href);
    },
    [router],
  );

  const screens = NAV_ITEMS.filter((i) => canView(role, i.resource));

  return (
    <CommandDialog open={open} onOpenChange={setOpen} title="Command palette" description="Search screens and records">
      {/* The shadcn CommandDialog doesn't provide a Command root itself, so we wrap
          our own — CommandInput needs cmdk's context to subscribe. */}
      <Command shouldFilter={false}>
        <CommandInput
          placeholder="Search vehicles, drivers, trips, or jump to a screen…"
          value={q}
          onValueChange={setQ}
        />
        <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {results.length > 0 && (
          <CommandGroup heading="Records">
            {results.map((r) => {
              const Icon = TYPE_ICON[r.type] ?? RouteIcon;
              return (
                <CommandItem
                  key={`${r.type}-${r.id}`}
                  value={`${r.type} ${r.title} ${r.subtitle}`}
                  onSelect={() => go(r.href)}
                >
                  <Icon className="size-4" />
                  <span className="font-medium">{r.title}</span>
                  <span className="text-muted-foreground text-xs">{r.subtitle}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
        )}

        <CommandGroup heading="Go to">
          {screens.map((s) => {
            const Icon = s.icon;
            return (
              <CommandItem key={s.href} value={`go ${s.label}`} onSelect={() => go(s.href)}>
                <Icon className="size-4" />
                {s.label}
              </CommandItem>
            );
          })}
        </CommandGroup>
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
