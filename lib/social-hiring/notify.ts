// Opt-in alerts for new live hiring posts.
//
// 1. queueAlerts(newIds): for each opted-in user, match the NEW posts against their profile and
//    insert one social_notifications row per (user, post, channel). The unique key means a post is
//    never queued twice for the same person.
// 2. sendPending(): claims pending rows (marking them sent first, so a crash or a second worker can't
//    double-send), groups them per user and sends ONE Telegram digest per user. At most one digest per
//    user every DIGEST_GAP_MINUTES; rows left behind go out with the next batch, or are skipped after a day.
import { query } from "@/lib/database";
import type { CandidateProfile } from "@/lib/types";
import { candidateSkillSet } from "@/lib/matching/skills";
import { alertWorthy, matchSocialPost, postsByIds } from "./store";

export interface AlertPrefs {
  enabled: boolean;
  minScore: number;
}

export const DEFAULT_ALERT_PREFS: AlertPrefs = { enabled: false, minScore: 65 };
const DIGEST_GAP_MINUTES = 15;
const MAX_ITEMS_PER_DIGEST = 5;

export function readPrefs(raw: unknown): AlertPrefs {
  const p = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const min = Number(p.minScore);
  return {
    enabled: p.enabled === true,
    minScore: Number.isFinite(min) ? Math.max(40, Math.min(100, Math.round(min))) : DEFAULT_ALERT_PREFS.minScore,
  };
}

export const telegramConfigured = () => !!process.env.TELEGRAM_BOT_TOKEN && !!process.env.TELEGRAM_BOT_USERNAME;

export async function queueAlerts(newPostIds: number[]): Promise<number> {
  if (!newPostIds.length || !telegramConfigured()) return 0;
  const [posts, users] = await Promise.all([
    postsByIds(newPostIds),
    query<{ id: number; profile: CandidateProfile; alert_prefs: unknown }>(
      `SELECT id, profile, alert_prefs FROM users
       WHERE telegram_chat_id IS NOT NULL AND (alert_prefs->>'enabled')::boolean IS TRUE
         AND COALESCE((profile->>'explorer')::boolean, false) = false`
    ),
  ]);
  const rows: { user_id: number; post_id: number; match_score: number }[] = [];
  for (const u of users) {
    const prefs = readPrefs(u.alert_prefs);
    const owned = candidateSkillSet(u.profile);
    for (const p of posts) {
      const m = matchSocialPost(p, u.profile, owned);
      if (alertWorthy(m, prefs.minScore)) rows.push({ user_id: u.id, post_id: p.id, match_score: m.match_score });
    }
  }
  if (!rows.length) return 0;
  const inserted = await query(
    `INSERT INTO social_notifications (user_id, post_id, channel, match_score)
     SELECT user_id, post_id, 'telegram', match_score FROM jsonb_to_recordset($1::jsonb) AS r(user_id INT, post_id INT, match_score INT)
     ON CONFLICT (user_id, post_id, channel) DO NOTHING RETURNING id`,
    [JSON.stringify(rows)]
  );
  return inserted.length;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const PLATFORM: Record<string, string> = { x: "X", reddit: "Reddit", hn: "Hacker News" };

export async function sendTelegram(chatId: string, html: string): Promise<{ ok: boolean; status: number; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return { ok: false, status: 0, error: "TELEGRAM_BOT_TOKEN not set" };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text: html, parse_mode: "HTML", link_preview_options: { is_disabled: true } }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return { ok: true, status: res.status };
    const body = (await res.json().catch(() => ({}))) as { description?: string };
    return { ok: false, status: res.status, error: body.description ?? `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, status: 0, error: (e as Error).message };
  }
}

interface Claimed {
  id: number;
  user_id: number;
  match_score: number;
  chat_id: string;
  job_title: string | null;
  hiring_entity: string | null;
  source_platform: string;
  community: string | null;
  location: string | null;
  original_post_url: string;
}

export function digestText(items: Claimed[], siteUrl: string | null): string {
  const lines = items.slice(0, MAX_ITEMS_PER_DIGEST).map((n) => {
    const where = n.source_platform === "reddit" && n.community ? `r/${n.community}` : PLATFORM[n.source_platform] ?? n.source_platform;
    const who = n.hiring_entity ? ` · ${esc(n.hiring_entity)}` : "";
    const loc = n.location ? ` · ${esc(n.location.slice(0, 40))}` : "";
    return `• <a href="${esc(n.original_post_url)}">${esc(n.job_title ?? "Hiring post")}</a>${who}${loc} <i>(${where}, ${n.match_score}% match)</i>`;
  });
  const more = items.length > MAX_ITEMS_PER_DIGEST ? `\n…and ${items.length - MAX_ITEMS_PER_DIGEST} more` : "";
  const link = siteUrl ? `\n\n<a href="${esc(siteUrl)}/live-hiring">Open Live hiring</a> · reply /stop to turn alerts off` : "\n\nReply /stop to turn alerts off";
  return `<b>${items.length} new hiring post${items.length === 1 ? "" : "s"} that fit you</b>\nSocial posts, not verified listings: check before you apply.\n\n${lines.join("\n")}${more}${link}`;
}

export async function sendPending(): Promise<{ sent: number; failed: number }> {
  if (!telegramConfigured()) return { sent: 0, failed: 0 };
  // Anything that waited a whole day is stale news.
  await query("UPDATE social_notifications SET status = 'skipped' WHERE status = 'pending' AND created_at < now() - interval '1 day'");
  const claimed = await query<Claimed>(
    `WITH picked AS (
       SELECT n.id FROM social_notifications n
       JOIN users u ON u.id = n.user_id
       WHERE n.status = 'pending' AND u.telegram_chat_id IS NOT NULL
         AND NOT EXISTS (SELECT 1 FROM social_notifications s WHERE s.user_id = n.user_id AND s.status = 'sent'
                         AND s.sent_at > now() - make_interval(mins => $1))
       ORDER BY n.created_at
       LIMIT 300
       FOR UPDATE OF n SKIP LOCKED
     ), upd AS (
       UPDATE social_notifications n SET status = 'sent', sent_at = now() FROM picked WHERE n.id = picked.id
       RETURNING n.id, n.user_id, n.post_id, n.match_score
     )
     SELECT upd.id, upd.user_id, upd.match_score, u.telegram_chat_id AS chat_id, p.job_title, p.hiring_entity, p.source_platform,
            p.community, p.location, p.original_post_url
     FROM upd JOIN users u ON u.id = upd.user_id JOIN social_hiring_posts p ON p.id = upd.post_id
     ORDER BY upd.user_id, upd.match_score DESC`,
    [DIGEST_GAP_MINUTES]
  );
  const byUser = new Map<number, Claimed[]>();
  for (const c of claimed) byUser.set(c.user_id, [...(byUser.get(c.user_id) ?? []), c]);

  const siteUrl = process.env.PUBLIC_SITE_URL?.replace(/\/$/, "") || null;
  let sent = 0;
  let failed = 0;
  for (const [userId, items] of byUser) {
    const res = await sendTelegram(items[0].chat_id, digestText(items, siteUrl));
    if (res.ok) {
      sent++;
      continue;
    }
    failed++;
    await query("UPDATE social_notifications SET status = 'failed', error = $2 WHERE id = ANY($1::int[])", [items.map((i) => i.id), (res.error ?? "").slice(0, 300)]);
    // 403 = the user blocked the bot or deleted the chat: stop trying.
    if (res.status === 403) {
      await query(
        `UPDATE users SET telegram_chat_id = NULL, alert_prefs = alert_prefs || '{"enabled": false}'::jsonb WHERE id = $1`,
        [userId]
      );
    }
  }
  return { sent, failed };
}
