// No timezone suffix so the cutoff is midnight in the visitor's local time.
export const christmasEndsAt = "2027-01-05T00:00:00";
export const regularThemeKey = "theme-before-christmas-2026";

// Runs before next-themes reads storage, and again if a tab stays open past
// midnight. Keep this self-contained so the same code can run in the head.
export function prepareChristmasTheme(endsAt: string, backupKey: string) {
  const available = Date.now() < Date.parse(endsAt);
  try {
    const theme = localStorage.getItem("theme");
    const previous = localStorage.getItem(backupKey);

    if (available) {
      // The backup also marks the first visit. Later selections take priority.
      if (!previous) {
        localStorage.setItem(backupKey, theme && theme !== "christmas" ? theme : "system");
        localStorage.setItem("theme", "christmas");
      }
      return;
    }

    const restored = theme === "christmas" ? previous || "system" : theme || "system";
    if (theme === "christmas") localStorage.setItem("theme", restored);
    if (previous) localStorage.removeItem(backupKey);
    return restored;
  } catch {
    // Storage may be blocked. The provider can still switch themes in memory.
    return available ? undefined : "system";
  }
}

export const christmasThemeScript = `(${prepareChristmasTheme.toString()})("${christmasEndsAt}", "${regularThemeKey}")`;
