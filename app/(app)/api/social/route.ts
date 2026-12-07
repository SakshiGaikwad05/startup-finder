// GET /api/social?platform=x|reddit|hn&days=7 — live hiring posts, scored for the signed-in user.
// Also returns the previous "seen" time (for the New badge) and then moves it to now.
import { NextResponse } from "next/server";
import { query } from "@/lib/database";
import { currentUser } from "@/lib/users";
import { rateLimit } from "@/lib/rate-limit";
import { matchSocialPost, recentPosts } from "@/lib/social-hiring/store";
import { candidateSkillSet } from "@/lib/matching/skills";
import { readPrefs, telegramConfigured } from "@/lib/social-hiring/notify";
import type { SocialPlatform } from "@/lib/social-hiring/normalize";

export const dynamic = "force-dynamic";

const PLATFORMS: SocialPlatform[] = ["x", "reddit", "hn"];

export async function GET(req: Request) {
  const limited = rateLimit(req, "read");
  if (limited) return limited;
  try {
    const user = await currentUser();
    if (!user) return NextResponse.json({ error: "no_profile" }, { status: 401 });
    const params = new URL(req.url).searchParams;
    const platform = PLATFORMS.find((p) => p === params.get("platform")) ?? null;
    const days = Math.max(1, Math.min(30, Number(params.get("days")) || 7));

    const [posts, [lastRun], [extra]] = await Promise.all([
      recentPosts({ days, platform, limit: 400 }),
      query<{ started_at: string; status: string; results: Record<string, unknown> }>(
        "SELECT started_at, status, results FROM social_ingestion_runs ORDER BY id DESC LIMIT 1"
      ),
      query<{ social_seen_at: string | null; alert_prefs: unknown; tg: boolean }>(
        "SELECT social_seen_at, alert_prefs, telegram_chat_id IS NOT NULL AS tg FROM users WHERE id = $1",
        [user.id]
      ),
    ]);
    await query("UPDATE users SET social_seen_at = now() WHERE id = $1", [user.id]);

    const owned = candidateSkillSet(user.profile);
    const scored = posts.map((p) => ({ ...p, match: matchSocialPost(p, user.profile, owned) }));
    return NextResponse.json({
      posts: scored,
      seenAt: extra?.social_seen_at ?? null,
      lastIngest: lastRun ?? null,
      alerts: { ...readPrefs(extra?.alert_prefs), telegramConnected: !!extra?.tg, telegramAvailable: telegramConfigured() },
      profile: user.profile,
    });
  } catch (e) {
    console.error("social:", e);
    return NextResponse.json({ error: "Couldn't load live hiring posts. Please try again in a moment." }, { status: 500 });
  }
}
