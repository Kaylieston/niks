import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { privateStateFor } from "@/lib/advent-letters";
import { loadState } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  return NextResponse.json({ ...await loadState(user), ...privateStateFor(user) }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}
