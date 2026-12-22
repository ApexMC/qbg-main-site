"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { Appearance, Stripe } from "@stripe/stripe-js";
import getStripe from "@/utils/get-stripejs";

const appearances = new Map<string, Appearance>();

// Stripe draws its fields in iframes, which can't read this page's CSS and don't
// accept oklch colors. Paint each token onto the card color and read back the RGB.
function readAppearance(): Appearance {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string) => styles.getPropertyValue(name).trim();
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const color = (name: string) => {
    if (!context) return "";
    for (const layer of ["--card", name]) {
      context.fillStyle = token(layer);
      context.fillRect(0, 0, 1, 1);
    }
    const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
    return `rgb(${red}, ${green}, ${blue})`;
  };
  const border = `1px solid ${color("--input")}`;
  return {
    theme: "stripe",
    variables: {
      colorPrimary: color("--primary"),
      colorBackground: color("--background"),
      colorText: color("--foreground"),
      colorTextSecondary: color("--muted-foreground"),
      colorTextPlaceholder: color("--muted-foreground"),
      colorDanger: color("--destructive"),
      fontFamily: token("--font-qbg-sans"),
      fontSizeBase: "16px",
      borderRadius: token("--radius"),
    },
    rules: {
      ".Input": { border, boxShadow: "none" },
      ".Input:focus": { border: `1px solid ${color("--ring")}`, boxShadow: `0 0 0 1px ${color("--ring")}` },
      ".Input--invalid": { border: `1px solid ${color("--destructive")}`, boxShadow: "none" },
      ".Tab": { border: `1px solid ${color("--border")}`, boxShadow: "none" },
      ".Block": { border: `1px solid ${color("--border")}`, boxShadow: "none" },
      ".Label": { fontWeight: "500" },
    },
  };
}

// The site theme is a class on <html>, so follow it when it changes.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function currentAppearance() {
  const theme = document.documentElement.className;
  let appearance = appearances.get(theme);
  if (!appearance) appearances.set(theme, (appearance = readAppearance()));
  return appearance;
}

/** Stripe.js and the site's theme for a payment form. `failed` means it cannot load. */
export function useStripeForm() {
  const [loaded, setLoaded] = useState<{ stripe: Stripe | null; failed: boolean }>({ stripe: null, failed: false });
  const appearance = useSyncExternalStore(subscribe, currentAppearance, () => undefined);

  useEffect(() => {
    let active = true;
    getStripe().then(
      (stripe) => active && setLoaded({ stripe, failed: !stripe }),
      () => active && setLoaded({ stripe: null, failed: true }),
    );
    return () => {
      active = false;
    };
  }, []);

  return { ...loaded, appearance };
}
