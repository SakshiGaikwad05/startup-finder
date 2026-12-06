// X (Twitter) hiring posts, read with the cookies of a signed-in browser session.
// X has no free public search: the official API's recent search needs a paid plan, so this uses
// the same web GraphQL endpoint (SearchTimeline) that the site itself calls, with the public web
// bearer token plus your auth_token and ct0 cookies. Set X_AUTH_TOKEN and X_CT0 to enable it.
// X's robots.txt disallows generic crawlers, so this calls the endpoint with skipRobots; use it at
// your own discretion and keep the usual per-host delay.
// Like any job board, it only adds jobs to startups we already track (see fundedRecentlyEnough).
import fs from "node:fs";
import path from "node:path";
import type { CandidateProfile, DiscoveryContext, JobResult, StartupResult, StartupSource } from "@/lib/types";
import { cachedText } from "@/lib/http";
import { settings } from "@/config/settings";
import { normalizeName } from "@/lib/deduplication";
import { isJobTooOld } from "@/lib/jobs/age";
import { parseRemote } from "@/lib/jobs/location";
import { parseHiringPost } from "./hiring-post";

/** The bearer token the X web app sends; not a secret and not tied to an account. */
const PUBLIC_BEARER =
  "AAAAAAAAAAAAAAAAAAAAANRILgAAAAAAnNwIzUejRCOuH5E6I8xnZz4puTs%3D1Zv7ttfk8LF81IUq16cHjhLTvJu4FA33AGWWjCpTnA";

/** Known SearchTimeline query id (rotates when X ships a new web build). Override with X_SEARCH_QUERY_ID. */
const DEFAULT_SEARCH_QUERY_ID = "vLHjqbDv7TPFMBkIIO1nOA";

/** Feature flags the web client sends with SearchTimeline (from twscrape's GQL_FEATURES). */
const GQL_FEATURES: Record<string, boolean> = {
  articles_preview_enabled: true,
  c9s_tweet_anatomy_moderator_badge_enabled: true,
  communities_web_enable_tweet_community_results_fetch: true,
  creator_subscriptions_quote_tweet_preview_enabled: false,
  creator_subscriptions_tweet_preview_api_enabled: true,
  freedom_of_speech_not_reach_fetch_enabled: true,
  graphql_is_translatable_rweb_tweet_is_translatable_enabled: true,
  longform_notetweets_consumption_enabled: true,
  longform_notetweets_inline_media_enabled: true,
  longform_notetweets_rich_text_read_enabled: true,
  responsive_web_edit_tweet_api_enabled: true,
  responsive_web_enhance_cards_enabled: false,
  responsive_web_graphql_exclude_directive_enabled: true,
  responsive_web_graphql_skip_user_profile_image_extensions_enabled: false,
  responsive_web_grok_community_note_auto_translation_is_enabled: false,
  responsive_web_graphql_timeline_navigation_enabled: true,
  responsive_web_grok_imagine_annotation_enabled: false,
  responsive_web_media_download_video_enabled: false,
  responsive_web_profile_redirect_enabled: true,
  responsive_web_twitter_article_tweet_consumption_enabled: true,
  rweb_tipjar_consumption_enabled: true,
  rweb_video_timestamps_enabled: true,
  standardized_nudges_misinfo: true,
  tweet_awards_web_tipping_enabled: false,
  tweet_with_visibility_results_prefer_gql_limited_actions_policy_enabled: true,
  tweet_with_visibility_results_prefer_gql_media_interstitial_enabled: false,
  tweetypie_unmention_optimization_enabled: true,
  verified_phone_label_enabled: false,
  view_counts_everywhere_api_enabled: true,
  responsive_web_grok_analyze_button_fetch_trends_enabled: false,
  premium_content_api_read_enabled: false,
  profile_label_improvements_pcf_label_in_post_enabled: false,
  responsive_web_grok_share_attachment_enabled: false,
  responsive_web_grok_analyze_post_followups_enabled: false,
  responsive_web_grok_image_annotation_enabled: false,
  responsive_web_grok_analysis_button_from_backend: false,
  responsive_web_jetfuel_frame: false,
  rweb_video_screen_enabled: true,
  responsive_web_grok_show_grok_translated_post: true,
};

const QUERY_ID_CACHE = path.join(process.cwd(), ".cache", "x-search-query-id.json");
const QUERY_ID_MAX_AGE_HOURS = 24;

export interface XConfig {
  authToken: string;
  ct0: string;
  queryId?: string;
}

export function xConfig(): XConfig | null {
  const authToken = process.env.X_AUTH_TOKEN?.trim();
  const ct0 = process.env.X_CT0?.trim();
  if (!authToken || !ct0) return null;
  return { authToken, ct0, queryId: process.env.X_SEARCH_QUERY_ID?.trim() || undefined };
}

function apiHeaders(cfg: XConfig, referer?: string): Record<string, string> {
  return {
    authorization: `Bearer ${PUBLIC_BEARER}`,
    "x-csrf-token": cfg.ct0,
    cookie: `auth_token=${cfg.authToken}; ct0=${cfg.ct0}`,
    "x-twitter-active-user": "yes",
    "x-twitter-client-language": "en",
    accept: "application/json",
    referer: referer ?? "https://x.com/",
  };
}

/** SearchTimeline query id: env override → 24h disk cache → a best-effort scan of the web bundles. */
async function searchQueryId(cfg: XConfig, log: (m: string) => void): Promise<string> {
  if (cfg.queryId) return cfg.queryId;
  try {
    const cached = JSON.parse(fs.readFileSync(QUERY_ID_CACHE, "utf8")) as { id?: string; at?: number };
    if (cached.id && Date.now() - (cached.at ?? 0) < QUERY_ID_MAX_AGE_HOURS * 3600_000) return cached.id;
  } catch {}
  const found = await discoverQueryId(cfg).catch((e) => {
    log(`X: could not read the current query id (${(e as Error).message}); using the built-in one.`);
    return null;
  });
  const id = found ?? DEFAULT_SEARCH_QUERY_ID;
  try {
    fs.mkdirSync(path.dirname(QUERY_ID_CACHE), { recursive: true });
    fs.writeFileSync(QUERY_ID_CACHE, JSON.stringify({ id, at: Date.now() }));
  } catch {}
  return id;
}

async function discoverQueryId(cfg: XConfig): Promise<string | null> {
  const pageHeaders = {
    cookie: `auth_token=${cfg.authToken}; ct0=${cfg.ct0}`,
    "x-csrf-token": cfg.ct0,
    accept: "text/html,application/xhtml+xml",
  };
  const html = await cachedText("https://x.com/i/embed", QUERY_ID_MAX_AGE_HOURS, { skipRobots: true, headers: pageHeaders });
  const queue = [...html.matchAll(/<script[^>]+src="([^"]+\.js[^"]*)"/g)].map((m) => m[1]).slice(0, 25);
  const seen = new Set<string>();
  let fetched = 0;
  const pairRe = [
    /queryId:[`"]([^`"]+)[`"]\s*,\s*operationName:[`"]([^`"]+)[`"]/g,
    /operationName:[`"]([^`"]+)[`"]\s*,\s*queryId:[`"]([^`"]+)[`"]/g,
  ] as const;
  while (queue.length && fetched < 12) {
    const url = queue.shift()!;
    if (seen.has(url)) continue;
    seen.add(url);
    const js = await cachedText(url, QUERY_ID_MAX_AGE_HOURS, { skipRobots: true });
    fetched++;
    for (const [i, re] of pairRe.entries()) {
      for (const m of js.matchAll(re)) {
        const [id, name] = i === 0 ? [m[1], m[2]] : [m[2], m[1]];
        if (name === "SearchTimeline") return id;
      }
    }
    for (const m of js.matchAll(/(?:from|import)\s*\(?\s*[`"](\.{1,2}\/[^`"]+?\.js)[`"]/g)) {
      try {
        queue.push(new URL(m[1], url).href);
      } catch {}
    }
  }
  return null;
}

export interface XUser {
  screen_name?: string;
  name?: string;
}
export interface XTweet {
  id: string;
  text: string;
  createdAt: string | null;
  user: XUser;
  applyUrl: string | null;
}

function unwrapTweet(result: any): any | null {
  if (!result) return null;
  if (result.__typename === "TweetWithVisibilityResults") return result.tweet ?? null;
  if (result.__typename === "TweetTombstone" || result.tombstone) return null;
  return result;
}

/** Pulls tweets out of a SearchTimeline response, tolerating X's field moves. */
export function tweetsFromSearch(data: any): XTweet[] {
  const instructions = data?.search_by_raw_query?.search_timeline?.timeline?.instructions ?? [];
  const results: any[] = [];
  for (const ins of instructions) {
    for (const entry of ins?.entries ?? []) {
      const itemContents = [
        entry?.content?.itemContent,
        entry?.content,
        ...(entry?.content?.items ?? []).map((i: any) => i?.item?.itemContent),
      ];
      for (const ic of itemContents) {
        const t = unwrapTweet(ic?.tweet_results?.result);
        if (t) results.push(t);
      }
    }
  }
  const out: XTweet[] = [];
  const seen = new Set<string>();
  for (const t of results) {
    const legacy = t.legacy ?? {};
    const id: string | undefined = t.rest_id ?? legacy.id_str;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const note = t.note_tweet?.note_tweet_results?.result?.text;
    const text: string = note ?? legacy.full_text ?? t.full_text ?? "";
    const user: XUser = {
      screen_name: t.core?.user_results?.result?.core?.screen_name ?? t.core?.user_results?.result?.legacy?.screen_name ?? t.user?.screen_name,
      name: t.core?.user_results?.result?.core?.name ?? t.core?.user_results?.result?.legacy?.name ?? t.user?.name,
    };
    const urls: string[] = (legacy.entities?.urls ?? [])
      .map((u: any) => u?.expanded_url)
      .filter((u: unknown): u is string => typeof u === "string" && !/(^https?:\/\/)?(www\.)?(x|twitter)\.com\//i.test(u));
    out.push({ id, text, createdAt: legacy.created_at ?? null, user, applyUrl: urls[0] ?? null });
  }
  return out;
}

/** A tweet → our job plus the company it names, or null when it isn't a hiring post. */
export function xJob(t: XTweet, now = new Date()): { company: string; job: JobResult } | null {
  const postedDate = t.createdAt && !isNaN(new Date(t.createdAt).getTime()) ? new Date(t.createdAt).toISOString().slice(0, 10) : null;
  if (isJobTooOld(postedDate, now)) return null;
  const text = t.text.replace(/https?:\/\/\S+/g, " ").trim();
  const parsed = parseHiringPost({ title: text.split(/\n/)[0] ?? text, body: text, fallbackCompany: t.user.name ?? null });
  if (!parsed) return null;
  const url = `https://x.com/${t.user.screen_name ?? "i"}/status/${t.id}`;
  const { remote, scope } = parseRemote(parsed.location);
  return {
    company: parsed.company,
    job: {
      title: parsed.title,
      url,
      applyUrl: t.applyUrl,
      location: parsed.location,
      remote,
      remoteScope: scope,
      employmentType: parsed.employmentType,
      postedDate,
      minExperience: parsed.minExperience,
      salary: parsed.salary,
      skills: parsed.skills,
      description: text.slice(0, 2500) || null,
      source: "x",
      sourceUrl: url,
    },
  };
}

/** Search phrases: the candidate's target roles, each with hiring + remote/India hints. */
export function xQueries(profile: CandidateProfile, max = settings.xSearches): string[] {
  const roles = [...new Set([...profile.target_roles, ...(profile.skills ?? []).slice(0, 2)])].filter(Boolean);
  const list = roles.length ? roles.slice(0, max) : ["software engineer"];
  return list.map((r) => `("hiring" OR "we're hiring") "${r}" (remote OR india) -filter:replies lang:en`);
}

async function searchTweets(q: string, cfg: XConfig, queryId: string): Promise<XTweet[]> {
  const variables = { rawQuery: q, count: 20, product: "Latest", querySource: "typed_query" };
  const params = new URLSearchParams({
    variables: JSON.stringify(variables),
    features: JSON.stringify(GQL_FEATURES),
    fieldToggles: JSON.stringify({ withArticleRichContentState: false }),
  });
  const url = `https://x.com/i/api/graphql/${queryId}/SearchTimeline?${params.toString()}`;
  const body = await cachedText(url, settings.cacheHours.jobBoards, {
    skipRobots: true,
    headers: apiHeaders(cfg, `https://x.com/search?q=${encodeURIComponent(q)}&f=live`),
  });
  let json: any;
  try {
    json = JSON.parse(body);
  } catch {
    throw new Error("X returned a non-JSON response (cookies expired?)");
  }
  if (json.errors?.length) throw new Error(json.errors.map((e: any) => e.message).join("; "));
  return tweetsFromSearch(json.data);
}

export const xSource: StartupSource = {
  id: "x",
  name: "X (Twitter) hiring posts",
  disabledReason: () => (xConfig() ? null : "set X_AUTH_TOKEN and X_CT0 (cookies from a signed-in browser)"),

  async discover(ctx: DiscoveryContext): Promise<StartupResult[]> {
    const cfg = xConfig();
    if (!cfg) return [];
    const queryId = await searchQueryId(cfg, ctx.log);
    const byCompany = new Map<string, StartupResult>();
    let tweets = 0;
    let kept = 0;
    for (const q of xQueries(ctx.profile)) {
      let found: XTweet[];
      try {
        found = await searchTweets(q, cfg, queryId);
      } catch (e) {
        ctx.log(`X: search "${q}" failed (${(e as Error).message})`);
        continue;
      }
      tweets += found.length;
      for (const t of found) {
        const out = xJob(t);
        if (!out) continue;
        kept++;
        const key = normalizeName(out.company) || out.company.toLowerCase();
        if (!byCompany.has(key)) byCompany.set(key, { name: out.company, source: "x", sourceUrl: out.job.sourceUrl, jobs: [] });
        byCompany.get(key)!.jobs!.push(out.job);
      }
    }
    ctx.log(`X: ${tweets} tweets read, ${kept} hiring posts with a company name, from ${byCompany.size} companies.`);
    return [...byCompany.values()];
  },
};
