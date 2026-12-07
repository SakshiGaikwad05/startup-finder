// POST /api/social-ingest — the ONLY way posts get in. Called by social_worker (never by browsers).
//
// Auth: header `x-ingest-secret` (or `x-cron-secret`) must equal SOCIAL_INGEST_SECRET (falls back to CRON_SECRET).
// Body: { items: RawPost[], results?: { [collector]: { status, count, error? } } }
// Each item: { source: "x"|"reddit"|"hn", external_id, url, title?, text, author?, community?, posted_at?,
//              application_url?, contact_info?, location?, company?, metadata? }
// Response: { received, accepted, inserted, duplicates, rejected: { reason: count } }
// Alerts for newly inserted posts are matched and sent after the response (next/server `after`).
import { after, NextResponse } from "next/server";
import { normalizeSocialPost, type NormalizedSocialPost, type RejectReason } from "@/lib/social-hiring/normalize";
import { insertPosts, recordIngestRun } from "@/lib/social-hiring/store";
import { queueAlerts, sendPending } from "@/lib/social-hiring/notify";
import { secretMatches } from "@/lib/secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ITEMS = 500;

export async function POST(req: Request) {
  const expected = process.env.SOCIAL_INGEST_SECRET || process.env.CRON_SECRET;
  if (!expected) return NextResponse.json({ error: "ingest disabled: set SOCIAL_INGEST_SECRET" }, { status: 503 });
  const given = req.headers.get("x-ingest-secret") ?? req.headers.get("x-cron-secret");
  if (!secretMatches(given, expected)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) return NextResponse.json({ error: "payload too large" }, { status: 413 });
  const raw = await req.text();
  if (raw.length > MAX_BYTES) return NextResponse.json({ error: "payload too large" }, { status: 413 });

  let body: { items?: unknown; results?: unknown };
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "invalid JSON" }, { status: 400 });
  }
  if (!Array.isArray(body.items)) return NextResponse.json({ error: "items must be an array" }, { status: 400 });
  if (body.items.length > MAX_ITEMS) return NextResponse.json({ error: `at most ${MAX_ITEMS} items per request` }, { status: 413 });

  const rejected: Partial<Record<RejectReason, number>> = {};
  const accepted: NormalizedSocialPost[] = [];
  const seen = new Set<string>();
  for (const item of body.items) {
    const r = normalizeSocialPost(item);
    if (!r.ok) {
      rejected[r.reason] = (rejected[r.reason] ?? 0) + 1;
      continue;
    }
    const key = `${r.post.source_platform}:${r.post.external_id}`;
    if (seen.has(key) || seen.has(r.post.dedupe_key)) continue;
    seen.add(key);
    seen.add(r.post.dedupe_key);
    accepted.push(r.post);
  }

  const results = body.results && typeof body.results === "object" ? body.results : {};
  const collectorErrors = Object.entries(results as Record<string, { status?: string; error?: string }>)
    .filter(([, v]) => v && v.status && v.status !== "ok")
    .map(([k, v]) => ({ collector: k, status: v.status, error: typeof v.error === "string" ? v.error.slice(0, 300) : null }));

  let newIds: number[];
  try {
    newIds = await insertPosts(accepted);
  } catch (e) {
    console.error("social-ingest: insert failed:", e);
    await recordIngestRun({ status: "failed", results, errors: [...collectorErrors, { error: "insert failed" }], inserted: 0 }).catch(() => {});
    return NextResponse.json({ error: "could not store posts" }, { status: 500 });
  }
  await recordIngestRun({ status: collectorErrors.length ? "partial" : "done", results, errors: collectorErrors, inserted: newIds.length });

  if (newIds.length) {
    after(async () => {
      try {
        const queued = await queueAlerts(newIds);
        if (queued) await sendPending();
      } catch (e) {
        console.error("social-ingest: alerts failed:", e);
      }
    });
  } else {
    // Still flush digests that were held back by the per-user gap.
    after(() => sendPending().catch((e) => console.error("social-ingest: send failed:", e)));
  }

  return NextResponse.json({
    received: body.items.length,
    accepted: accepted.length,
    inserted: newIds.length,
    duplicates: accepted.length - newIds.length,
    rejected,
  });
}
