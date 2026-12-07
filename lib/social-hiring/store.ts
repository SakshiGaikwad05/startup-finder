// Storage for live hiring posts. Only POST /api/social-ingest writes here.
import { query } from "@/lib/database";
import type { CandidateProfile, JobMatch } from "@/lib/types";
import { matchJob } from "@/lib/matching";
import { candidateSkillSet } from "@/lib/matching/skills";
import type { NormalizedSocialPost, SocialPlatform } from "./normalize";

export interface SocialPostRow {
  id: number;
  source_platform: SocialPlatform;
  external_id: string | null;
  original_post_url: string;
  post_content: string;
  job_title: string | null;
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
  discovered_at: string;
  hiring_score: number;
  flags: string[];
}

export const POST_COLS = `id, source_platform, external_id, original_post_url, post_content, job_title, hiring_entity, author,
  community, location, remote_scope, location_tags, work_mode, application_url, contact_info, original_posted_at,
  discovered_at, hiring_score, flags`;

/** Inserts new posts; returns the ids of rows that were actually new (duplicates are skipped by the unique keys). */
export async function insertPosts(posts: NormalizedSocialPost[]): Promise<number[]> {
  if (!posts.length) return [];
  // One statement for the whole batch. ON CONFLICT DO NOTHING (no target) covers all three unique keys:
  // (source_platform, external_id), original_post_url and dedupe_key.
  const rows = await query<{ id: number }>(
    `INSERT INTO social_hiring_posts (source_platform, external_id, original_post_url, post_content, job_title, hiring_entity,
       author, community, location, remote_scope, location_tags, work_mode, application_url, contact_info,
       original_posted_at, hiring_score, flags, dedupe_key, metadata)
     SELECT source_platform, external_id, original_post_url, post_content, job_title, hiring_entity,
       author, community, location, remote_scope, location_tags, work_mode, application_url, contact_info,
       original_posted_at, hiring_score, flags, dedupe_key, metadata
     FROM jsonb_to_recordset($1::jsonb) AS p(
       source_platform TEXT, external_id TEXT, original_post_url TEXT, post_content TEXT, job_title TEXT, hiring_entity TEXT,
       author TEXT, community TEXT, location TEXT, remote_scope TEXT, location_tags TEXT[], work_mode TEXT, application_url TEXT,
       contact_info TEXT, original_posted_at TIMESTAMPTZ, hiring_score INT, flags TEXT[], dedupe_key TEXT, metadata JSONB)
     ON CONFLICT DO NOTHING
     RETURNING id`,
    [JSON.stringify(posts)]
  );
  return rows.map((r) => r.id);
}

export async function recordIngestRun(run: { status: "done" | "partial" | "failed"; results: unknown; errors: unknown[]; inserted: number }) {
  await query("INSERT INTO social_ingestion_runs (status, results, errors, inserted) VALUES ($1, $2, $3, $4)", [
    run.status,
    JSON.stringify(run.results ?? {}),
    JSON.stringify(run.errors.slice(0, 50)),
    run.inserted,
  ]);
}

export async function recentPosts(opts: { days: number; platform?: SocialPlatform | null; limit?: number }): Promise<SocialPostRow[]> {
  return query<SocialPostRow>(
    `SELECT ${POST_COLS} FROM social_hiring_posts
     WHERE COALESCE(original_posted_at, discovered_at) >= now() - make_interval(days => $1)
       AND ($2::text IS NULL OR source_platform = $2)
     ORDER BY COALESCE(original_posted_at, discovered_at) DESC
     LIMIT $3`,
    [opts.days, opts.platform ?? null, opts.limit ?? 300]
  );
}

export async function postsByIds(ids: number[]): Promise<SocialPostRow[]> {
  if (!ids.length) return [];
  return query<SocialPostRow>(`SELECT ${POST_COLS} FROM social_hiring_posts WHERE id = ANY($1::int[])`, [ids]);
}

/** Same scoring as job-board jobs. Social posts state no experience requirement, so that part is "unknown" unless the text says. */
export function matchSocialPost(post: SocialPostRow, profile: CandidateProfile, owned = candidateSkillSet(profile)): JobMatch {
  return matchJob(
    {
      job_title: post.job_title ?? "",
      skills: [],
      description: post.post_content,
      min_experience: null,
      location: post.location,
      remote_scope: post.remote_scope,
      location_tags: post.location_tags ?? [],
    },
    profile,
    owned
  );
}

/** Would this match be worth an alert? Strong/potential, at least minScore, and a location the user can take. */
export function alertWorthy(m: JobMatch, minScore: number): boolean {
  return (m.relevance === "strong" || m.relevance === "potential") && m.match_score >= minScore && m.location_match.level !== "none";
}
