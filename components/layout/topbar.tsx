"use client";

import { useRouter } from "next/navigation";
import { Search, LogOut, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeToggle } from "./theme-toggle";
import { MobileNav } from "./mobile-nav";
import type { UserRole } from "@/types/domain";
import { ROLE_LABELS } from "@/types/domain";

interface Props {
  name: string;
  email: string;
  role: UserRole;
}

export function Topbar({ name, email, role }: Props) {
  const router = useRouter();

  function openCommand() {
    window.dispatchEvent(new Event("transitops:open-command"));
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <header className="app-topbar">
      <MobileNav role={role} />

      <button className="topbar-search" onClick={openCommand} aria-label="Open command palette">
        <Search className="size-4" />
        <span className="flex-1 text-left">Search…</span>
        <span className="kbd">⌘K</span>
      </button>

      <div className="flex-1" />

      <span className="role-chip">
        <ShieldCheck className="size-3.5" />
        {ROLE_LABELS[role]}
      </span>

      <ThemeToggle />

      <DropdownMenu>
        <DropdownMenuTrigger
          className="grid place-items-center size-8 rounded-full bg-primary text-primary-foreground text-xs font-semibold"
          aria-label="Account menu"
        >
          {initials}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              <div className="font-medium">{name}</div>
              <div className="text-xs text-muted-foreground font-normal">{email}</div>
            </DropdownMenuLabel>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={logout} variant="destructive">
            <LogOut className="size-4" />
            Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </header>
  );
}
