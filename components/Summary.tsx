import type { StartupView } from "@/lib/types";
import { fundedWithin } from "@/lib/filters";
import { settings } from "@/config/settings";
import { TextMorph } from "torph/react";
import { Icon, type IconName } from "./Icon";

/** Which subset a summary tile stands for; clicking a tile filters the list to it. */
export type SummaryPick = "all" | "great" | "good" | "jobs" | "ai" | "funded" | "new" | "email";

export const isAiStartup = (s: StartupView) => s.is_ai === true || s.industry === "AI Startup";
// Same rule as the "Recently funded" filter, so clicking the tile shows exactly this many.
export const isRecentlyFunded = (s: StartupView) => fundedWithin(s, settings.addFundedWithinDays);

const countMorph = {
  duration: 400,
  ease: "cubic-bezier(0.19, 1, 0.22, 1)",
  numbers: true,
  respectReducedMotion: true,
} as const;

function Tile({
  label,
  value,
  hint,
  tone,
  icon,
  onClick,
}: {
  label: string;
  value: number;
  hint: string;
  tone?: string;
  icon: IconName;
  onClick?: () => void;
}) {
  const clickable = !!onClick && value > 0;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!clickable}
      title={clickable ? `${hint}. Click to show them` : hint}
      className="group flex min-w-[118px] shrink-0 snap-start flex-col items-start gap-2 rounded-2xl border border-gray-200/80 bg-white p-3 text-left shadow-sm transition duration-200 enabled:hover:-translate-y-1 enabled:hover:border-brand-200 enabled:hover:shadow-md disabled:cursor-default sm:min-w-0"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-brand-600 transition-colors group-enabled:group-hover:bg-brand-100">
        <Icon name={icon} className="h-3.5 w-3.5" />
      </span>
      <span className={`font-display text-2xl font-bold leading-none tabular-nums ${tone ?? "text-gray-900"}`}><TextMorph {...countMorph}>{String(value)}</TextMorph></span>
      <span className="flex items-center gap-1 text-[11px] font-medium text-gray-500">
        {label}
        {clickable && <Icon name="arrow-right" className="h-3 w-3 text-gray-400 transition-colors group-hover:text-brand-700" />}
      </span>
    </button>
  );
}

export function Summary({ list, label, onPick }: { list: StartupView[]; label: string; onPick?: (p: SummaryPick) => void }) {
  const strong = list.filter((s) => s.relevance === "strong").length;
  const potential = list.filter((s) => s.relevance === "potential").length;
  const pick = (p: SummaryPick) => (onPick ? () => onPick(p) : undefined);
  return (
    <section aria-label={label} className="surface-card p-4">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-gray-900">
          <TextMorph {...countMorph}>{label}</TextMorph>
        </h2>
        <span className="hidden text-xs text-gray-500 sm:inline">Tap a number to filter</span>
      </div>
      {/* Phones: one swipeable row. Larger screens: grid. */}
      <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1 sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-8">
        <Tile icon="compass" label="Startups" value={list.length} hint="Startups in this view" onClick={pick("all")} />
        <Tile icon="star" label="Great" value={strong} tone="text-emerald-700" hint="Strong matches" onClick={pick("great")} />
        <Tile icon="circle" label="Good" value={potential} tone="text-amber-700" hint="Good matches" onClick={pick("good")} />
        <Tile icon="briefcase" label="Open jobs" value={list.reduce((n, s) => n + s.jobs.length, 0)} hint="All open jobs" onClick={pick("jobs")} />
        <Tile icon="cpu" label="AI" value={list.filter(isAiStartup).length} hint="AI-first startups" onClick={pick("ai")} />
        <Tile icon="money" label="Funded" value={list.filter(isRecentlyFunded).length} hint="Funded recently" onClick={pick("funded")} />
        <Tile icon="rocket" label="New" value={list.filter((s) => s.is_new_startup === true).length} hint="Founded in 2024 or later" onClick={pick("new")} />
        <Tile icon="mail" label="With email" value={list.filter((s) => s.emails.length > 0).length} hint="Published contact email" onClick={pick("email")} />
      </div>
    </section>
  );
}
