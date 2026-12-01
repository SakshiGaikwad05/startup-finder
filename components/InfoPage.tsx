// Editorial shell for the text pages (About, Privacy, Terms, Contact).
// A compact hero plus a single divided sheet keeps long copy scannable.

export function InfoPage({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl">
      <div className="hero-panel reveal-up mb-6 p-6 sm:p-8">
        <span className="eyebrow">Information</span>
        <h1 className="display-section mt-3">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-gray-600">{subtitle}</p>}
      </div>
      <div className="surface-card divide-y divide-gray-100 px-5 py-1 sm:px-7">{children}</div>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid gap-2 py-5 sm:grid-cols-[150px_1fr] sm:gap-6">
      <h2 className="text-sm font-semibold text-gray-900 sm:pt-0.5">{title}</h2>
      <div className="space-y-2 text-[14px] leading-relaxed text-gray-600">{children}</div>
    </section>
  );
}

export function Bullets({ children }: { children: React.ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5 marker:text-brand-500">{children}</ul>;
}

export const textLink = "font-medium text-brand-700 underline-offset-2 hover:underline";
