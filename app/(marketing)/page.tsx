import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { Reveal } from "@/components/landing/Reveal";
import { SpotlightCard } from "@/components/landing/SpotlightCard";
import { MatchPreview } from "@/components/landing/MatchPreview";

const SOURCES = [
  "Y Combinator", "Product Hunt", "Himalayas", "Greenhouse", "Lever", "Ashby",
  "Inc42", "TechCrunch", "YourStory", "Crunchbase News", "ET Tech", "Entrackr",
];

type FeatureKind = "score" | "verified" | "funding" | "location" | "profile" | "filters";
const FEATURES: { icon: IconName; title: string; body: string; kind: FeatureKind; span: string }[] = [
  {
    icon: "star",
    title: "A score you can check",
    body: "Every startup gets a match out of 100. Open any card to see exactly how it was calculated. No black box.",
    kind: "score",
    span: "md:col-span-3",
  },
  {
    icon: "circle-check",
    title: "Openings you can trust",
    body: "We only count a job when a board or the company's own careers page says it's open. A funding headline never becomes a fake opening.",
    kind: "verified",
    span: "md:col-span-3",
  },
  {
    icon: "money",
    title: "Funding with receipts",
    body: "Amount, round and announcement date come from a named article. Confirmation status and a second outlet are shown too.",
    kind: "funding",
    span: "md:col-span-2",
  },
  {
    icon: "globe",
    title: "HQ, not a guess",
    body: "Country means headquarters, with the evidence and confidence shown side by side. Unknown stays unknown.",
    kind: "location",
    span: "md:col-span-2",
  },
  {
    icon: "user",
    title: "Your profile, your rules",
    body: "Upload a resume or type your skills. Edit anything later and the scores update straight away.",
    kind: "profile",
    span: "md:col-span-2",
  },
  {
    icon: "sliders",
    title: "Filters that do the cutting",
    body: "Stage, amount, industry, role type, work arrangement, country and recency. New and updated today is the default view.",
    kind: "filters",
    span: "md:col-span-6",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Tell us what you do",
    body: "Drop in a resume PDF and we'll pick out skills and roles for you to review, or just type them in. Add where you want to work and what kind of startup you like.",
  },
  {
    n: "02",
    title: "We run the daily search",
    body: "One shared search pulls from YC's directory, funding news, remote job boards and public careers pages. Results are deduplicated, dated and checked before they reach you.",
  },
  {
    n: "03",
    title: "Get a shortlist with reasons",
    body: "See the fit score and the evidence behind it. Save startups, track applications, and keep your profile on another device with a private link.",
  },
];

const FAQS = [
  {
    q: "Do I need an account?",
    a: "No. Your profile lives in a secure cookie on this device, and there's no password to set up. If you want it on another device, My profile gives you a private link that opens the same profile there.",
  },
  {
    q: "Does the app keep my resume?",
    a: "No. The PDF is read once to detect skills and likely roles, which you can edit before saving. The file itself is never stored.",
  },
  {
    q: "Is it really free?",
    a: "Yes. Every source it uses is free or public, and there are no paid APIs, databases or billing. There's no card and no trial that turns into one.",
  },
  {
    q: "How fresh is the data?",
    a: "The search button reuses results from the last ten minutes instead of hammering the sources. Funding feeds carry the latest articles, and running the search daily builds up a 30 to 90 day history.",
  },
  {
    q: "Are all the openings real?",
    a: "Only verified ones are labelled as open. Verification comes from a job board or a JobPosting on the company's own careers page. Otherwise you'll see No verified opening found. A round of funding is not the same as hiring.",
  },
  {
    q: "How does the match score work?",
    a: "It's 40 points for role, 30 for skills, 20 for location and 10 for experience. Each part is broken out under Why on every card, along with the skills a job asks for that you don't yet list.",
  },
  {
    q: "Is this only for jobs in India?",
    a: "Pune and remote roles open to India are the defaults, but you can pick other locations. The sources include US startups and fully remote positions too.",
  },
];

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

const primaryCta =
  "btn-shine btn-premium inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-md shadow-brand-500/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-brand-700 hover:shadow-lg active:translate-y-0";
const secondaryCta =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-800 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-md";

function FeatureVisual({ kind }: { kind: FeatureKind }) {
  if (kind === "score") {
    const rows = [
      { l: "Role", v: "40 / 40", w: "100%", c: "bg-brand-500" },
      { l: "Skills", v: "26 / 30", w: "86%", c: "bg-brand-400" },
      { l: "Location", v: "20 / 20", w: "100%", c: "bg-emerald-500" },
      { l: "Experience", v: "8 / 10", w: "80%", c: "bg-amber-500" },
    ];
    return (
      <div className="mt-6 grid grid-cols-2 gap-x-5 gap-y-3 rounded-xl bg-gray-50/80 p-3.5 dark:bg-white/[0.03]">
        {rows.map((r) => (
          <div key={r.l}>
            <div className="flex items-center justify-between text-[10px] font-medium text-gray-500">
              <span>{r.l}</span><span className="tabular-nums text-gray-900">{r.v}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-white/10">
              <div className={`h-full rounded-full ${r.c}`} style={{ width: r.w }} />
            </div>
          </div>
        ))}
      </div>
    );
  }
  if (kind === "verified") {
    return (
      <ul className="mt-6 space-y-2 rounded-xl bg-gray-50/80 p-3.5 text-[11px] dark:bg-white/[0.03]">
        {[
          { t: "Greenhouse job board", ok: true },
          { t: "Schema.org on careers page", ok: true },
          { t: "Funding article only", ok: false },
        ].map((r) => (
          <li key={r.t} className="flex items-center gap-2 text-gray-700">
            <Icon name={r.ok ? "circle-check" : "circle-minus"} className={`h-3.5 w-3.5 ${r.ok ? "text-emerald-600" : "text-gray-400"}`} />
            {r.t}
            <span className={`ml-auto font-semibold ${r.ok ? "text-emerald-700" : "text-gray-400"}`}>{r.ok ? "Verified" : "Not counted"}</span>
          </li>
        ))}
      </ul>
    );
  }
  if (kind === "funding") {
    return (
      <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50/80 p-3.5 text-[11px] dark:border-white/10 dark:bg-white/[0.03]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-base font-bold text-gray-900">₹25 Cr</span>
          <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-emerald-800">Confirmed</span>
        </div>
        <p className="mt-1 text-gray-500">Series A · announced 12 Mar</p>
        <p className="mt-2 flex items-center gap-1.5 text-brand-700"><Icon name="link" className="h-3 w-3" /> 2 outlets agree</p>
      </div>
    );
  }
  if (kind === "location") {
    return (
      <div className="mt-6 space-y-2 rounded-xl bg-gray-50/80 p-3.5 text-[11px] dark:bg-white/[0.03]">
        <div className="flex items-center justify-between"><span className="text-gray-500">Headquarters</span><span className="font-semibold text-gray-900">Bengaluru</span></div>
        <div className="flex items-center justify-between"><span className="text-gray-500">Evidence</span><span className="font-semibold text-gray-900">YC company page</span></div>
        <div className="flex items-center justify-between"><span className="text-gray-500">Confidence</span><span className="font-semibold text-emerald-700">High</span></div>
      </div>
    );
  }
  if (kind === "profile") {
    return (
      <div className="mt-6 flex flex-wrap gap-1.5">
        {["Python", "React", "SQL", "Remote", "AI startups"].map((s) => (
          <span key={s} className="rounded-lg border border-brand-200 bg-brand-50 px-2 py-1 text-[10px] font-semibold text-brand-700 dark:border-brand-200">{s}</span>
        ))}
        <span className="rounded-lg bg-gray-100 px-2 py-1 text-[10px] font-medium text-gray-500 dark:bg-white/10">+ edit anytime</span>
      </div>
    );
  }
  return (
    <div className="mt-6 flex flex-wrap gap-1.5">
      {["India", "Last 30 days", "Confirmed only", "Series A+", "Remote", "Verified openings"].map((s) => (
        <span key={s} className="rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-[10px] font-semibold text-gray-700 dark:border-white/10 dark:bg-white/5">{s}</span>
      ))}
    </div>
  );
}

export default function LandingPage() {
  return (
    <>
      <section className="relative overflow-hidden pb-20 pt-14 sm:pt-20 lg:pb-28">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="hero-grid" />
          {[12, 27, 41, 58, 73, 88].map((left, i) => (
            <span key={left} className="hero-beam" style={{ left: `${left}%`, animationDelay: `${i * 1.3}s`, animationDuration: `${6 + (i % 3)}s` }} />
          ))}
          <div className="absolute -left-40 -top-52 h-[460px] w-[460px] rounded-full bg-brand-300/25 blur-[110px] dark:bg-brand-500/15" />
          <div className="absolute -right-52 top-10 h-[520px] w-[520px] rounded-full bg-sky-200/45 blur-[120px] dark:bg-brand-500/10" />
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <span className="reveal-up inline-flex items-center justify-center gap-2 badge-ring rounded-full border border-brand-200/60 bg-white/70 px-3 py-1.5 text-[11px] font-semibold text-brand-700 shadow-sm backdrop-blur dark:border-brand-200 dark:bg-white/5">
              <span className="signal-dot" aria-hidden="true" /> Built for startup hiring in India
            </span>
            <h1 className="display-landing reveal-up reveal-delay-1 mt-5">
              {"Find startups hiring for".split(" ").map((w, i) => (
                <span key={w + i} className="word-in" style={{ "--i": i } as React.CSSProperties}>
                  {w}&nbsp;
                </span>
              ))}
              <span className="word-in gradient-text" style={{ "--i": 4 } as React.CSSProperties}>people like you.</span>
            </h1>
            <p className="landing-lede reveal-up reveal-delay-2 mx-auto mt-5 max-w-2xl">
              Add your skills once. Every day we scan funding news and public job boards, then hand you a shortlist of startups that are actually hiring. Every match comes with its reasons.
            </p>
            <div className="reveal-up reveal-delay-3 mt-7 flex flex-wrap items-center justify-center gap-3">
              <Link href="/onboarding" className={primaryCta}>
                Find my matches for free <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
              <Link href="#how-it-works" className={secondaryCta}>
                See how it works
              </Link>
            </div>
            <ul className="reveal-up reveal-delay-4 mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs font-medium text-gray-500">
              {["No sign-up", "Resume read once, never stored", "Free to use"].map((t) => (
                <li key={t} className="inline-flex items-center gap-1.5"><Icon name="check" className="h-3.5 w-3.5 text-emerald-600" strokeWidth={2.5} /> {t}</li>
              ))}
            </ul>
          </div>

          <div className="reveal-up reveal-delay-3 relative mx-auto mt-12 sm:mt-14 lg:mt-16">
            <SpotlightCard className="rounded-[20px] border border-gray-200/80 bg-white/60 p-2 shadow-[0_24px_70px_-40px_rgba(18,18,16,0.35)] sm:rounded-[26px] sm:p-3 lg:p-4 dark:border-white/10 dark:bg-white/[0.04]">
              <MatchPreview />
            </SpotlightCard>
            <div className="absolute -bottom-4 -left-2 hidden items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-[11px] font-semibold text-gray-700 shadow-lg sm:flex lg:-left-6 dark:border-white/10 dark:bg-[#1a1917]">
              <Icon name="refresh" className="h-3.5 w-3.5 text-brand-600" /> Updated today
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Sources we scan" className="border-y border-gray-200/70 bg-white/45 py-7 dark:border-white/10 dark:bg-white/[0.02]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-center text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">Signals from public sources</p>
          <div className="source-marquee mt-5">
            <div className="marquee-track">
              {[...SOURCES, ...SOURCES].map((s, i) => (
                <span key={`${s}-${i}`} className="marquee-item" aria-hidden={i >= SOURCES.length ? true : undefined}>
                  <Icon name="compass" className="h-3.5 w-3.5 text-brand-500" /> {s}
                </span>
              ))}
            </div>
          </div>
          <p className="mt-5 text-center text-xs text-gray-500">Every source is free and public. Nothing sits behind a paywall.</p>
          <dl className="mx-auto mt-6 grid max-w-2xl grid-cols-3 gap-3 text-center">
            {[
              { n: "12", l: "public sources" },
              { n: "0", l: "sign-ups needed" },
              { n: "100%", l: "matches explained" },
            ].map((s) => (
              <div key={s.l}>
                <dt className="stat-number text-3xl sm:text-4xl">{s.n}</dt>
                <dd className="mt-0.5 text-[11px] text-gray-500">{s.l}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-4 py-20 text-center sm:px-6 sm:py-28">
        <Reveal>
          <span className="eyebrow justify-center">The problem</span>
          <h2 className="display-section mx-auto mt-3 max-w-3xl">Job boards show you everything. Except whether the company is worth your time.</h2>
        </Reveal>
        <Reveal delay={100}>
          <p className="mx-auto mt-6 max-w-2xl text-[15px] leading-7 text-gray-600">
            Scrolling listings means hundreds of roles that don&apos;t fit your skills, at companies you&apos;ve never heard of, with no clue whether they&apos;re funded or even hiring. The useful signal is buried under noise.
          </p>
          <div className="mx-auto mt-8 max-w-2xl rounded-2xl border-l-2 border-brand-500 bg-brand-50/60 p-5 text-center dark:bg-brand-100/40">
            <span className="eyebrow justify-center">So we flipped it</span>
            <p className="mt-2 text-[15px] leading-7 text-gray-700">
              Start with funded startups that have verified openings. Match those to your profile. Show the evidence next to every score. That&apos;s the whole idea.
            </p>
          </div>
        </Reveal>
      </section>

      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-20 sm:px-6 sm:pb-28">
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <span className="eyebrow justify-center">Built for the search</span>
            <h2 className="display-section mt-3">Every match comes with its reasons.</h2>
            <p className="mt-3 text-[15px] leading-7 text-gray-600">
              No vague recommendations. You get the score, the evidence and the missing pieces, so you can decide in seconds whether a startup is worth your time.
            </p>
          </div>
        </Reveal>

        <div className="mt-10 grid gap-4 md:grid-cols-6">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} className={f.span} delay={(i % 3) * 80}>
              <SpotlightCard className="surface-card surface-card-hover h-full rounded-[20px] p-5 sm:p-6">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600 ring-1 ring-brand-100 dark:bg-brand-100">
                  <Icon name={f.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-display text-[17px] font-bold tracking-tight text-gray-900">{f.title}</h3>
                <p className="mt-1.5 max-w-md text-[13px] leading-6 text-gray-600">{f.body}</p>
                <FeatureVisual kind={f.kind} />
              </SpotlightCard>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20 border-y border-gray-200/70 bg-white/55 py-20 dark:border-white/10 dark:bg-white/[0.02] sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <Reveal>
            <div className="mx-auto max-w-2xl text-center">
              <span className="eyebrow justify-center">How it works</span>
              <h2 className="display-section mt-3">Three steps. Then it&apos;s your daily shortlist.</h2>
            </div>
          </Reveal>
          <div className="relative mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
            <div aria-hidden="true" className="absolute left-8 right-8 top-7 hidden h-px bg-gradient-to-r from-brand-200 via-brand-400 to-brand-200 md:block" />
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 90}>
                <div className="relative text-center">
                  <span className="relative z-10 mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-brand-200 bg-white font-display text-sm font-bold text-brand-600 shadow-sm dark:border-brand-200 dark:bg-[#1a1917]">
                    {s.n}
                  </span>
                  <h3 className="mt-5 font-display text-lg font-bold tracking-tight text-gray-900">{s.title}</h3>
                  <p className="mx-auto mt-2 max-w-xs text-[13px] leading-6 text-gray-600">{s.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6 sm:py-24">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />
        <Reveal>
          <div className="text-center">
            <span className="eyebrow justify-center">Good questions</span>
            <h2 className="display-section mt-3">The short answer, every time.</h2>
          </div>
        </Reveal>
        <Reveal delay={80}>
          <div className="mt-8 divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 bg-white px-5 shadow-sm dark:divide-white/10 dark:border-white/10 dark:bg-[#1a1917] sm:px-6">
            {FAQS.map((f, i) => (
              <details key={f.q} className="group py-4 text-center" open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-center gap-3 text-center text-[14px] font-semibold text-gray-900">
                  <span>{f.q}</span>
                  <Icon name="chevron-down" className="h-4 w-4 shrink-0 text-gray-400 transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <p className="mt-3 text-left text-[13px] leading-6 text-gray-600">{f.a}</p>
              </details>
            ))}
          </div>
        </Reveal>
      </section>

      <section className="px-4 pb-20 sm:pb-28">
        <Reveal>
          <div className="moving-border relative mx-auto max-w-6xl overflow-hidden rounded-[28px] border border-gray-200/70 dark:border-white/10">
            <div className="relative overflow-hidden rounded-[27px] bg-white px-6 py-16 text-center dark:bg-[#1a1917] sm:py-20">
              <span aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-brand-200/40 blur-[90px] dark:bg-brand-500/15" />
              <span aria-hidden="true" className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-sky-200/40 blur-[100px] dark:bg-brand-500/10" />
              <span className="eyebrow justify-center">Ready when you are</span>
              <h2 className="display-section relative mt-4 text-3xl sm:text-4xl">Your next startup is already hiring.</h2>
              <p className="relative mx-auto mt-3 max-w-lg text-[15px] leading-7 text-gray-600">
                Set up your profile in about a minute. We&apos;ll do the scanning and show you why every match fits.
              </p>
              <Link href="/onboarding" className={`${primaryCta} relative mt-7`}>
                Find my matches for free <Icon name="arrow-right" className="h-4 w-4" />
              </Link>
              <p className="relative mt-4 text-xs text-gray-500">No sign-up. No card. We read your resume once and don&apos;t store it.</p>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}
