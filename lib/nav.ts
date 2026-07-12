/**
 * Navigation config — a single list, filtered by RBAC (§10). Both the sidebar and
 * the command palette read from this, so nav and access can never drift apart.
 */
import type { Resource } from "@/lib/auth/rbac";
import {
  LayoutDashboard,
  Truck,
  Users,
  Route,
  Wrench,
  Fuel,
  BarChart3,
  Settings,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  resource: Resource;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, resource: "dashboard" },
  { href: "/fleet", label: "Fleet", icon: Truck, resource: "fleet" },
  { href: "/drivers", label: "Drivers & Safety", icon: Users, resource: "drivers" },
  { href: "/trips", label: "Trip Dispatcher", icon: Route, resource: "trips" },
  { href: "/maintenance", label: "Maintenance", icon: Wrench, resource: "fleet" },
  { href: "/expenses", label: "Fuel & Expenses", icon: Fuel, resource: "expenses" },
  { href: "/analytics", label: "Reports & Analytics", icon: BarChart3, resource: "analytics" },
  { href: "/settings", label: "Settings", icon: Settings, resource: "settings" },
];
