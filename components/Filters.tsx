"use client";
import { useEffect, useRef, useState } from "react";
import { LOCATION_OPTIONS } from "@/lib/types";
import { ROLE_CATEGORIES } from "@/lib/jobs/roles";
import { INDUSTRY_CATEGORIES } from "@/lib/classification";
import { STAGE_LABELS } from "@/lib/funding";
import { Icon } from "./Icon";

import {
  AMOUNT_BUCKETS,
  ARRANGEMENT_OPTIONS,
  applyFilters,
  COUNTRY_OPTIONS,
  DEFAULT_FILTERS,
  EXPERIENCE_LEVELS,
  filtersForProfile,
  FUNDING_DAY_OPTIONS,
  fundingWindow,
  STAGE_OPTIONS,
  type FilterState,
} from "@/lib/filters";

export {
  AMOUNT_BUCKETS,
  ARRANGEMENT_OPTIONS,
  applyFilters,
  COUNTRY_OPTIONS,
  DEFAULT_FILTERS,
  EXPERIENCE_LEVELS,
  filtersForProfile,
  FUNDING_DAY_OPTIONS,
  fundingWindow,
  STAGE_OPTIONS,
};
export type { FilterState };

const daysLabel = (d: number) => (d === 180 ? "last 6 months" : `last ${d} days`);

const AGE_OPTIONS = [
  ["new", "New (2024+)"],
  ["early", "Early stage"],
  ["growing", "Growing"],
  ["established", "Established"],
] as const;

/** Toggle pill — easier to scan than a column of checkboxes. */
export function Pill({ label, on, onClick, title }: { label: string; on: boolean; onClick: () => void; title?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={on}
      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[13px] transition-colors ${
        on ? "border-brand-600 bg-brand-600 font-medium text-white" : "border-gray-300 bg-white text-gray-700 hover:border-gray-400 hover:bg-gray-50"
      }`}
    >
      {on && <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.5} />}
      {label}
    </button>
  );
}

function Switch({ label, on, onChange, hint }: { label: string; on: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <label className="flex items-start justify-between gap-3">
      <span className="text-sm text-gray-800">
        {label}
        {hint && <span className="block text-xs text-gray-500">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden="true"
        className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full bg-gray-300 transition-colors peer-checked:bg-brand-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-500 after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-4"
      />
    </label>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly (readonly [string, string])[] }) {
  return (
    <div className="relative">
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full cursor-pointer appearance-none rounded-lg border border-gray-300 bg-white py-2 pl-3 pr-9 text-sm text-gray-800 hover:border-gray-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500"
      >
        {options.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </select>
      <Icon name="chevron-down" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
    </div>
  );
}

/** Dropdown with checkboxes: opens inline (no clipping inside the scrolling panel) with its own scroll. */
function MultiSelect({
  label,
  options,
  selected,
  onToggle,
  onClear,
  anyLabel = "Any",
}: {
  label: string;
  options: readonly (readonly [string, string])[];
  selected: string[];
  onToggle: (k: string) => void;
  onClear: () => void;
  anyLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      btnRef.current?.focus();
    };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    // Focus the first option, so arrow keys and Enter work straight away.
    listRef.current?.querySelector<HTMLElement>('[role="option"]')?.focus();
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  /** Arrow keys / Home / End move between the options while the list is open. */
  const moveFocus = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const opts = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[role="option"]'));
    if (!opts.length) return;
    const i = opts.indexOf(document.activeElement as HTMLElement);
    const next =
      e.key === "Home" ? 0 : e.key === "End" ? opts.length - 1 : e.key === "ArrowDown" ? (i + 1) % opts.length : (i - 1 + opts.length) % opts.length;
    e.preventDefault();
    opts[next]?.focus();
  };
  const names = selected.map((k) => options.find(([x]) => x === k)?.[1] ?? k);
  const summary = names.length === 0 ? anyLabel : names.length <= 2 ? names.join(", ") : `${names.length} selected`;
  return (
    <div ref={ref} className="relative">
      <button
        ref={btnRef}
        type="button"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-white py-2 pl-3 pr-3 text-left text-sm transition-colors hover:border-gray-400 ${
          selected.length ? "border-brand-500 text-gray-900" : "border-gray-300 text-gray-800"
        }`}
      >
        <span className="truncate">{summary}</span>
        <Icon name="chevron-down" className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div ref={listRef} role="listbox" aria-multiselectable="true" aria-label={label} onKeyDown={moveFocus} className="scroll-thin mt-1.5 max-h-56 overflow-y-auto rounded-lg border border-gray-200 bg-white p-1 shadow-lg">
          <button
            type="button"
            role="option"
            aria-selected={selected.length === 0}
            onClick={onClear}
            className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] text-gray-700 hover:bg-gray-100"
          >
            <span className="flex h-4 w-4 items-center justify-center">{selected.length === 0 && <Icon name="check" className="h-3.5 w-3.5 text-brand-600" strokeWidth={2.5} />}</span>
            {anyLabel}
          </button>
          {options.map(([k, l]) => {
            const on = selected.includes(k);
            return (
              <button
                key={k}
                type="button"
                role="option"
                aria-selected={on}
                onClick={() => onToggle(k)}
                className={`flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-[13px] hover:bg-gray-100 ${on ? "font-medium text-gray-900" : "text-gray-700"}`}
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center">{on && <Icon name="check" className="h-3.5 w-3.5 text-brand-600" strokeWidth={2.5} />}</span>
                {l}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Group({ title, children, hint, defaultOpen = true, active = 0 }: { title: string; children: React.ReactNode; hint?: string; defaultOpen?: boolean; active?: number }) {
  // Local state instead of a controlled `open` attribute: the user can close a group and it
  // stays closed until a filter in it becomes active again.
  const [open, setOpen] = useState(defaultOpen || active > 0);
  const prevActive = useRef(active);
  useEffect(() => {
    if (active > 0 && prevActive.current !== active) setOpen(true);
    prevActive.current = active;
  }, [active]);
  return (
    // A group with an active filter is always shown open, so you can see what's filtering the list.
    <details
      open={open}
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
      className="group border-t border-gray-200 py-4 first:border-t-0 first:pt-0"
    >
      <summary className="flex list-none items-center justify-between gap-2 rounded-md text-sm font-semibold text-gray-900">
        <span className="flex items-center gap-2">
          {title}
          {active > 0 && <span className="rounded-full bg-brand-100 px-1.5 text-[11px] font-semibold tabular-nums text-brand-700">{active}</span>}
        </span>
        <Icon name="chevron-down" className="h-4 w-4 text-gray-400 transition-transform group-open:rotate-180" />
      </summary>
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
      <div className="mt-3">{children}</div>
    </details>
  );
}

function toggle(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

/** The filters currently narrowing the list, each with a one-click remove. Shown above the results. */
export function activeFilterChips(f: FilterState, set: (f: FilterState) => void): { key: string; label: string; remove: () => void }[] {
  const chips: { key: string; label: string; remove: () => void }[] = [];
  for (const r of f.roles ?? []) chips.push({ key: `r:${r}`, label: r, remove: () => set({ ...f, roles: (f.roles ?? []).filter((x) => x !== r) }) });
  for (const l of f.levels ?? []) {
    const label = EXPERIENCE_LEVELS.find(([k]) => k === l)?.[1] ?? l;
    chips.push({ key: `e:${l}`, label, remove: () => set({ ...f, levels: (f.levels ?? []).filter((x) => x !== l) }) });
  }
  for (const a of f.arrangements ?? [])
    chips.push({ key: `w:${a}`, label: ARRANGEMENT_OPTIONS.find(([k]) => k === a)?.[1] ?? a, remove: () => set({ ...f, arrangements: (f.arrangements ?? []).filter((x) => x !== a) }) });
  const country = f.country ?? "any";
  if (country !== "any") chips.push({ key: "c", label: COUNTRY_OPTIONS.find(([k]) => k === country)![1], remove: () => set({ ...f, country: "any" }) });
  for (const l of f.locations) chips.push({ key: `l:${l}`, label: l, remove: () => set({ ...f, locations: f.locations.filter((x) => x !== l) }) });
  for (const t of f.types ?? []) chips.push({ key: `t:${t}`, label: t, remove: () => set({ ...f, types: (f.types ?? []).filter((x) => x !== t) }) });
  const days = fundingWindow(f);
  if (days != null) chips.push({ key: "f", label: `Funded: ${daysLabel(days)}`, remove: () => set({ ...f, fundingDays: null, funding: [] }) });
  if (f.confirmedOnly) chips.push({ key: "fc", label: "Confirmed funding only", remove: () => set({ ...f, confirmedOnly: false }) });
  for (const st of f.stages ?? [])
    chips.push({ key: `s:${st}`, label: STAGE_LABELS[st as keyof typeof STAGE_LABELS] ?? st, remove: () => set({ ...f, stages: (f.stages ?? []).filter((x) => x !== st) }) });
  for (const a of f.amounts ?? [])
    chips.push({ key: `$:${a}`, label: AMOUNT_BUCKETS.find(([k]) => k === a)?.[1] ?? a, remove: () => set({ ...f, amounts: (f.amounts ?? []).filter((x) => x !== a) }) });
  for (const a of f.age) chips.push({ key: `a:${a}`, label: AGE_OPTIONS.find(([x]) => x === a)?.[1] ?? a, remove: () => set({ ...f, age: f.age.filter((x) => x !== a) }) });
  for (const r of f.relevance ?? [])
    chips.push({ key: `m:${r}`, label: r === "strong" ? "Great matches" : "Good matches", remove: () => set({ ...f, relevance: (f.relevance ?? []).filter((x) => x !== r) }) });
  if (f.hiringOnly) chips.push({ key: "hiring", label: "Verified openings", remove: () => set({ ...f, hiringOnly: false }) });
  if (f.matchingOnly) chips.push({ key: "fits", label: "Has a job that fits me", remove: () => set({ ...f, matchingOnly: false }) });
  if (f.emailOnly) chips.push({ key: "email", label: "Public contact email", remove: () => set({ ...f, emailOnly: false }) });
  if (f.search) chips.push({ key: "q", label: `“${f.search}”`, remove: () => set({ ...f, search: "" }) });
  return chips;
}

export function Filters({ f, set, defaults = DEFAULT_FILTERS }: { f: FilterState; set: (f: FilterState) => void; defaults?: FilterState }) {
  const roles = f.roles ?? [];
  const levels = f.levels ?? [];
  const types = f.types ?? [];
  const arrangements = f.arrangements ?? [];
  const stages = f.stages ?? [];
  const amounts = f.amounts ?? [];
  const country = f.country ?? "any";
  const days = fundingWindow(f);
  return (
    <div className="text-sm">
      <Group title="Country" active={country === "any" ? 0 : 1}>
        <Select
          label="Country"
          value={country}
          onChange={(v) => set({ ...f, country: v as FilterState["country"] })}
          options={COUNTRY_OPTIONS.map(([k, l]) => [k, k === "any" ? "Any country" : l])}
        />
      </Group>

      <Group
        title="Role type"
        hint={levels.length ? "Only jobs at these levels are shown" : "Pick Internship or Fresher to see entry-level jobs only"}
        active={levels.length}
      >
        <MultiSelect label="Role type" anyLabel="Any role type" options={EXPERIENCE_LEVELS.map(([k, l]) => [k, l] as const)} selected={levels} onToggle={(k) => set({ ...f, levels: toggle(levels, k) })} onClear={() => set({ ...f, levels: [] })} />
      </Group>

      <Group title="Job role" hint={roles.length ? "Only jobs in these roles are shown" : "Leave empty to see every role"} active={roles.length}>
        <MultiSelect label="Job role" anyLabel="Any role" options={ROLE_CATEGORIES.map((r) => [r, r] as const)} selected={roles} onToggle={(k) => set({ ...f, roles: toggle(roles, k) })} onClear={() => set({ ...f, roles: [] })} />
      </Group>

      <Group title="Recently funded" active={days != null ? 1 : 0}>
        {/* One period at a time. Funding spans months, so picking a period looks at all startups, not just today's changes.
            News-found startups usually have no jobs listed yet, so "Verified openings" is turned off too. */}
        <Select
          label="Recently funded"
          value={days == null ? "any" : String(days)}
          onChange={(v) => set(v === "any" ? { ...f, fundingDays: null, funding: [] } : { ...f, fundingDays: Number(v), funding: [], view: "all", hiringOnly: false })}
          options={[
            ["any", "Any time"],
            ...FUNDING_DAY_OPTIONS.map((d) => [String(d), `Last ${d} days`] as [string, string]),
            ...(days === 180 ? ([["180", "Last 6 months"]] as [string, string][]) : []),
          ]}
        />
      </Group>

      <Group title="Funding stage" active={stages.length} defaultOpen={stages.length > 0}>
        <MultiSelect label="Funding stage" anyLabel="Any stage" options={STAGE_OPTIONS.map((k) => [k, STAGE_LABELS[k]] as const)} selected={stages} onToggle={(k) => set({ ...f, stages: toggle(stages, k), view: "all" })} onClear={() => set({ ...f, stages: [] })} />
      </Group>

      <Group title="Funding amount" active={amounts.length} defaultOpen={amounts.length > 0} hint="In US dollars. Amounts we couldn't read are hidden when this is on">
        <MultiSelect label="Funding amount" anyLabel="Any amount" options={AMOUNT_BUCKETS.map(([k, l]) => [k, l] as const)} selected={amounts} onToggle={(k) => set({ ...f, amounts: toggle(amounts, k), view: "all" })} onClear={() => set({ ...f, amounts: [] })} />
      </Group>

      <Group title="Work arrangement" active={arrangements.length} defaultOpen={arrangements.length > 0} hint="Only what the job posting itself says">
        <MultiSelect label="Work arrangement" anyLabel="Any arrangement" options={ARRANGEMENT_OPTIONS.map(([k, l]) => [k, l] as const)} selected={arrangements} onToggle={(k) => set({ ...f, arrangements: toggle(arrangements, k) })} onClear={() => set({ ...f, arrangements: [] })} />
      </Group>

      <Group title="Location" active={f.locations.length}>
        <MultiSelect label="Location" anyLabel="Anywhere" options={LOCATION_OPTIONS.map((l) => [l, l] as const)} selected={f.locations} onToggle={(k) => set({ ...f, locations: toggle(f.locations, k) })} onClear={() => set({ ...f, locations: [] })} />
      </Group>

      <Group title="Show only" active={[f.hiringOnly, f.matchingOnly, f.emailOnly].filter(Boolean).length + (f.relevance ?? []).length}>
        <div className="space-y-3">
          <MultiSelect label="Match quality" anyLabel="Any match quality" options={[["strong", "Great matches"], ["potential", "Good matches"]]} selected={f.relevance ?? []} onToggle={(k) => set({ ...f, relevance: toggle(f.relevance ?? [], k) })} onClear={() => set({ ...f, relevance: [] })} />
          <Switch
            label="Has verified job openings"
            hint="An open job read from a job board or their own careers page"
            on={f.hiringOnly}
            onChange={(v) => set({ ...f, hiringOnly: v })}
          />
          <Switch label="Has a job that fits me" hint="A great or good match" on={f.matchingOnly} onChange={(v) => set({ ...f, matchingOnly: v })} />
          <Switch label="Has public contact email" hint="Published on their own website" on={!!f.emailOnly} onChange={(v) => set({ ...f, emailOnly: v })} />
        </div>
      </Group>

      <Group title="Industry" active={types.length} defaultOpen={types.length > 0}>
        <MultiSelect
          label="Industry"
          anyLabel="Any industry"
          options={[...INDUSTRY_CATEGORIES, ...types.filter((t) => !(INDUSTRY_CATEGORIES as readonly string[]).includes(t))].map((t) => [t, t] as const)}
          selected={types}
          onToggle={(k) => set({ ...f, types: toggle(types, k) })}
          onClear={() => set({ ...f, types: [] })}
        />
      </Group>

      <Group title="Startup age" active={f.age.length} defaultOpen={f.age.length > 0}>
        <MultiSelect label="Startup age" anyLabel="Any age" options={AGE_OPTIONS} selected={f.age} onToggle={(k) => set({ ...f, age: toggle(f.age, k) })} onClear={() => set({ ...f, age: [] })} />
      </Group>

      <button
        type="button"
        className="mt-1 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900"
        onClick={() => set({ ...defaults, view: f.view, sort: f.sort })}
      >
        <Icon name="refresh" className="h-3.5 w-3.5" />
        Reset to my defaults
      </button>
    </div>
  );
}
