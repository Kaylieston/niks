import React, { Suspense } from "react";
import { SignUpPageView } from "@/components/AuthScreens";

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="boot"><img src="/icons/icon-192.png" alt="" className="pulse" /></div>}>
      <SignUpPageView />
    </Suspense>
  );
}
