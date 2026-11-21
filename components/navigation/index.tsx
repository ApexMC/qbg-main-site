"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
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
  { href: "/services", label: "Our Services" },
  { href: "/contact", label: "Contact" },
];

export default function Navigation() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b backdrop-blur-xl transition-[background-color,border-color,box-shadow] duration-300",
        scrolled || open
          ? "border-border/80 bg-background/80 shadow-[0_8px_30px_-12px_rgb(0_0_0/0.18)]"
          : "border-transparent bg-background/60",
      )}
    >
      <div className="qbg-container flex h-18 items-center justify-between gap-4">
        <Link href="/" aria-label="Quantum Beauty Group home" className="flex shrink-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Image src="/icon0.svg" alt="" width={52} height={52} className="size-11 object-contain dark:hidden" priority />
          <Image src="/QBG_Logo_White.png" alt="" width={52} height={52} className="hidden size-11 object-contain dark:block" priority />
          <span className="hidden text-sm font-bold leading-tight tracking-tight sm:block">Quantum Beauty<br /><span className="text-primary">Group</span></span>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 rounded-full border border-border/70 bg-card/50 p-1 lg:flex">
          {links.map((link) => {
            const active = isActive(link.href);
            return (
              <Button
                key={link.href}
                asChild
                variant="ghost"
                className={cn(
                  "h-9 rounded-full px-4 text-muted-foreground hover:text-foreground",
                  active && "bg-background text-foreground shadow-sm hover:bg-background dark:bg-secondary dark:hover:bg-secondary",
                )}
              >
                <Link href={link.href} aria-current={active ? "page" : undefined}>{link.label}</Link>
              </Button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <ModeToggle />
          <div className="hidden sm:block"><AuthButton /></div>
          <Button variant="ghost" size="icon" className="rounded-full lg:hidden" aria-expanded={open} aria-controls="mobile-navigation" aria-label={open ? "Close navigation" : "Open navigation"} onClick={() => setOpen((value) => !value)}>{open ? <X /> : <Menu />}</Button>
        </div>
      </div>

      {open && (
        <div id="mobile-navigation" className="border-t border-border bg-background/95 px-5 py-5 shadow-xl animate-in fade-in slide-in-from-top-2 duration-200 lg:hidden">
          <nav aria-label="Mobile navigation" className="mx-auto grid max-w-7xl gap-1">
            {links.map((link) => {
              const active = isActive(link.href);
              return <Button key={link.href} asChild variant={active ? "secondary" : "ghost"} className="h-12 justify-start rounded-xl text-base"><Link href={link.href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined}>{link.label}</Link></Button>;
            })}
            <div className="mt-3 border-t border-border pt-4 sm:hidden"><AuthButton /></div>
          </nav>
        </div>
      )}
    </header>
  );
}
