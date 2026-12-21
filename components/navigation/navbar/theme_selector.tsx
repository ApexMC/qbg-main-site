"use client";

import { Monitor, Moon, Sun } from "lucide-react";

import { useSiteTheme } from "@/components/theme/theme-provider";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function ChristmasTree({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 24 24" fill="none">
      <path d="M12 19v3" stroke="#d99c61" strokeWidth="2.4" strokeLinecap="round" />
      <path d="m12 4 6 7h-3l5 5h-3l4 4H3l4-4H4l5-5H6z" fill="#52bf98" stroke="#27906e" strokeLinejoin="round" />
      <path d="m12 0 1.2 2.5 2.8.4-2 2 .5 2.7L12 6.3 9.5 7.6 10 4.9l-2-2 2.8-.4z" fill="#ffcf69" />
      <circle cx="11" cy="10" r="1.3" fill="#fff2cf" />
      <circle cx="14.5" cy="14" r="1.5" fill="#ff6175" />
      <circle cx="9" cy="17" r="1.4" fill="#ffcf69" />
    </svg>
  );
}

export function ModeToggle() {
  const { theme, selectTheme, showChristmas } = useSiteTheme();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full">
          <Sun className="h-[1.2rem] w-[1.2rem] scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90" />
          <Moon className="absolute h-[1.2rem] w-[1.2rem] scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0 christmas:hidden" />
          <ChristmasTree className="absolute hidden size-6 christmas:block" />
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuRadioGroup value={theme} onValueChange={selectTheme}>
          {showChristmas && (
            <DropdownMenuRadioItem className="min-h-10" value="christmas">
              <ChristmasTree className="size-5" /> Christmas
            </DropdownMenuRadioItem>
          )}
          <DropdownMenuRadioItem className="min-h-10" value="light">
            <Sun /> Light
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem className="min-h-10" value="dark">
            <Moon /> Dark
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem className="min-h-10" value="system">
            <Monitor /> System
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
