"use client";

import { useEffect } from "react";

/**
 * Fades up any element marked `data-reveal` as it scrolls into view.
 * Stagger siblings with a `--reveal-delay` custom property.
 *
 * Elements already on screen are shown immediately so nothing flashes on load,
 * and the hidden state only applies once this has run (see `.js-reveal` in globals.css).
 */
export default function ScrollReveal() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-revealed", "");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.1 },
    );

    const track = (element: Element) => {
      if (element.hasAttribute("data-revealed")) return;
      const { top, bottom } = element.getBoundingClientRect();
      if (top < window.innerHeight && bottom > 0) element.setAttribute("data-revealed", "");
      else observer.observe(element);
    };

    document.querySelectorAll("[data-reveal]").forEach(track);
    document.documentElement.classList.add("js-reveal");

    // Pick up content rendered later, including pages reached by client-side navigation.
    const mutations = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches("[data-reveal]")) track(node);
          node.querySelectorAll("[data-reveal]").forEach(track);
        }
      }
    });
    mutations.observe(document.body, { childList: true, subtree: true });

    return () => {
      observer.disconnect();
      mutations.disconnect();
      document.documentElement.classList.remove("js-reveal");
    };
  }, []);

  return null;
}
