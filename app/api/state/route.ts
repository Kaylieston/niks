import { NextResponse } from "next/server";
import { requireUser } from "@/lib/session";
import { loadState } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function GET() {
  const { user, error } = await requireUser();
  if (error) return error;
  return NextResponse.json(await loadState(user));
}
