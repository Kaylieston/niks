"use client";

import { useEffect } from "react";
import { installIosHaptics } from "@/lib/haptics";
import { installZoomGuard } from "@/lib/zoom-guard";

export default function MobileGuards() {
  useEffect(() => {
    const cleanZoom = installZoomGuard();
    const cleanHaptics = installIosHaptics();
    return () => {
      cleanZoom();
      cleanHaptics();
    };
  }, []);

  return null;
}
