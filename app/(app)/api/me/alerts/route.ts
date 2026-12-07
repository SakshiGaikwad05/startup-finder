// Opt-in alerts for live hiring posts.
// GET    → { prefs, telegramAvailable, telegramConnected }
// PUT    { enabled?, minScore? } → saves preferences
// POST   → one-time Telegram connect link (valid 30 min). The user opens it and presses Start; the bot
//          webhook then stores their chat id. Only the link token's hash is kept.
// DELETE → disconnects Telegram and turns alerts off.
import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { query } from "@/lib/database";
import { currentUser, hashToken } from "@/lib/users";
import { rateLimit } from "@/lib/rate-limit";
import { readPrefs, telegramConfigured } from "@/lib/social-hiring/notify";

export const dynamic = "force-dynamic";

async function state(userId: number) {
  const [row] = await query<{ alert_prefs: unknown; tg: boolean }>(
    "SELECT alert_prefs, telegram_chat_id IS NOT NULL AS tg FROM users WHERE id = $1",
    [userId]
  );
  return { prefs: readPrefs(row?.alert_prefs), telegramAvailable: telegramConfigured(), telegramConnected: !!row?.tg };
}

export async function GET(req: Request) {
  const limited = rateLimit(req, "read");
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "no_profile" }, { status: 401 });
  return NextResponse.json(await state(user.id));
}

export async function PUT(req: Request) {
  const limited = rateLimit(req, "write");
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "no_profile" }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const [row] = await query<{ alert_prefs: unknown }>("SELECT alert_prefs FROM users WHERE id = $1", [user.id]);
  const prefs = readPrefs({ ...readPrefs(row?.alert_prefs), ...body });
  if (prefs.enabled && user.profile.explorer) {
    return NextResponse.json({ error: "Add your skills first, so alerts only send posts that fit you." }, { status: 400 });
  }
  await query("UPDATE users SET alert_prefs = $2 WHERE id = $1", [user.id, JSON.stringify(prefs)]);
  return NextResponse.json(await state(user.id));
}

export async function POST(req: Request) {
  const limited = rateLimit(req, "newLink");
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "no_profile" }, { status: 401 });
  if (!telegramConfigured()) return NextResponse.json({ error: "Telegram alerts aren't set up on this site." }, { status: 503 });
  // Telegram's /start payload allows 64 chars of A-Z a-z 0-9 _ -; base64url of 24 bytes is 32.
  const token = crypto.randomBytes(24).toString("base64url");
  await query("UPDATE users SET telegram_link_hash = $2, telegram_link_expires_at = now() + interval '30 minutes' WHERE id = $1", [
    user.id,
    hashToken(token),
  ]);
  const url = `https://t.me/${process.env.TELEGRAM_BOT_USERNAME}?start=${token}`;
  return NextResponse.json({ url }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(req: Request) {
  const limited = rateLimit(req, "write");
  if (limited) return limited;
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "no_profile" }, { status: 401 });
  await query(
    `UPDATE users SET telegram_chat_id = NULL, telegram_link_hash = NULL, alert_prefs = alert_prefs || '{"enabled": false}'::jsonb WHERE id = $1`,
    [user.id]
  );
  return NextResponse.json(await state(user.id));
}
