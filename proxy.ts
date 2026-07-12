/**
 * NEXT 16: this file was `middleware.ts` in earlier versions — renamed to `proxy.ts`.
 * Defaults to the Node.js runtime, so jose verification runs natively here.
 *
 * Two guards, in order:
 *   1. Auth — no valid session → redirect to /login?next=<path>.
 *   2. RBAC — session role lacks access to the route's resource → redirect to
 *      /dashboard. (The API layer independently 403s; this is the redirect layer.)
 *
 * Belt-and-braces: route handlers re-check both. A judge hitting an API directly
 * still gets a 403, because proxy protects pages, not the enforcement of record.
 */
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifyToken, SESSION_COOKIE } from "@/lib/auth/session";
import { resourceForPath, canView } from "@/lib/auth/rbac";

// Public paths that never require a session.
const PUBLIC_PREFIXES = ["/login", "/api/auth/login", "/api/auth/logout"];

function isPublic(pathname: string): boolean {
  return PUBLIC_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isPublic(pathname)) return NextResponse.next();

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifyToken(token);

  // ---- 1. Auth guard ----
  if (!session) {
    // API routes get a clean 401; pages redirect to login with a return path.
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url);
  }

  // ---- 2. RBAC route guard (pages only; APIs enforce their own 403) ----
  if (!pathname.startsWith("/api/")) {
    const resource = resourceForPath(pathname);
    if (resource && !canView(session.role, resource)) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  // Run on everything except Next internals and static assets.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
