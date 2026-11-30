import { Icon, type IconName } from "./Icon";

/** Shared button looks. Primary = the one main action on a screen. */
export const btnPrimary =
  "btn-shine inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-brand-700 hover:-translate-y-0.5 hover:shadow-md active:translate-y-0 disabled:pointer-events-none disabled:opacity-60";
export const btnSecondary =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md disabled:opacity-60";
export const btnGhost =
  "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900";
export const inputBase =
  "w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 shadow-sm placeholder:text-gray-400 transition-shadow focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100";

const TONES = {
  info: { box: "border-brand-200 bg-brand-50", bar: "bg-brand-500", icon: "info" as IconName, iconColor: "text-brand-600" },
  warn: { box: "border-amber-200 bg-amber-50", bar: "bg-amber-500", icon: "clock" as IconName, iconColor: "text-amber-600" },
  error: { box: "border-rose-200 bg-rose-50", bar: "bg-rose-500", icon: "alert" as IconName, iconColor: "text-rose-600" },
  progress: { box: "border-brand-200 bg-brand-50", bar: "bg-brand-500", icon: "spinner" as IconName, iconColor: "text-brand-600" },
};

export function Banner({
  tone = "info",
  children,
  action,
  onDismiss,
}: {
  tone?: keyof typeof TONES;
  children: React.ReactNode;
  action?: React.ReactNode;
  onDismiss?: () => void;
}) {
  const t = TONES[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`relative overflow-hidden rounded-2xl border p-4 pl-5 text-sm text-gray-800 sm:flex-row sm:items-center ${t.box}`}>
      <span aria-hidden="true" className={`absolute inset-y-0 left-0 w-1 ${t.bar}`} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <Icon name={t.icon} className={`mt-0.5 h-5 w-5 ${t.iconColor}`} />
          <div className="min-w-0 flex-1 leading-relaxed">{children}</div>
          {onDismiss && (
            <button onClick={onDismiss} aria-label="Dismiss" className="-m-1 rounded-lg p-1 text-gray-400 hover:bg-white/60 hover:text-gray-700 sm:hidden">
              <Icon name="x" className="h-4 w-4" />
            </button>
          )}
        </div>
        {(action || onDismiss) && (
          <div className="flex shrink-0 items-center gap-2 pl-8 sm:pl-0">
            {action}
            {onDismiss && (
              <button onClick={onDismiss} aria-label="Dismiss" className="hidden rounded-lg p-1 text-gray-400 hover:bg-white/60 hover:text-gray-700 sm:block">
                <Icon name="x" className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function EmptyState({ icon, title, children, actions }: { icon: IconName; title: string; children?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="surface-card relative overflow-hidden px-6 py-12 text-center">
      <span aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-300 to-transparent" />
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-50 to-brand-100 text-brand-600 shadow-inner ring-1 ring-brand-100">
        <Icon name={icon} className="h-6 w-6" />
      </div>
      <h3 className="mt-5 font-display text-lg font-semibold text-gray-900">{title}</h3>
      {children && <div className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-gray-600">{children}</div>}
      {actions && <div className="mt-5 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  );
}

/** Grey placeholder blocks while a list loads, so the layout doesn't jump. */
export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="surface-card animate-pulse p-5">
          <div className="flex gap-3.5">
            <div className="h-11 w-11 rounded-xl bg-gray-100" />
            <div className="flex-1 space-y-2 pt-1">
              <div className="h-4 w-1/3 rounded bg-gray-100" />
              <div className="h-3 w-1/2 rounded bg-gray-100" />
            </div>
          </div>
          <div className="mt-4 h-3 w-full rounded bg-gray-100" />
          <div className="mt-2 h-3 w-4/5 rounded bg-gray-100" />
        </div>
      ))}
    </div>
  );
}

/** Compact dropdown used in filter rows (Jobs, YC Jobs). */
export function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode }) {
  return (
    <label className="relative">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full appearance-none rounded-xl border border-gray-200 bg-white py-2 pl-3 pr-8 text-[13px] font-medium text-gray-900 shadow-sm focus:border-brand-400 focus:outline-none focus:ring-4 focus:ring-brand-100 sm:w-auto"
      >
        {children}
      </select>
      <Icon name="chevron-down" className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
    </label>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <div className="page-heading">
          <h1 className="display-section">{title}</h1>
        </div>
        {subtitle && <div className="mt-2 text-sm leading-relaxed text-gray-600">{subtitle}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </header>
  );
}
