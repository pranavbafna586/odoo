"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";

/**
 * Downloads a CSV report from /api/export/[report]. Fetches as a blob so we surface
 * a friendly error (e.g. 403) instead of navigating the browser to an error page.
 */
export function ExportButton({
  report,
  label = "Export CSV",
  size = "sm",
}: {
  report: string;
  label?: string;
  size?: "sm" | "default";
}) {
  const [loading, setLoading] = useState(false);

  async function download() {
    setLoading(true);
    try {
      const res = await fetch(`/api/export/${report}`);
      if (!res.ok) {
        toast.error(res.status === 403 ? "You don't have access to this report." : "Export failed");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const disposition = res.headers.get("Content-Disposition") ?? "";
      const match = disposition.match(/filename="([^"]+)"/);
      a.download = match?.[1] ?? `${report}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      toast.error("Export failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button variant="outline" size={size} onClick={download} disabled={loading}>
      {loading ? <Loader2 className="animate-spin" /> : <Download className="size-4" />}
      {label}
    </Button>
  );
}
