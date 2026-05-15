"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { 
  BookOpen,
  Camera,
  LayoutGrid,
  MessageSquareText,
  MoonStar,
  Shirt,
  Sparkles,
  Sun,
  UserRound
} from "lucide-react";
import type { ReactNode } from "react";

import { usePreferences } from "@/components/providers/preferences-provider";
import { cn } from "@/lib/utils";

const navIcons = {
  "/": LayoutGrid,
  "/wardrobe": Shirt,
  "/outfits": Sparkles,
  "/studio": Sparkles,
  "/chat-assistant": MessageSquareText,
  "/video-assistant": Camera,
  "/manual": BookOpen,
  "/profile": UserRound
} as const;

const navItems = [
  { href: "/", key: "home" as const },
  { href: "/wardrobe", key: "wardrobe" as const },
  { href: "/outfits", key: "outfits" as const },
  { href: "/studio", key: "studio" as const },
  { href: "/chat-assistant", key: "chatAssistant" as const },
  { href: "/video-assistant", key: "videoAssistant" as const },
  { href: "/manual", key: "manual" as const },
  { href: "/profile", key: "profile" as const }
];

const mobileNavItems = [
  { href: "/", key: "home" as const },
  { href: "/wardrobe", key: "wardrobe" as const },
  { href: "/outfits", key: "outfits" as const },
  { href: "/profile", key: "profile" as const }
];

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { dictionary, theme, setTheme } = usePreferences();

  return (
    <div className="relative min-h-screen overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      <div className="pointer-events-none fixed inset-0">
        <div className="absolute inset-x-0 top-[-10rem] h-[32rem] bg-[radial-gradient(circle_at_top,_rgba(143,168,146,0.22),_transparent_56%)]" />
        <div className="absolute right-[-8rem] top-[15rem] h-72 w-72 rounded-full bg-[rgba(196,128,84,0.12)] blur-3xl" />
        <div className="absolute left-[-5rem] top-[28rem] h-64 w-64 rounded-full bg-[rgba(145,167,187,0.12)] blur-3xl" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px]">
        <aside className="hidden w-[272px] shrink-0 border-r border-[var(--line)]/80 px-6 py-8 lg:flex lg:flex-col">
          <div className="space-y-3">
            <h1 className="font-serif-display text-3xl leading-none">{dictionary.brand.title}</h1>
          </div>

          <nav className="mt-10 space-y-2">
            {navItems.map((item) => {
              const Icon = navIcons[item.href as keyof typeof navIcons];
              const active =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl px-4 py-3 text-sm transition",
                    active
                      ? "bg-[var(--accent)] text-[var(--button-foreground)] shadow-[0_12px_24px_rgba(28,61,56,0.08)]"
                      : "text-[var(--muted)] hover:bg-[var(--surface)] hover:text-[var(--foreground)]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  <span>{dictionary.nav[item.key]}</span>
                </Link>
              );
            })}
          </nav>

        </aside>

        <div className="flex min-h-screen flex-1 flex-col">
          <header className="sticky top-0 z-20 border-b border-[var(--line)]/70 bg-[var(--background)]/78 px-4 py-4 backdrop-blur sm:px-6 lg:px-8">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0 lg:hidden">
                <h1 className="truncate font-serif-display text-2xl leading-none">
                  {dictionary.brand.title}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={cn(
                    "flex h-10 items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--surface)] px-3 text-sm text-[var(--muted)] transition hover:text-[var(--foreground)]",
                    theme === "dark" && "border-[var(--accent)]/30 text-[var(--foreground)]"
                  )}
                  onClick={() => setTheme(theme === "light" ? "dark" : "light")}
                >
                  {theme === "light" ? <MoonStar className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
                  <span className="hidden sm:inline">{theme === "light" ? "Dark" : "Light"}</span>
                </button>
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-10">{children}</main>
        </div>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line)] bg-[var(--background)]/94 px-3 py-3 backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-xl grid-cols-4 gap-2 rounded-[28px] border border-[var(--line)] bg-[var(--surface-strong)] p-2 shadow-[0_18px_34px_rgba(36,31,26,0.12)]">
          {mobileNavItems.map((item) => {
            const Icon = navIcons[item.href as keyof typeof navIcons];
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex min-w-0 flex-col items-center justify-center gap-1 rounded-[18px] px-2 py-2 text-[10px] transition",
                  active
                    ? "bg-[var(--accent)] text-[var(--button-foreground)]"
                    : "text-[var(--muted)]"
                )}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate">{dictionary.nav[item.key]}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
