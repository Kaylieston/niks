import { NextRequest, NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { loadPrivateState } from "@/lib/private-state";
import { loadState } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { user, error } = await requireUser(req);
  if (error) return error;
  return NextResponse.json({ ...await loadState(user), ...loadPrivateState(user) }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
