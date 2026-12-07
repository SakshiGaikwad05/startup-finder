"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";

/** `short` is the label in the phone tab bar, where seven tabs share the width. */
const NAV: { href: string; label: string; short?: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Startups", icon: "compass" },
  { href: "/yc-jobs", label: "YC Jobs", icon: "rocket" },
  { href: "/live-hiring", label: "Live hiring", short: "Live", icon: "radio" },
  { href: "/open-source", label: "Open Source", short: "Open src", icon: "github" },
  { href: "/jobs", label: "Jobs", icon: "briefcase" },
  { href: "/applications", label: "Applications", short: "Applied", icon: "clipboard" },
];
const PROFILE = { href: "/settings", label: "My profile", icon: "user" as IconName };

/** Brand mark: a small compass dial with a warm "signal" pip. */
function Brand({ href }: { href: string }) {
  return (
    <Link href={href} aria-label="Daily Startup Finder home" className="group flex shrink-0 items-center gap-2.5">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-500/25 transition-transform duration-300 group-hover:-rotate-6">
        <Icon name="compass" className="h-5 w-5" strokeWidth={2.2} />
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-brand-400 ring-2 ring-white dark:ring-[#131210]" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-[16px] font-bold tracking-tight text-gray-900 dark:text-gray-900">
          Daily Startup <span className="text-brand-600">Finder</span>
        </span>
        <span className="mt-1 hidden text-[9px] font-semibold uppercase tracking-[0.2em] text-gray-400 sm:block">Your daily signal</span>
      </span>
    </Link>
  );
}

/** Top bar: brand left, main sections centred, profile + theme right (links from tablet up). Phones get a bottom tab bar. */
export function NavBar() {
  const path = usePathname() ?? "";
  const onboarding = path.startsWith("/onboarding");
  const unseen = useUnseenCount(!onboarding && !path.startsWith("/live-hiring"));
  const active = (href: string) =>
    path === href || path.startsWith(href + "/") || (href === "/dashboard" && path.startsWith("/startups"));
  const link = (on: boolean) =>
    `relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-semibold transition-colors duration-200 ${
      on
        ? "bg-brand-50 text-brand-700 shadow-[inset_0_0_0_1px_rgba(34,93,220,0.12)] dark:bg-brand-100"
        : "text-gray-600 hover:bg-gray-100/80 hover:text-gray-900"
    }`;

  return (
    <>
      <header className="nav-shell sticky top-0 z-30 border-b border-gray-200/80 bg-white/85 backdrop-blur-xl dark:border-white/10 dark:bg-[#131210]/85">
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/70 to-transparent" />
        <nav aria-label="Primary" className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto] items-center gap-2 px-4 sm:grid-cols-[1fr_auto_1fr]">
          <Brand href={onboarding ? "/onboarding" : "/dashboard"} />

          {!onboarding && (
            <div className="hidden items-center gap-1 sm:flex">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href} aria-current={active(n.href) ? "page" : undefined} className={link(active(n.href))}>
                  <Icon name={n.icon} className="h-4 w-4" />
                  {n.label}
                  {n.href === "/live-hiring" && <UnseenBadge count={unseen} />}
                </Link>
              ))}
            </div>
          )}

          <div className={`flex items-center gap-2 justify-self-end ${onboarding ? "sm:col-start-3" : ""}`}>
            {!onboarding && (
              <Link
                href={PROFILE.href}
                aria-current={active(PROFILE.href) ? "page" : undefined}
                className={`hidden items-center gap-2 rounded-full border border-gray-200 bg-white px-1.5 py-1.5 text-[13px] font-semibold text-gray-700 shadow-sm transition-colors hover:border-brand-200 hover:text-brand-700 sm:flex ${active(PROFILE.href) ? "border-brand-200 text-brand-700" : ""}`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-100 text-gray-600">
                  <Icon name={PROFILE.icon} className="h-3.5 w-3.5" />
                </span>
                <span className="pr-1">My profile</span>
              </Link>
            )}
            <ThemeToggle />
          </div>
        </nav>
      </header>

      {!onboarding && (
        <nav
          aria-label="Mobile tabs"
          className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-7 border-t border-gray-200 bg-white/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl sm:hidden dark:border-white/10 dark:bg-[#131210]/92"
        >
          {[...NAV, { ...PROFILE, label: "Profile" }].map((n) => {
            const on = active(n.href);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={on ? "page" : undefined}
                className={`group relative flex flex-col items-center gap-1 pb-2 pt-2.5 text-[11px] font-semibold ${on ? "text-brand-700" : "text-gray-500"}`}
              >
                {on && <span aria-hidden="true" className="absolute inset-x-4 top-0 h-0.5 rounded-full bg-brand-500" />}
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors duration-200 ${
                    on ? "bg-brand-100 shadow-[inset_0_0_0_1px_rgba(34,93,220,0.12)]" : "group-hover:bg-gray-100"
                  }`}
                >
                  <Icon name={n.icon} className="h-5 w-5" strokeWidth={on ? 2.2 : 1.8} />
                  {n.href === "/live-hiring" && unseen > 0 && (
                    <span className="absolute -right-0.5 -top-1 min-w-4 rounded-full bg-rose-600 px-1 text-[10px] font-bold leading-4 text-white">{unseen > 9 ? "9+" : unseen}</span>
                  )}
                </span>
                <span className="whitespace-nowrap">{"short" in n && n.short ? n.short : n.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}

/** In-app alert: posts that fit you since you last opened Live hiring. Polls every 5 minutes while the tab is visible. */
function useUnseenCount(active: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!active) {
      setCount(0);
      return;
    }
    let stop = false;
    const load = () => {
      if (document.visibilityState !== "visible") return;
      fetch("/api/social/unseen", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : { count: 0 }))
        .then((d) => !stop && setCount(Number(d.count) || 0))
        .catch(() => {});
    };
    load();
    const t = setInterval(load, 5 * 60_000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [active]);
  return count;
}

function UnseenBadge({ count }: { count: number }) {
  if (!count) return null;
  return (
    <span className="rounded-full bg-rose-600 px-1.5 text-[11px] font-bold leading-[18px] text-white" aria-label={`${count} new posts that fit you`}>
      {count > 9 ? "9+" : count}
    </span>
  );
}
