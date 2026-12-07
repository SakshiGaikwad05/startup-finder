// Turns a raw post from the social worker (X / Reddit / Hacker News) into a stored hiring post, or
// rejects it with a reason. Everything here is deterministic: keywords + light heuristics, no LLM.
//
// A post is kept only when it (1) names a tech role, (2) reads like someone hiring, not someone
// looking for work, and (3) doesn't look like spam. Kept posts can still carry flags ("unpaid", …)
// that the UI shows as warnings.
import { createHash } from "node:crypto";
import { locationTags, parseRemote } from "@/lib/jobs/location";

export type SocialPlatform = "x" | "reddit" | "hn";

export interface NormalizedSocialPost {
  source_platform: SocialPlatform;
  external_id: string;
  original_post_url: string;
  post_content: string;
  job_title: string;
  hiring_entity: string | null;
  author: string | null;
  community: string | null;
  location: string | null;
  remote_scope: string | null;
  location_tags: string[];
  work_mode: string | null;
  application_url: string | null;
  contact_info: string | null;
  original_posted_at: string | null;
  hiring_score: number;
  flags: string[];
  dedupe_key: string;
  metadata: Record<string, unknown>;
}

export type RejectReason =
  | "bad_shape"
  | "bad_source"
  | "bad_url"
  | "no_id"
  | "empty"
  | "too_old"
  | "no_tech_role"
  | "job_seeker"
  | "spam"
  | "not_hiring";

export type NormalizeResult = { ok: true; post: NormalizedSocialPost } | { ok: false; reason: RejectReason };

/** Posts older than this are dropped (the worker may page back further than we want). */
export const MAX_POST_AGE_DAYS = 30;

// ---------- patterns ----------

/** A tech role somewhere in the post. The match becomes the job title when the post has none. */
const ROLE_PATTERN =
  /\b(?:(?:senior|sr\.?|junior|jr\.?|entry[- ]level|graduate|founding|lead|staff|principal|intern(?:ship)?)\s+)?(?:software|full[- ]?stack|backend|back[- ]end|frontend|front[- ]end|python|golang|go|rust|java|javascript|typescript|react(?: native)?|node(?:\.js)?|next\.js|ai|ml|ai\s*[/&-]?\s*ml|llm|gen\s?ai|machine learning|data|analytics|mobile|android|ios|flutter|devops|cloud|platform|infrastructure|site reliability|security|qa|test automation|web|product|founding|solutions|forward[- ]deployed)\s+(?:developer|engineer|programmer|intern|internship|scientist|analyst)s?(?:\s+intern(?:ship)?\b)?\b|\b(?:sde|swe|sre|sdet)(?:[- ]?(?:i{1,3}|[1-3]|intern))?\b|\bdeveloper intern(?:ship)?\b|\bengineering intern(?:ship)?\b/i;

/** Clear "we are hiring" signals (each +3). */
const STRONG_HIRING =
  /\[\s*hiring\s*\]|\bwe(?:'re| are| r)\s+hiring\b|\b(?:is|are|now)\s+hiring\b|\bhiring\s+(?:a|an|for|our|\d+|multiple|several|junior|senior|interns?)\b|\bjoin (?:our|my) (?:team|startup)\b|\bopen (?:role|position)s?\b|\bjob opening\b|\bwe(?:'re| are) looking for (?:a|an|\d+)\b|\bapply (?:here|now|at|via|through)\b|\bsend (?:me |us )?(?:your )?(?:resume|cv)\b|\bdm (?:me |us )?(?:your )?(?:resume|cv|portfolio)\b|\bcareers? page\b/i;

/** Softer signals (each +1). */
const WEAK_HIRING = /\blooking for (?:a|an)\b|\bseeking (?:a|an)\b|\bvacanc(?:y|ies)\b|\bposition\b|\binternship\b|\bopportunity\b|\bcompensation\b|\bsalary\b|\bstipend\b|\b(?:ctc|lpa)\b|\$\s?\d/i;

/** People offering themselves, not jobs. r/forhire's "[For Hire]" is the classic one. */
const JOB_SEEKER =
  /\[\s*for\s*hire\s*\]|\bhire me\b|\bopen to work\b|\b#opentowork\b|\bavailable for (?:hire|work|freelance|new (?:projects|opportunities))\b|\bi(?:'m| am) (?:a|an) [\w\s/-]{0,40}(?:looking for|seeking) (?:a |an |new )?(?:job|role|position|work|opportunit|internship)|\b(?:i(?:'m| am)|currently) (?:looking|searching) for (?:a |an |my first |new )?(?:job|role|position|work|opportunit|internship)\b|\bseeking (?:a |an |new )?(?:job|role|position|internship|opportunit)\b|\bmy (?:portfolio|resume|cv) (?:is|here)\b|\bplease refer me\b|\breferral (?:needed|request)\b|\bneed a referral\b/i;

/** Hard spam: rejected whatever else the post says. */
const SPAM =
  /\b(?:airdrop|presale|memecoin|pump|forex signals?|binary options|onlyfans|casino|betting tips|crypto signals?)\b|\bearn \$?\d[\d,]*\s*(?:per|a|\/)\s*(?:day|hour|week)\b|\bmake money (?:online|fast|from home)\b|\bwork from home and earn\b|\bno experience (?:needed|required)[^.]{0,40}\$\d|\bpaid surveys?\b|\bdata entry\b.{0,40}\bfrom home\b|\btelegram\.me\/joinchat|\bt\.me\/\+/i;

/** Allowed but flagged in the UI. */
const FLAGS: [string, RegExp][] = [
  ["unpaid", /\bunpaid\b|\bno pay\b|\bvolunteer (?:role|position|basis)\b|\bfor exposure\b/i],
  ["equity_only", /\bequity[- ]only\b|\bonly equity\b|\bsweat equity\b|\bno salary\b/i],
  ["commission_only", /\bcommission[- ]only\b|\brev(?:enue)?[- ]share only\b/i],
];

const LOCATION_LABEL = /\b(?:location|based in|located in|office in|onsite in|on-site in)\s*[:\-–]?\s*([^\n|;.]{2,60})/i;
const REMOTE_CLAUSE = /\b(remote(?:\s*\([^)]{1,40}\)|[\s,-]+(?:india|worldwide|global|anywhere|us|usa|europe|eu|uk|apac|asia)(?:[\s,]+only)?)?|work from home|wfh)\b/i;
const CITY_HINT =
  /\b(pune|mumbai|bombay|bengaluru|bangalore|hyderabad|delhi|gurugram|gurgaon|noida|chennai|kolkata|ahmedabad|india|san francisco|new york|nyc|london|berlin|singapore|toronto|remote)\b/i;

const MODE = (text: string): string | null =>
  /\bhybrid\b/i.test(text) ? "Hybrid" : /\bremote\b|\bwfh\b|work from home/i.test(text) ? "Remote" : /\bon[- ]?site\b|\bin[- ]office\b/i.test(text) ? "Onsite" : null;

// ---------- helpers ----------

/** HN and some feeds send HTML; decode the entities we meet and drop tags. */
export function htmlToText(value: string): string {
  return value
    .replace(/<p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<a [^>]*href="([^"]+)"[^>]*>[\s\S]*?<\/a>/gi, " $1 ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function cleanText(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  // eslint-disable-next-line no-control-regex
  const text = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, max);
  return text || null;
}

function sourcePlatform(value: unknown): SocialPlatform | null {
  if (value === "x" || value === "x_twitter" || value === "twitter") return "x";
  if (value === "hn" || value === "hackernews") return "hn";
  if (typeof value === "string" && value.startsWith("reddit")) return "reddit";
  return null;
}

function validPostUrl(value: unknown, platform: SocialPlatform): URL | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    if (platform === "reddit") {
      return /^([a-z0-9-]+\.)?reddit\.com$/.test(host) && /\/r\/[^/]+\/comments\/[^/]+/i.test(url.pathname) ? url : null;
    }
    if (platform === "hn") {
      return host === "news.ycombinator.com" && url.pathname === "/item" && /^\d+$/.test(url.searchParams.get("id") ?? "") ? url : null;
    }
    return /^(?:www\.|mobile\.)?(?:x\.com|twitter\.com)$/.test(host) && /\/[^/]+\/status\/\d+/i.test(url.pathname) ? url : null;
  } catch {
    return null;
  }
}

/** The id the platform gives the post; read from the URL when the worker didn't send one. */
function externalId(value: unknown, platform: SocialPlatform, url: URL): string | null {
  const given = cleanText(value, 64);
  if (given && /^[A-Za-z0-9_]+$/.test(given)) return given;
  if (platform === "x") return url.pathname.match(/\/status\/(\d+)/)?.[1] ?? null;
  if (platform === "hn") return url.searchParams.get("id");
  return url.pathname.match(/\/comments\/([a-z0-9]+)/i)?.[1] ?? null;
}

function safeHttpUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function postedDate(value: unknown): Date | null {
  let date: Date | null = null;
  if (typeof value === "number" && Number.isFinite(value)) date = new Date(value < 10_000_000_000 ? value * 1000 : value);
  else if (typeof value === "string" && value.trim()) date = new Date(/^\d+(\.\d+)?$/.test(value.trim()) ? Number(value) * 1000 : value);
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function normalizedContent(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/https?:\/\/\S+/g, " ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** HN "Who is hiring" convention: "Company | Role | Location | REMOTE | Salary". */
function hnHeader(content: string) {
  const first = content.split("\n")[0];
  const parts = first.split("|").map((p) => p.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  return {
    company: parts[0].slice(0, 120),
    role: parts.find((p, i) => i > 0 && ROLE_PATTERN.test(p)) ?? null,
    // "Bengaluru, India", "Los Angeles, CA", "REMOTE (US)", "Hybrid": city names, US-state style ", XX", or a work mode.
    location:
      parts
        .filter((p, i) => i > 0 && !ROLE_PATTERN.test(p) && (CITY_HINT.test(p) || /,\s*[A-Z]{2}\b/.test(p) || /\b(?:remote|onsite|on-site|hybrid)\b/i.test(p)))
        .slice(0, 3)
        .join(" / ")
        .slice(0, 120) || null,
  };
}

const CITY_ONLY = new RegExp(CITY_HINT.source.replace("|remote", ""), "i");

function guessLocation(content: string): string | null {
  // "Location: Pune", else a known city mentioned anywhere ("…intern in Pune").
  const labelled = content.match(LOCATION_LABEL)?.[1]?.trim() ?? content.match(CITY_ONLY)?.[0];
  // The most specific remote clause wins: "Remote worldwide" over a bare "remote" earlier in the title.
  const remote = [...content.matchAll(new RegExp(REMOTE_CLAUSE.source, "gi"))].map((m) => m[0].trim()).sort((a, b) => b.length - a.length)[0];
  if (labelled && remote && !/remote/i.test(labelled)) return `${labelled} / ${remote}`.slice(0, 120);
  return (labelled ?? remote ?? null)?.slice(0, 120) ?? null;
}

/** +3 per strong signal kind, +1 per weak one; HN hiring threads and r/forhire "[Hiring]" are hiring by definition. */
export function hiringScore(text: string, platform: SocialPlatform, community: string | null): number {
  let score = 0;
  if (STRONG_HIRING.test(text)) score += 3;
  if ((text.match(new RegExp(STRONG_HIRING.source, "gi")) ?? []).length > 1) score += 1;
  if (WEAK_HIRING.test(text)) score += 1;
  if (platform === "hn" && community === "whoishiring") score += 3;
  if (/https?:\/\/\S*(?:greenhouse\.io|lever\.co|ashbyhq\.com|workable\.com|wellfound\.com|ycombinator\.com\/companies|\/careers|\/jobs)/i.test(text)) score += 1;
  return score;
}

// ---------- main ----------

export function normalizeSocialPost(raw: unknown, now = Date.now()): NormalizeResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, reason: "bad_shape" };
  const value = raw as Record<string, unknown>;
  const platform = sourcePlatform(value.source);
  if (!platform) return { ok: false, reason: "bad_source" };
  const url = validPostUrl(value.url, platform);
  if (!url) return { ok: false, reason: "bad_url" };
  const id = externalId(value.external_id, platform, url);
  if (!id) return { ok: false, reason: "no_id" };

  const rawBody = cleanText(value.text, 12000) ?? cleanText(value.description, 12000);
  const rawTitle = cleanText(value.title, 500);
  const body = rawBody ? htmlToText(rawBody).slice(0, 5000) : null;
  const title = rawTitle ? htmlToText(rawTitle) : null;
  // X posts have no separate title; the worker may send the start of the text as one.
  const content = body ?? title;
  if (!content) return { ok: false, reason: "empty" };

  const posted = postedDate(value.posted_at);
  if (posted && now - posted.getTime() > MAX_POST_AGE_DAYS * 86_400_000) return { ok: false, reason: "too_old" };

  const community = cleanText(value.community, 80) ?? (platform === "x" ? "x" : null);
  const full = title && body && !body.startsWith(title.slice(0, 40)) ? `${title}\n${body}` : content;

  if (SPAM.test(full)) return { ok: false, reason: "spam" };
  // "[Hiring]" in a title wins over seeker-ish phrases in the body ("looking for a job-ready dev").
  const taggedHiring = /\[\s*hiring\s*\]/i.test(title ?? full.slice(0, 120));
  if (!taggedHiring && JOB_SEEKER.test(full)) return { ok: false, reason: "job_seeker" };

  const hn = platform === "hn" ? hnHeader(content) : null;
  const role = hn?.role?.match(ROLE_PATTERN)?.[0] ?? full.match(ROLE_PATTERN)?.[0];
  if (!role) return { ok: false, reason: "no_tech_role" };

  const score = hiringScore(full, platform, community) + (taggedHiring ? 3 : 0);
  if (score < 3) return { ok: false, reason: "not_hiring" };

  const titleGiven = cleanText(value.job_title, 120);
  const jobTitle = (titleGiven && full.toLowerCase().includes(titleGiven.toLowerCase()) ? titleGiven : role).replace(/\s+/g, " ").trim();

  const author = cleanText(value.author, 80);
  const location = cleanText(value.location, 200) ?? hn?.location ?? guessLocation(full);
  const { remote, scope } = parseRemote(location);
  const tags = location ? locationTags(location, remote, scope) : [];
  const flags = FLAGS.filter(([, re]) => re.test(full)).map(([f]) => f);

  const metadataIn = value.metadata && typeof value.metadata === "object" && !Array.isArray(value.metadata) ? (value.metadata as Record<string, unknown>) : {};
  const metadata: Record<string, unknown> = {
    tags: Array.isArray(value.tags) ? value.tags.filter((t): t is string => typeof t === "string").slice(0, 20) : [],
    role_extracted_from_post: !titleGiven,
  };
  for (const k of ["score", "flair", "likes", "retweets", "parent_id"]) {
    const v = metadataIn[k];
    if (typeof v === "number" || (typeof v === "string" && v.length < 200)) metadata[k] = v;
  }

  return {
    ok: true,
    post: {
      source_platform: platform,
      external_id: id,
      original_post_url: url.toString(),
      post_content: content,
      job_title: jobTitle.slice(0, 120),
      hiring_entity: cleanText(value.company, 200) ?? hn?.company ?? (author ? (platform === "x" ? `@${author}` : platform === "reddit" ? `u/${author}` : author) : null),
      author,
      community,
      location,
      remote_scope: scope,
      location_tags: tags,
      work_mode: cleanText(value.work_mode, 40) ?? MODE(full),
      application_url: safeHttpUrl(value.application_url),
      contact_info: cleanText(value.contact_info, 250),
      original_posted_at: posted?.toISOString() ?? null,
      hiring_score: score,
      flags,
      // Same author posting the same text in several places = one post. Links are ignored (t.co etc. differ).
      dedupe_key: createHash("sha256").update(`${(author ?? "").toLowerCase()}\n${normalizedContent(content)}`).digest("hex"),
      metadata,
    },
  };
}
