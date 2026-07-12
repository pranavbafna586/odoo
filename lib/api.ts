/**
 * Shared helpers for route handlers: consistent JSON error mapping and Zod parsing.
 * Every catch in an API route runs through errorResponse so a RuleViolationError
 * becomes a 422 with its violation list, a Conflict becomes a 409 with a field, etc.
 */
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { AppError, ValidationError, RuleViolationError } from "@/lib/errors";
import { requireSession, type SessionPayload } from "@/lib/auth/session";
import { requireAccess, type Resource, type Access } from "@/lib/auth/rbac";

/**
 * Require an authenticated session with the given access to a resource. Throws
 * Unauthorized (401) or Forbidden (403). Every mutating route calls this first —
 * the API is the enforcement of record, independent of the proxy redirect layer.
 */
export async function requireApiAccess(
  resource: Resource,
  level: Exclude<Access, "none"> = "read",
): Promise<SessionPayload> {
  const session = await requireSession();
  requireAccess(session.role, resource, level);
  return session;
}

export function errorResponse(e: unknown): NextResponse {
  if (e instanceof RuleViolationError) {
    return NextResponse.json(
      { error: e.message, violations: e.violations },
      { status: e.status },
    );
  }
  if (e instanceof ValidationError) {
    return NextResponse.json(
      { error: e.message, fieldErrors: e.fieldErrors, field: e.field },
      { status: e.status },
    );
  }
  if (e instanceof AppError) {
    return NextResponse.json(
      { error: e.message, field: e.field },
      { status: e.status },
    );
  }
  // Unknown — log server-side, return a generic 500 (never leak internals).
  console.error("Unhandled API error:", e);
  return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
}

/** Parse a request body against a Zod schema, throwing ValidationError on failure. */
export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new ValidationError("Request body must be valid JSON.");
  }
  const result = schema.safeParse(json);
  if (!result.success) {
    throw zodToValidationError(result.error);
  }
  return result.data;
}

export function zodToValidationError(err: ZodError): ValidationError {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_form";
    (fieldErrors[key] ??= []).push(issue.message);
  }
  const first = err.issues[0]?.message ?? "Validation failed";
  return new ValidationError(first, fieldErrors);
}
