"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Eye } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { NAV_ITEMS } from "@/lib/nav";
import { canView, canWrite } from "@/lib/auth/rbac";
import type { UserRole } from "@/types/domain";

/** Sidebar collapses to this drawer below md (§6 responsive requirement). */
export function MobileNav({ role }: { role: UserRole }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const items = NAV_ITEMS.filter((i) => canView(role, i.resource));

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="md:hidden grid place-items-center size-8 rounded-md border border-border"
        aria-label="Open navigation"
      >
        <Menu className="size-4" />
      </SheetTrigger>
      <SheetContent side="left" className="w-64 p-3">
        <SheetHeader className="px-1">
          <SheetTitle className="brand-mark text-base">
            <span className="brand-glyph">T</span> TransitOps
          </SheetTitle>
        </SheetHeader>
        <nav className="flex flex-col gap-0.5 mt-3">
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
                onClick={() => setOpen(false)}
              >
                <Icon />
                <span className="flex-1">{item.label}</span>
                {readOnly && <Eye className="size-3.5 opacity-50" />}
              </Link>
            );
          })}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
