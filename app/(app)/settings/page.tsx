import { requireApiAccess } from "@/lib/api";
import { SettingsClient } from "@/components/settings/settings-client";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  // Settings is ADMIN-only (§10). requireApiAccess enforces it; proxy also guards.
  await requireApiAccess("settings", "write");
  return <SettingsClient />;
}
