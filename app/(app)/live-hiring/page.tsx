"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { JobMatch } from "@/lib/types";
import { api } from "@/components/api";
import { Icon } from "@/components/Icon";
import { MatchBadge, MatchLine } from "@/components/MatchScore";
import { Banner, btnSecondary, CardSkeleton, EmptyState, PageHeader, Select } from "@/components/ui";

interface Post {
  id: number;
  source_platform: "x" | "reddit" | "hn";
  original_post_url: string;
  post_content: string;
  job_title: string | null;
  hiring_entity: string | null;
  community: string | null;
  location: string | null;
  work_mode: string | null;
  application_url: string | null;
  contact_info: string | null;
  original_posted_at: string | null;
  discovered_at: string;
  flags: string[];
  match: JobMatch;
}

interface Payload {
  posts: Post[];
  seenAt: string | null;
  lastIngest: { started_at: string; status: string } | null;
  alerts: { enabled: boolean; telegramConnected: boolean; telegramAvailable: boolean };
  profile: { explorer?: boolean };
}

const PLATFORM_LABEL = { x: "X", reddit: "Reddit", hn: "Hacker News" } as const;
const PLATFORM_STYLE = {
  x: "bg-gray-900 text-white",
  reddit: "bg-orange-100 text-orange-800",
  hn: "bg-amber-100 text-amber-900",
} as const;
const FLAG_LABEL: Record<string, string> = { unpaid: "Unpaid", equity_only: "Equity only", commission_only: "Commission only" };
const PAGE = 30;

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d === 1 ? "yesterday" : `${d} days ago`;
}

function PostCard({ post, isNew }: { post: Post; isNew: boolean }) {
  const [open, setOpen] = useState(false);
  const where = post.source_platform === "reddit" && post.community ? `r/${post.community}` : PLATFORM_LABEL[post.source_platform];
  const when = post.original_posted_at ?? post.discovered_at;
  const long = post.post_content.length > 320;
  const email = post.contact_info?.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/) ? post.contact_info : null;
  return (
    <article className="py-4">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`rounded-md px-1.5 py-0.5 font-semibold ${PLATFORM_STYLE[post.source_platform]}`}>{where}</span>
        {isNew && <span className="rounded-full bg-rose-100 px-2 py-0.5 font-semibold text-rose-700">New</span>}
        <span className="text-gray-500" title={new Date(when).toLocaleString()}>
          {ago(when)}
        </span>
        {post.flags.map((f) => (
          <span key={f} className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800">
            <Icon name="alert" className="h-3 w-3" />
            {FLAG_LABEL[f] ?? f}
          </span>
        ))}
      </div>
      <div className="mt-1.5 flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <h3 className="min-w-0 text-[15px] font-semibold text-gray-900">
          {post.job_title ?? "Hiring post"}
          {post.hiring_entity && <span className="font-normal text-gray-600"> · {post.hiring_entity}</span>}
        </h3>
        <MatchBadge match={post.match} />
      </div>
      <p className="mt-0.5 text-xs text-gray-600">
        {[post.location ?? "Location not stated", post.work_mode].filter(Boolean).join(" · ")}
      </p>
      <p className={`mt-2 whitespace-pre-line text-sm leading-relaxed text-gray-700 ${open ? "" : "line-clamp-4"}`}>{post.post_content}</p>
      {long && (
        <button onClick={() => setOpen(!open)} className="mt-1 text-xs font-semibold text-brand-700 hover:underline">
          {open ? "Show less" : "Show more"}
        </button>
      )}
      {post.match.relevance !== "not_relevant" && <MatchLine match={post.match} />}
      <div className="mt-3 flex flex-wrap gap-2">
        <a href={post.original_post_url} target="_blank" rel="noopener noreferrer nofollow" className={`${btnSecondary} !py-1.5 text-[13px]`}>
          <Icon name="external" className="h-3.5 w-3.5" />
          Open post on {PLATFORM_LABEL[post.source_platform]}
        </a>
        {post.application_url && (
          <a href={post.application_url} target="_blank" rel="noopener noreferrer nofollow" className={`${btnSecondary} !py-1.5 text-[13px]`}>
            <Icon name="link" className="h-3.5 w-3.5" />
            Apply link in post
          </a>
        )}
        {email && (
          <a href={`mailto:${email}`} className={`${btnSecondary} !py-1.5 text-[13px]`}>
            <Icon name="mail" className="h-3.5 w-3.5" />
            {email}
          </a>
        )}
      </div>
    </article>
  );
}

export default function LiveHiringPage() {
  const router = useRouter();
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [platform, setPlatform] = useState<"all" | "x" | "reddit" | "hn">("all");
  const [days, setDays] = useState("7");
  const [onlyFit, setOnlyFit] = useState(true);
  const [q, setQ] = useState("");
  const [limit, setLimit] = useState(PAGE);
  // The server moves "seen" to now on every load; keep the first value so New badges survive auto-refresh.
  const [seenAt, setSeenAt] = useState<string | null | undefined>(undefined);

  const load = useCallback(async () => {
    const params = new URLSearchParams({ days });
    if (platform !== "all") params.set("platform", platform);
    const { ok, status, data: d, error } = await api<Payload>(`/api/social?${params}`);
    if (status === 401) return router.replace("/onboarding");
    if (!ok) return setError(error);
    setError(null);
    setData(d);
    setSeenAt((prev) => (prev === undefined ? d.seenAt : prev));
  }, [days, platform, router]);

  useEffect(() => {
    load();
    // Near-real-time: the worker posts every few minutes, so refresh every 2 minutes while visible.
    const t = setInterval(() => document.visibilityState === "visible" && load(), 120_000);
    return () => clearInterval(t);
  }, [load]);
  useEffect(() => setLimit(PAGE), [platform, days, onlyFit, q]);

  const explorer = !!data?.profile?.explorer;
  const posts = useMemo(() => {
    const query = q.trim().toLowerCase();
    return (data?.posts ?? [])
      .filter((p) => explorer || !onlyFit || ((p.match.relevance === "strong" || p.match.relevance === "potential") && p.match.location_match.level !== "none"))
      .filter((p) => !query || `${p.job_title} ${p.hiring_entity} ${p.post_content}`.toLowerCase().includes(query));
  }, [data, onlyFit, q, explorer]);

  const isNew = (p: Post) => !!seenAt && new Date(p.discovered_at) > new Date(seenAt);
  const newCount = posts.filter(isNew).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Live hiring"
        subtitle={
          <>
            Hiring posts from X, Reddit and Hacker News, picked up within minutes of being posted.
            {data?.lastIngest && <> Last checked {ago(data.lastIngest.started_at)}.</>}
          </>
        }
      />

      <Banner tone="warn">
        These are social posts, not verified job listings. Check who posted it before you share personal details, and never pay to apply.
      </Banner>

      {data && !data.alerts.enabled && data.alerts.telegramAvailable && !explorer && (
        <Banner
          tone="info"
          action={
            <Link href="/settings#alerts" className="rounded-lg bg-white px-3 py-1.5 text-[13px] font-semibold text-gray-900 shadow-sm hover:bg-gray-50">
              Turn on alerts
            </Link>
          }
        >
          Want a Telegram message when a post that fits you appears?
        </Banner>
      )}

      <div className="space-y-3">
        <label className="relative block">
          <span className="sr-only">Search posts</span>
          <Icon name="search" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search a role, company or keyword"
            className="w-full rounded-xl border border-gray-300 bg-white py-2.5 pl-10 pr-3.5 text-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-3 focus:ring-brand-100"
          />
        </label>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
          <Select label="Platform" value={platform} onChange={(v) => setPlatform(v as typeof platform)}>
            <option value="all">All platforms</option>
            <option value="x">X</option>
            <option value="reddit">Reddit</option>
            <option value="hn">Hacker News</option>
          </Select>
          <Select label="Posted within" value={days} onChange={setDays}>
            <option value="1">Last 24 hours</option>
            <option value="3">Last 3 days</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
          </Select>
          {!explorer && (
            <label className="col-span-2 flex items-center gap-2 px-1 text-[13px] font-medium text-gray-700 sm:col-span-1 sm:ml-1">
              <input type="checkbox" checked={onlyFit} onChange={(e) => setOnlyFit(e.target.checked)} className="h-4 w-4 accent-brand-600" />
              Only posts that fit me
            </label>
          )}
        </div>
      </div>

      {error && (
        <Banner
          tone="error"
          action={
            <button onClick={load} className="rounded-lg bg-white px-3 py-1.5 text-[13px] font-semibold text-gray-900 shadow-sm hover:bg-gray-50">
              Try again
            </button>
          }
        >
          {error}
        </Banner>
      )}

      {!data && !error && <CardSkeleton count={2} />}

      {data && (
        <>
          <p className="text-sm text-gray-600" aria-live="polite">
            <b className="font-semibold text-gray-900">{posts.length}</b> post{posts.length === 1 ? "" : "s"}
            {newCount > 0 && <> · {newCount} new since your last visit</>}
          </p>
          {posts.length === 0 ? (
            !data.lastIngest ? (
              <EmptyState icon="radio" title="No posts collected yet">
                The collector that watches X, Reddit and Hacker News hasn&apos;t sent anything yet. Posts show up here a few minutes after it starts.
              </EmptyState>
            ) : (
              <EmptyState
                icon="search"
                title="No posts match these filters"
                actions={
                  <>
                    {onlyFit && !explorer && (
                      <button onClick={() => setOnlyFit(false)} className={btnSecondary}>
                        Show all posts
                      </button>
                    )}
                    {days !== "30" && (
                      <button onClick={() => setDays("30")} className={btnSecondary}>
                        Look back 30 days
                      </button>
                    )}
                  </>
                }
              >
                New hiring posts arrive through the day. Try a longer time range or include weaker matches.
              </EmptyState>
            )
          ) : (
            <div className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white px-4 sm:px-5">
              {posts.slice(0, limit).map((p) => (
                <PostCard key={p.id} post={p} isNew={isNew(p)} />
              ))}
            </div>
          )}
          {posts.length > limit && (
            <div className="text-center">
              <button onClick={() => setLimit(limit + PAGE)} className={btnSecondary}>
                Show more posts ({posts.length - limit} left)
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
