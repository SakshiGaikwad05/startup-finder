import { Avatar, Icon } from "@/components/Icon";

const MATCHES = [
  { name: "Aeon Labs", role: "Full Stack Engineer", place: "Bengaluru · Remote", stage: "Series A", score: 94, skills: ["React", "Node.js", "SQL"] },
  { name: "Kairo Health", role: "Backend Engineer", place: "Pune · Hybrid", stage: "Seed", score: 88, skills: ["Python", "Postgres"] },
  { name: "Tidewater AI", role: "AI Engineer", place: "Remote · India", stage: "Seed", score: 81, skills: ["Python", "LLMs"] },
];

const BREAKDOWN = [
  { label: "Role", value: 40, pct: 100, tone: "bg-brand-500" },
  { label: "Skills", value: 30, pct: 82, tone: "bg-brand-400" },
  { label: "Location", value: 20, pct: 100, tone: "bg-emerald-500" },
  { label: "Experience", value: 10, pct: 70, tone: "bg-amber-500" },
];

/** A faithful, non-interactive preview of the real shortlist UI, not an abstract fake dashboard. */
export function MatchPreview() {
  return (
    <div
      role="img"
      aria-label="Example shortlist: three startups with match scores, plus the role, skills, location and experience breakdown behind the top match"
      className="overflow-hidden rounded-[20px] border border-gray-200 bg-white shadow-[0_2px_6px_rgba(18,18,16,0.06),0_30px_60px_-30px_rgba(18,18,16,0.45)] dark:border-white/10 dark:bg-[#1a1917]"
    >
      <div className="flex items-center gap-3 border-b border-gray-100 px-4 py-3 lg:px-6 lg:py-4 dark:border-white/10">
        <span aria-hidden="true" className="flex gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-gray-300 dark:bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-gray-300 dark:bg-white/20" />
          <span className="h-2.5 w-2.5 rounded-full bg-gray-300 dark:bg-white/20" />
        </span>
        <span className="min-w-0 truncate font-mono text-[11px] text-gray-500">your-daily-shortlist / today</span>
        <span className="ml-auto inline-flex items-center gap-1.5 text-[11px] font-semibold text-gray-500">
          <span className="signal-dot" aria-hidden="true" /> Live
        </span>
      </div>

      <div className="grid sm:grid-cols-[1fr_210px] lg:grid-cols-[1fr_290px]">
        <div className="p-4 sm:p-5 lg:p-7">
          <span className="eyebrow">Your daily shortlist</span>
          <h3 className="mt-2 font-display text-xl font-bold tracking-tight text-gray-900 sm:text-2xl lg:text-3xl">Startups hiring for you</h3>
          <p className="mt-1 text-xs text-gray-500">3 new matches today · sorted by fit</p>

          <ul className="mt-4 max-w-3xl space-y-2.5 lg:mt-6 lg:space-y-3">
            {MATCHES.map((m, mi) => (
              <li key={m.name} style={{ animationDelay: `${300 + mi * 140}ms` }} className="reveal-up flex items-center gap-3 rounded-xl border border-gray-200/90 bg-white p-3 shadow-sm lg:gap-4 lg:p-4 dark:border-white/10 dark:bg-white/[0.03]">
                <Avatar name={m.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-semibold text-gray-900">{m.name}</span>
                    <span className="hidden rounded-md bg-brand-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-brand-700 sm:inline dark:bg-brand-100">{m.stage}</span>
                  </div>
                  <p className="truncate text-[11px] text-gray-500">{m.role} · {m.place}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {m.skills.map((s) => (
                      <span key={s} className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-100">
                        <Icon name="check" className="h-2.5 w-2.5" strokeWidth={3} /> {s}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex shrink-0 flex-col items-center">
                  <span className="font-display text-xl font-bold tabular-nums leading-none text-brand-600">{m.score}</span>
                  <span className="text-[9px] font-semibold uppercase tracking-wide text-gray-400">match</span>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <aside className="border-t border-gray-100 bg-gray-50/70 p-4 sm:border-l sm:border-t-0 lg:p-6 dark:border-white/10 dark:bg-white/[0.02]">
          <p className="text-[11px] font-semibold text-gray-900">Why this match</p>
          <p className="mt-0.5 text-[10px] leading-snug text-gray-500">Aeon Labs · 94 / 100</p>
          <dl className="mt-4 space-y-3">
            {BREAKDOWN.map((b, bi) => (
              <div key={b.label}>
                <div className="flex items-center justify-between text-[10px]">
                  <dt className="text-gray-600">{b.label}</dt>
                  <dd className="font-semibold tabular-nums text-gray-900">{b.value}</dd>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
                  <div className={`bar-grow h-full rounded-full ${b.tone}`} style={{ width: `${b.pct}%`, "--i": bi } as React.CSSProperties} />
                </div>
              </div>
            ))}
          </dl>
          <p className="mt-4 rounded-lg bg-white p-2 text-[10px] leading-snug text-gray-500 shadow-sm dark:bg-white/5">
            Verified opening from the company&apos;s Greenhouse board.
          </p>
        </aside>
      </div>
    </div>
  );
}
