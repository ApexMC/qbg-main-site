"use client";

import { useEffect } from "react";
import Lenis from "lenis";
import "lenis/dist/lenis.css";

/**
 * Inertial smooth scrolling for mouse wheels and trackpads (touch scrolling stays native).
 * Lenis turns itself off for visitors who prefer reduced motion, and in-page anchor
 * links glide to their target while honoring each section's scroll-margin-top.
 */
export default function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.1,
      anchors: true,
      allowNestedScroll: true,
      stopInertiaOnNavigate: true,
      // Radix menus lock page scroll while open; let that lock win.
      virtualScroll: () => !document.body.hasAttribute("data-scroll-locked"),
    });

    return () => lenis.destroy();
  }, []);

  return null;
}
