"use client";
/** Ngữ cảnh chủ đề lễ hội: lưu trên từng thiết bị (localStorage "niks-theme") và đồng bộ body[data-theme]. */
import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  nextSecretThemePref,
  parseThemePref,
  parseXmasOverride,
  resolveChristmas,
  shouldShowHolidaySetting,
  type ThemePref,
} from "./theme-logic";

const KEY = "niks-theme";

type ThemeCtxValue = {
  pref: ThemePref;
  setPref: (p: ThemePref) => void;
  xmas: boolean;
  showSetting: boolean;
  toggleSecret: () => boolean;
};

const ThemeCtx = createContext<ThemeCtxValue>({
  pref: "auto",
  setPref: () => {},
  xmas: false,
  showSetting: false,
  toggleSecret: () => false,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [pref, setPrefState] = useState<ThemePref>("auto");
  const [override, setOverride] = useState<boolean | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    try {
      setPrefState(parseThemePref(localStorage.getItem(KEY)));
    } catch {}
    try {
      setOverride(parseXmasOverride(window.location.search));
    } catch {}
    setMounted(true);
  }, []);

  const xmas = mounted ? resolveChristmas(pref, override) : false;
  const showSetting = mounted ? shouldShowHolidaySetting(pref, override) : false;

  useEffect(() => {
    if (xmas) document.body.dataset.theme = "xmas";
    else delete document.body.dataset.theme;
  }, [xmas]);

  const setPref = useCallback((p: ThemePref) => {
    setPrefState(p);
    setOverride(null);
    try {
      localStorage.setItem(KEY, p);
    } catch {}
  }, []);

  const toggleSecret = useCallback(() => {
    const next = nextSecretThemePref(xmas);
    setPref(next);
    return next === "xmas";
  }, [xmas, setPref]);

  return (
    <ThemeCtx.Provider value={{ pref, setPref, xmas, showSetting, toggleSecret }}>
      {children}
    </ThemeCtx.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeCtx);
}
