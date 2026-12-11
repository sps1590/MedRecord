"use client";

import { ChartLine, House, LogOut, Moon, ScanLine, Settings, Sun, TableProperties } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { Suspense, use } from "react";
import { signOut } from "@/app/(auth)/actions";
import { Brand, LogoMark } from "@/components/brand";
import { useMounted } from "@/components/theme-toggle";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Home", icon: House },
  { href: "/scan", label: "Scan", icon: ScanLine },
  { href: "/records", label: "Records", icon: TableProperties },
  { href: "/trends", label: "Trends", icon: ChartLine },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

type Pathname = string | null;

function isActive(pathname: Pathname, href: string): boolean {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

function titleFor(pathname: Pathname): string {
  if (!pathname) return "Report Store";
  if (pathname.startsWith("/records/")) return "Report";
  return NAV.find((n) => isActive(pathname, n.href))?.label ?? "Report Store";
}

/**
 * The current path is request data: on dynamic routes it isn't known while the static
 * shell is prerendered. Render without an active tab first, then stream the real state in.
 */
function WithPathname({ render }: { render: (pathname: Pathname) => React.ReactNode }) {
  return <>{render(usePathname())}</>;
}

function PathAware({ render }: { render: (pathname: Pathname) => React.ReactNode }) {
  return (
    <Suspense fallback={render(null)}>
      <WithPathname render={render} />
    </Suspense>
  );
}

function initials(email: string | null): string {
  const name = (email ?? "?").split("@")[0];
  const parts = name.split(/[._-]+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

function AvatarPlaceholder() {
  return <span className="m-0.5 block size-8 animate-pulse rounded-full bg-muted" aria-hidden="true" />;
}

function UserMenu({ emailPromise, align = "end" }: { emailPromise: Promise<string | null>; align?: "start" | "end" }) {
  return (
    <Suspense fallback={<AvatarPlaceholder />}>
      <UserMenuInner emailPromise={emailPromise} align={align} />
    </Suspense>
  );
}

function UserEmail({ emailPromise }: { emailPromise: Promise<string | null> }) {
  return <>{use(emailPromise)}</>;
}

function UserMenuInner({ emailPromise, align }: { emailPromise: Promise<string | null>; align: "start" | "end" }) {
  const email = use(emailPromise);
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();
  const dark = mounted && resolvedTheme === "dark";
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-lg" className="rounded-full" aria-label="Account menu">
          <Avatar className="size-8">
            <AvatarFallback className="bg-primary/12 text-xs font-semibold text-primary">{initials(email)}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="w-60">
        <DropdownMenuLabel className="truncate font-normal">
          <span className="block text-xs text-muted-foreground">Signed in as</span>
          <span className="block truncate font-medium">{email}</span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => setTheme(dark ? "light" : "dark")}>
          {dark ? <Sun /> : <Moon />}
          {dark ? "Light theme" : "Dark theme"}
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <form action={signOut}>
          <DropdownMenuItem asChild variant="destructive">
            <button type="submit" className="w-full">
              <LogOut />
              Sign out
            </button>
          </DropdownMenuItem>
        </form>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SidebarNav({ pathname }: { pathname: Pathname }) {
  return (
    <nav aria-label="Main" className="flex-1 space-y-1 px-3 py-2">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground/75 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              active && "bg-sidebar-accent text-sidebar-accent-foreground",
            )}
          >
            <Icon className={cn("size-[18px]", active && "text-primary")} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

function RailNav({ pathname }: { pathname: Pathname }) {
  return (
    <nav aria-label="Main" className="flex flex-1 flex-col items-center gap-1.5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Tooltip key={href}>
            <TooltipTrigger asChild>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex w-16 flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-medium text-sidebar-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                  active && "bg-sidebar-accent text-sidebar-accent-foreground",
                )}
              >
                <Icon className={cn("size-5", active && "text-primary")} />
                {label}
              </Link>
            </TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );
}

function BottomNav({ pathname }: { pathname: Pathname }) {
  return (
    <ul className="grid h-16 grid-cols-5">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        if (href === "/scan") {
          return (
            <li key={href} className="flex items-start justify-center">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className="-mt-5 flex flex-col items-center gap-1 text-[11px] font-medium"
              >
                <span className="flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg ring-4 shadow-primary/30 ring-background transition-transform active:scale-95">
                  <Icon className="size-6" />
                </span>
                <span className={cn(active ? "text-primary" : "text-muted-foreground")}>{label}</span>
              </Link>
            </li>
          );
        }
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-medium text-muted-foreground transition-colors active:bg-muted/60",
                active && "text-primary",
              )}
            >
              <Icon className="size-[22px]" strokeWidth={active ? 2.25 : 1.75} />
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function AppShell({ emailPromise, children }: { emailPromise: Promise<string | null>; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="fixed top-2 left-2 z-[60] -translate-y-20 rounded-md bg-primary px-3 py-2 text-sm text-primary-foreground focus:translate-y-0"
      >
        Skip to content
      </a>

      {/* PC: sidebar with full labels */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r bg-sidebar xl:flex">
        <div className="flex h-16 items-center px-5">
          <Link href="/" aria-label="Report Store home">
            <Brand />
          </Link>
        </div>
        <PathAware render={(p) => <SidebarNav pathname={p} />} />
        <div className="flex items-center gap-2 border-t p-3">
          <UserMenu emailPromise={emailPromise} align="start" />
          <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            <Suspense fallback={null}>
              <UserEmail emailPromise={emailPromise} />
            </Suspense>
          </span>
        </div>
      </aside>

      {/* Tablet: icon rail with short labels */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-20 flex-col items-center border-r bg-sidebar py-3 md:flex xl:hidden">
        <Link href="/" aria-label="Report Store home" className="mb-4">
          <LogoMark className="size-9" />
        </Link>
        <PathAware render={(p) => <RailNav pathname={p} />} />
        <UserMenu emailPromise={emailPromise} align="start" />
      </aside>

      {/* Phone: top bar */}
      <header className="sticky top-0 z-30 border-b bg-background/80 pt-safe backdrop-blur-lg md:hidden">
        <div className="flex h-14 items-center gap-3 px-4">
          <LogoMark className="size-7" />
          <PathAware render={(p) => <h1 className="flex-1 truncate text-base font-semibold">{titleFor(p)}</h1>} />
          <UserMenu emailPromise={emailPromise} />
        </div>
      </header>

      <main id="main" className="pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-10 md:pl-20 xl:pl-64">
        <div className="mx-auto w-full max-w-[1400px] px-4 pt-4 sm:px-6 md:pt-8 lg:px-8">{children}</div>
      </main>

      {/* Phone: bottom tab bar, Scan raised in the middle */}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/90 pb-safe backdrop-blur-lg md:hidden">
        <PathAware render={(p) => <BottomNav pathname={p} />} />
      </nav>
    </div>
  );
}
