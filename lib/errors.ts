/**
 * Typed application errors. Services throw these; route handlers map them to HTTP
 * status codes. A rule violation is a 422, never a 500 — the request was well-formed,
 * the business state simply forbids it.
 */

export class AppError extends Error {
  readonly status: number;
  /** Optional field name for form-level errors (e.g. duplicate registration_number). */
  readonly field?: string;
  constructor(message: string, status = 500, field?: string) {
    super(message);
    this.name = new.target.name;
    this.status = status;
    this.field = field;
  }
}

export class ValidationError extends AppError {
  /** Zod-style field errors, so forms can render messages next to inputs. */
  readonly fieldErrors?: Record<string, string[]>;
  constructor(message: string, fieldErrors?: Record<string, string[]>, field?: string) {
    super(message, 400, field);
    this.fieldErrors = fieldErrors;
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Not found") {
    super(message, 404);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Not authenticated") {
    super(message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "You do not have access to this resource") {
    super(message, 403);
  }
}

/**
 * A business rule was violated. Carries a list of human-readable violation strings
 * so the UI can render the red rule-violation box exactly as the wireframe shows.
 */
export class RuleViolationError extends AppError {
  readonly violations: string[];
  constructor(violations: string | string[]) {
    const list = Array.isArray(violations) ? violations : [violations];
    super(list.join(" · "), 422);
    this.violations = list;
  }
}

export class ConflictError extends AppError {
  constructor(message: string, field?: string) {
    super(message, 409, field);
  }
}
