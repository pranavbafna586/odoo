import { parseBody, errorResponse } from "@/lib/api";
import { loginSchema } from "@/lib/validators/auth.schema";
import { findUserByEmail } from "@/lib/repositories/user.repo";
import { verifyPassword } from "@/lib/auth/password";
import { createSessionCookie } from "@/lib/auth/session";
import { UnauthorizedError } from "@/lib/errors";
import { ROLE_LABELS } from "@/types/domain";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  try {
    const { email, password } = await parseBody(req, loginSchema);
    const user = await findUserByEmail(email);

    // Same error for "no such user" and "wrong password" — never reveal which.
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      throw new UnauthorizedError("Invalid email or password");
    }

    await createSessionCookie({
      sub: user.id,
      email: user.email,
      name: user.full_name,
      role: user.role,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.full_name,
        role: user.role,
        roleLabel: ROLE_LABELS[user.role],
      },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
