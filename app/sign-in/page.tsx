import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { SignInPageView } from "@/components/AuthScreens";

export const dynamic = "force-dynamic";

export default async function SignInPage() {
  if (await getSessionUser()) redirect("/");
  return <SignInPageView />;
}
