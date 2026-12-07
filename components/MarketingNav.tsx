"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "./Icon";
import { ThemeToggle } from "./ThemeToggle";

const LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#sources", label: "Sources" },
  { href: "#faq", label: "FAQ" },
];

function Brand() {
  return (
    <Link href="/" aria-label="Daily Startup Finder home" className="group flex shrink-0 items-center gap-2.5">
      <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-500/25 transition-transform duration-300 group-hover:-rotate-6">
        <Icon name="compass" className="h-5 w-5" strokeWidth={2.2} />
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-brand-400 ring-2 ring-white dark:ring-[#131210]" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-display text-[16px] font-bold tracking-tight text-gray-900">
          Daily Startup <span className="text-brand-600">Finder</span>
        </span>
        <span className="mt-1 hidden text-[9px] font-semibold uppercase tracking-[0.2em] text-gray-400 sm:block">Your daily signal</span>
      </span>
    </Link>
  );
}

/**
 * Marketing header. Transparent at the top, gains a blurred border on scroll. Phones get a
 * full-screen overlay menu that locks scroll, closes on Escape and keeps focus inside.
 */
export function MarketingNav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const progressRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 12);
      const el = progressRef.current;
      if (el) {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const p = max > 0 ? Math.min(1, window.scrollY / max) : 0;
        el.style.transform = `scaleX(${p})`;
      }
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const items = panel.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])');
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <header className={`sticky top-0 z-40 transition-colors duration-300 ${scrolled ? "border-b border-gray-200/80 bg-white/85 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-[#131210]/85" : "border-b border-transparent"}`}>
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-400/70 to-transparent" />
        <span ref={progressRef} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[2px] origin-left bg-gradient-to-r from-brand-500 to-brand-300" style={{ transform: "scaleX(0)" }} />
        <nav aria-label="Main" className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Brand />
          <div className="hidden items-center gap-1 md:flex">
            {LINKS.map((l) => (
              <Link key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-[13px] font-semibold text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900">
                {l.label}
              </Link>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <ThemeToggle />
            <Link href="/onboarding" className="btn-shine hidden items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-[13px] font-semibold text-white shadow-sm shadow-brand-500/25 transition hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-md sm:inline-flex">
              Find my matches <Icon name="arrow-right" className="h-3.5 w-3.5" />
            </Link>
            <button
              ref={toggleRef}
              type="button"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              aria-expanded={open}
              aria-controls="mobile-menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-gray-700 transition-colors hover:bg-gray-100 md:hidden"
            >
              <Icon name="menu" className="h-5 w-5" />
            </button>
          </div>
        </nav>
      </header>

      {open && (
        <div id="mobile-menu" ref={panel} role="dialog" aria-modal="true" aria-label="Menu" className="fixed inset-0 z-50 flex flex-col bg-white px-5 pb-8 pt-4 dark:bg-[#131210] md:hidden">
          <div className="flex items-center justify-between">
            <Brand />
            <button ref={closeRef} type="button" onClick={() => { setOpen(false); toggleRef.current?.focus(); }} aria-label="Close menu" className="flex h-10 w-10 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100">
              <Icon name="x" className="h-5 w-5" />
            </button>
          </div>
          <nav aria-label="Mobile" className="mt-10 flex flex-col">
            {LINKS.map((l, i) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="reveal-up border-b border-gray-100 py-4 font-display text-2xl font-bold tracking-tight text-gray-900"
                style={{ animationDelay: `${i * 60}ms` }}
              >
                {l.label}
              </Link>
            ))}
          </nav>
          <Link
            href="/onboarding"
            onClick={() => setOpen(false)}
            className="mt-auto inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3.5 text-sm font-semibold text-white shadow-md shadow-brand-500/25"
          >
            Find my matches <Icon name="arrow-right" className="h-4 w-4" />
          </Link>
          <p className="mt-3 text-center text-xs text-gray-500">No sign-up. Free to use.</p>
        </div>
      )}
    </>
  );
}
