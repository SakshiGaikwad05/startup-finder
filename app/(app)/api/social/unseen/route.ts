// GET /api/social/unseen — how many posts that fit you arrived since you last opened Live hiring
// (the in-app alert: a count on the nav tab). Cheap: last 3 days only, at most 200 posts scored.
import { NextResponse } from "next/server";
import { query } from "@/lib/database";
import { currentUser } from "@/lib/users";
import { rateLimit } from "@/lib/rate-limit";
import { matchSocialPost, POST_COLS, type SocialPostRow } from "@/lib/social-hiring/store";
import { candidateSkillSet } from "@/lib/matching/skills";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const limited = rateLimit(req, "read");
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return NextResponse.json({ count: 0 }, { status: 401 });
  const posts = await query<SocialPostRow>(
    `SELECT ${POST_COLS} FROM social_hiring_posts
     WHERE discovered_at > GREATEST(COALESCE((SELECT social_seen_at FROM users WHERE id = $1), now() - interval '3 days'), now() - interval '3 days')
     ORDER BY discovered_at DESC LIMIT 200`,
    [user.id]
  );
  const owned = candidateSkillSet(user.profile);
  const count = posts.filter((p) => {
    const m = matchSocialPost(p, user.profile, owned);
    return (m.relevance === "strong" || m.relevance === "potential") && m.location_match.level !== "none";
  }).length;
  return NextResponse.json({ count }, { headers: { "Cache-Control": "no-store" } });
}
