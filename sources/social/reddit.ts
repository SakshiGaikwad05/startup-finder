// Reddit hiring posts, read from Reddit's listings.
// With REDDIT_CLIENT_ID + REDDIT_CLIENT_SECRET (a free app at reddit.com/prefs/apps) it uses the
// official app-only OAuth API; otherwise the public JSON listing, which Reddit blocks on many hosts.
// Reddit's robots.txt disallows generic crawlers, so API calls skip the robots check but keep the
// usual per-host delay. Like any job board, it only adds jobs to startups we already track.
import type { DiscoveryContext, JobResult, StartupResult, StartupSource } from "@/lib/types";
import { cachedJson, postForm } from "@/lib/http";
import { settings } from "@/config/settings";
import { normalizeName } from "@/lib/deduplication";
import { isJobTooOld } from "@/lib/jobs/age";
import { parseRemote } from "@/lib/jobs/location";
import { parseHiringPost } from "./hiring-post";

const USER_AGENT = "DailyStartupFinder/0.1 (personal job aggregator; reads public Reddit listings)";
const PUBLIC_LISTING = (sub: string, limit: number) =>
  `https://www.reddit.com/r/${encodeURIComponent(sub)}/new.json?limit=${limit}&raw_json=1`;
const OAUTH_LISTING = (sub: string, limit: number) =>
  `https://oauth.reddit.com/r/${encodeURIComponent(sub)}/new?limit=${limit}&raw_json=1`;

let token: { value: string; expiresAt: number } | null = null;

/**
 * App-only OAuth token when REDDIT_CLIENT_ID + REDDIT_CLIENT_SECRET are set (a free "script" app
 * at reddit.com/prefs/apps). Reddit blocks anonymous JSON from many hosts, so this is the reliable way.
 */
async function redditToken(): Promise<string | null> {
  const id = process.env.REDDIT_CLIENT_ID?.trim();
  const secret = process.env.REDDIT_CLIENT_SECRET?.trim();
  if (!id || !secret) return null;
  if (token && Date.now() < token.expiresAt) return token.value;
  const res = await postForm(
    "https://www.reddit.com/api/v1/access_token",
    { grant_type: "client_credentials" },
    { headers: { Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`, "User-Agent": USER_AGENT } }
  );
  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) return null;
  token = { value: json.access_token, expiresAt: Date.now() + Math.max(60, (json.expires_in ?? 3600) - 60) * 1000 };
  return token.value;
}

function listing(sub: string, limit: number, auth: string | null): Promise<RedditListing> {
  return auth
    ? cachedJson<RedditListing>(OAUTH_LISTING(sub, limit), settings.cacheHours.jobBoards, {
        skipRobots: true,
        headers: { Authorization: `Bearer ${auth}`, "User-Agent": USER_AGENT },
      })
    : cachedJson<RedditListing>(PUBLIC_LISTING(sub, limit), settings.cacheHours.jobBoards, {
        skipRobots: true,
        headers: { "User-Agent": USER_AGENT },
      });
}

export interface RedditPost {
  id: string;
  title: string;
  selftext?: string;
  created_utc: number;
  permalink: string;
  url?: string;
  is_self?: boolean;
  link_flair_text?: string | null;
  subreddit?: string;
  author?: string;
  over_18?: boolean;
}

interface RedditListing {
  data?: { children?: { kind: string; data: RedditPost }[] };
}

/** A Reddit post → our job plus the company it names, or null when it isn't a hiring post. */
export function redditJob(p: RedditPost, now = new Date()): { company: string; job: JobResult } | null {
  if (!p.id || !p.title || p.over_18) return null;
  const postedDate = p.created_utc ? new Date(p.created_utc * 1000).toISOString().slice(0, 10) : null;
  if (isJobTooOld(postedDate, now)) return null;
  const parsed = parseHiringPost({ title: p.title, body: p.selftext ?? "", flair: p.link_flair_text });
  if (!parsed) return null;
  const url = `https://www.reddit.com${p.permalink}`;
  const external = !p.is_self && p.url && !/reddit\.com/i.test(p.url) ? p.url : null;
  const { remote, scope } = parseRemote(parsed.location);
  return {
    company: parsed.company,
    job: {
      title: parsed.title,
      url,
      applyUrl: external,
      location: parsed.location,
      remote,
      remoteScope: scope,
      employmentType: parsed.employmentType,
      postedDate,
      minExperience: parsed.minExperience,
      salary: parsed.salary,
      skills: parsed.skills,
      description: (p.selftext ?? "").replace(/\s+/g, " ").trim().slice(0, 2500) || null,
      source: "reddit",
      sourceUrl: url,
    },
  };
}

export const redditSource: StartupSource = {
  id: "reddit",
  name: "Reddit hiring posts",
  disabledReason: () => null,

  async discover(ctx: DiscoveryContext): Promise<StartupResult[]> {
    const byCompany = new Map<string, StartupResult>();
    const seen = new Set<string>();
    let auth: string | null = null;
    try {
      auth = await redditToken();
    } catch (e) {
      ctx.log(`Reddit: OAuth token failed (${(e as Error).message}); trying the public listing.`);
    }
    let posts = 0;
    let kept = 0;
    for (const sub of settings.redditSubreddits) {
      let listingPage: RedditListing;
      try {
        listingPage = await listing(sub, settings.redditPostsPerSub, auth);
      } catch (e) {
        const hint = auth ? "" : " Set REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET (free app at reddit.com/prefs/apps).";
        ctx.log(`Reddit: r/${sub} failed (${(e as Error).message}).${hint}`);
        continue;
      }
      const children = listingPage.data?.children ?? [];
      posts += children.length;
      for (const child of children) {
        const p = child.data;
        if (!p || seen.has(p.id)) continue;
        seen.add(p.id);
        const out = redditJob(p);
        if (!out) continue;
        kept++;
        const key = normalizeName(out.company) || out.company.toLowerCase();
        if (!byCompany.has(key)) byCompany.set(key, { name: out.company, source: "reddit", sourceUrl: out.job.sourceUrl, jobs: [] });
        byCompany.get(key)!.jobs!.push(out.job);
      }
    }
    ctx.log(`Reddit: ${posts} posts read, ${kept} hiring posts with a company name, from ${byCompany.size} companies.`);
    return [...byCompany.values()];
  },
};
