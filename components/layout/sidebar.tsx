"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_ITEMS } from "@/lib/nav";
import { canView, canWrite } from "@/lib/auth/rbac";
import { Eye } from "lucide-react";
import type { UserRole } from "@/types/domain";

/**
 * Role-filtered nav. Items the role can't view are hidden entirely (§10 layer 1).
 * Read-only items get an eye marker so the user understands why actions are absent.
 */
export function SidebarNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((i) => canView(role, i.resource));

  return (
    <nav className="flex flex-col gap-0.5 mt-1">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        const readOnly = !canWrite(role, item.resource);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            className="nav-item"
            data-active={active}
            data-readonly={readOnly}
            aria-current={active ? "page" : undefined}
          >
            <Icon />
            <span className="flex-1">{item.label}</span>
            {readOnly && (
              <Eye className="size-3.5 opacity-50" aria-label="View only" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
