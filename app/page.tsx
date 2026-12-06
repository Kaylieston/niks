import { redirect } from "next/navigation";
import NiksApp from "@/components/NiksApp";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  return <NiksApp accountId={user.id} />;
}
