import { getSession } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/types/domain";
import { NextResponse } from "next/server";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  return NextResponse.json({
    user: {
      id: session.sub,
      email: session.email,
      name: session.name,
      role: session.role,
      roleLabel: ROLE_LABELS[session.role],
    },
  });
}
