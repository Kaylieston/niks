"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import { ACCOUNT_CHANGE_KEY } from "@/lib/account-events";
import { AccountApiContext, accountApi } from "./ui";

export function AccountBoundary({ accountId, children }: { accountId: string; children: ReactNode }) {
  const boundary = useMemo(() => {
    // React development mode may replay effect cleanup before the next request.
    let controller = new AbortController();
    return {
      api: accountApi(accountId, () => controller.signal),
      cancel() {
        controller.abort();
        controller = new AbortController();
      },
    };
  }, [accountId]);

  useEffect(() => {
    const lock = () => { document.documentElement.dataset.niksLocked = "true"; };
    const unlock = () => { delete document.documentElement.dataset.niksLocked; };
    let checking: AbortController | undefined;
    let leaving = false;
    const leave = (path: string) => {
      leaving = true;
      lock();
      checking?.abort();
      boundary.cancel();
      window.location.replace(path);
    };
    const recheck = () => {
      if (leaving || document.visibilityState !== "visible" || checking) return;
      lock();
      const check = new AbortController();
      checking = check;
      fetch("/api/session", {
        cache: "no-store", headers: { "x-niks-account": accountId }, signal: check.signal,
      }).then((res) => {
        if (check.signal.aborted) return;
        if (res.ok && document.visibilityState === "visible") unlock();
        else if (!res.ok) leave(res.status === 401 ? "/sign-in" : "/");
      }).catch(() => {
        if (!check.signal.aborted) leave("/");
      }).finally(() => {
        if (checking === check) checking = undefined;
      });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") lock();
      else recheck();
    };
    const onRestore = (event: PageTransitionEvent) => { if (event.persisted) recheck(); };
    const onStorage = (event: StorageEvent) => { if (event.key === ACCOUNT_CHANGE_KEY) leave("/"); };
    window.addEventListener("storage", onStorage);
    window.addEventListener("focus", recheck);
    window.addEventListener("pagehide", lock);
    window.addEventListener("pageshow", onRestore);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      boundary.cancel();
      checking?.abort();
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("focus", recheck);
      window.removeEventListener("pagehide", lock);
      window.removeEventListener("pageshow", onRestore);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [accountId, boundary]);

  return <AccountApiContext.Provider value={boundary.api}>{children}</AccountApiContext.Provider>;
}
