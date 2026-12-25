"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import AuthButton from "./navbar/AuthButton";
import { ModeToggle } from "./navbar/theme_selector";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const links = [
  { href: "/", label: "Home" },
  { href: "/about", label: "About" },
  { href: "/salon", label: "Salon" },
  { href: "/blend-iq", label: "BlendIQ" },
  { href: "/services", label: "Services" },
  { href: "/contact", label: "Contact" },
];

export default function Navigation() {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = pathname === openPath;
  const toggle = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setOpenPath(null);
      toggle.current?.focus();
    }
    function dismiss(event: Event) {
      const target = event.target;
      if (target instanceof Node && !menu.current?.contains(target) && !toggle.current?.contains(target))
        setOpenPath(null);
    }
    const desktop = window.matchMedia("(min-width: 64rem)");
    const close = () => setOpenPath(null);
    desktop.addEventListener("change", close);
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("focusin", dismiss);
    return () => {
      desktop.removeEventListener("change", close);
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("focusin", dismiss);
    };
  }, [open]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  return (
    <header
      className={cn(
        "qbg-lights sticky top-0 z-50 border-b backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300",
        scrolled || open
          ? "border-border/80 bg-background/80 shadow-[0_8px_30px_-12px_rgb(0_0_0/0.18)]"
          : "border-transparent bg-background/60 christmas:after:opacity-100",
      )}
    >
      <div className="qbg-container flex h-18 items-center justify-between gap-1 sm:gap-3">
        <Link
          href="/"
          aria-label="Quantum Beauty Group home"
          className="flex shrink-0 items-center gap-1 sm:gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Image
            src="/icon1.png"
            alt=""
            width={52}
            height={52}
            className="size-11 object-contain dark:hidden"
            fetchPriority="high"
          />
          <Image
            src="/QBG_Logo_White.png"
            alt=""
            width={52}
            height={52}
            className="hidden size-11 object-contain dark:block"
            fetchPriority="high"
          />
          <span className="hidden text-xs font-bold leading-tight tracking-tight min-[380px]:block sm:text-sm">
            Quantum Beauty
            <br />
            <span className="text-primary">Group</span>
          </span>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 rounded-full border border-border/70 bg-card/50 p-1 lg:flex"
        >
          {links.map((link) => {
            const active = isActive(link.href);
            return (
              <Button
                key={link.href}
                asChild
                variant="ghost"
                className={cn(
                  "h-9 rounded-full px-3 xl:px-4 text-muted-foreground hover:text-foreground",
                  active &&
                    "bg-background text-foreground shadow-sm hover:bg-background dark:bg-secondary dark:hover:bg-secondary",
                )}
              >
                <Link href={link.href} aria-current={active ? "page" : undefined}>
                  {link.label}
                </Link>
              </Button>
            );
          })}
        </nav>

        <div className="flex items-center gap-1 sm:gap-2">
          <ModeToggle />
          <AuthButton />
          <Button
            ref={toggle}
            variant="ghost"
            size="icon"
            className="rounded-full lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? "Close navigation" : "Open navigation"}
            onClick={() => setOpenPath(open ? null : pathname)}
          >
            {open ? <X /> : <Menu />}
          </Button>
        </div>
      </div>

      {/* Always rendered, so it can animate out as well as in. */}
      <div
        ref={menu}
        id="mobile-navigation"
        inert={!open}
        className={cn(
          "absolute inset-x-0 top-full max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain border-t border-border bg-background px-5 py-5 shadow-xl transition-[opacity,translate,display] transition-discrete ease-out starting:-translate-y-2 starting:opacity-0 lg:hidden",
          open ? "duration-200" : "hidden -translate-y-2 opacity-0 duration-150",
        )}
      >
        <nav aria-label="Mobile navigation" className="mx-auto grid max-w-7xl gap-1">
          {links.map((link) => {
            const active = isActive(link.href);
            return (
              <Button
                key={link.href}
                asChild
                variant={active ? "secondary" : "ghost"}
                className="h-12 justify-start rounded-xl text-base"
              >
                <Link
                  href={link.href}
                  onClick={() => setOpenPath(null)}
                  aria-current={active ? "page" : undefined}
                >
                  {link.label}
                </Link>
              </Button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
