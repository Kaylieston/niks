import React, { Suspense } from "react";
import Image from "next/image";
import { SignUpPageView } from "@/components/AuthScreens";

export const dynamic = "force-dynamic";

export default function SignUpPage() {
  return (
    <Suspense fallback={<div className="boot"><Image src="/icons/icon-192.png" alt="" width={84} height={84} unoptimized className="pulse" /></div>}>
      <SignUpPageView />
    </Suspense>
  );
}
