"use client";

import { useEffect, useRef, useState } from "react";
import { ThemeProvider as NextThemesProvider, useTheme } from "next-themes";
import { christmasEndsAt, prepareChristmasTheme, regularThemeKey } from "@/lib/christmas-theme";

const themes = ["light", "dark", "christmas"];
// Static pages must never bake a holiday default into next-themes' script.
const christmasAvailable = () => typeof window !== "undefined" && Date.now() < Date.parse(christmasEndsAt);

function ChristmasSnow() {
  const { theme } = useTheme();
  const canvas = useRef<HTMLCanvasElement>(null);
  const banks = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (theme !== "christmas") return;
    let cancelled = false;
    let stop: (() => void) | undefined;
    import("./christmas-snow").then(({ startSnow }) => {
      if (!cancelled && canvas.current && banks.current) stop = startSnow(canvas.current, banks.current);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [theme]);

  return (
    <>
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 z-40 hidden h-lvh w-full christmas:block print:hidden"
      />
      <div
        ref={banks}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-40 hidden overflow-hidden christmas:block print:hidden [&>canvas]:absolute"
      />
    </>
  );
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [defaultTheme] = useState(() => (christmasAvailable() ? "christmas" : "system"));
  return (
    <NextThemesProvider
      attribute="class"
      themes={themes}
      defaultTheme={defaultTheme}
      enableSystem
      disableTransitionOnChange
    >
      {children}
      <ChristmasSnow />
    </NextThemesProvider>
  );
}

export function useSiteTheme() {
  const { theme, setTheme } = useTheme();
  const [showChristmas, setShowChristmas] = useState(christmasAvailable);

  useEffect(() => {
    if (!showChristmas && theme !== "christmas") return;
    let timer: number;
    function checkExpiry() {
      window.clearTimeout(timer);
      const remaining = Date.parse(christmasEndsAt) - Date.now();
      if (remaining > 0) {
        // Browsers overflow longer timeouts at about 25 days.
        timer = window.setTimeout(checkExpiry, Math.min(remaining, 2_147_483_647));
        return;
      }
      const restored = prepareChristmasTheme(christmasEndsAt, regularThemeKey);
      if (theme === "christmas") setTheme(restored || "system");
      setShowChristmas(false);
    }
    checkExpiry();
    window.addEventListener("pageshow", checkExpiry);
    document.addEventListener("visibilitychange", checkExpiry);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pageshow", checkExpiry);
      document.removeEventListener("visibilitychange", checkExpiry);
    };
  }, [showChristmas, theme, setTheme]);

  function selectTheme(next: string) {
    if (next === "christmas") {
      if (!christmasAvailable()) return;
      if (theme && theme !== "christmas") {
        try {
          localStorage.setItem(regularThemeKey, theme);
        } catch {
          // The current tab can still use the selected theme.
        }
      }
    }
    setTheme(next);
  }

  return { theme, selectTheme, showChristmas };
}
