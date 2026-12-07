// Telegram bot webhook. Register it once (see docs/LIVE_HIRING.md):
//   setWebhook url=https://<site>/api/telegram/webhook secret_token=$TELEGRAM_WEBHOOK_SECRET
// Telegram sends that secret in X-Telegram-Bot-Api-Secret-Token on every update.
// Handles: "/start <token>" (connect, from the one-time link in My profile) and "/stop" (turn off).
import { NextResponse } from "next/server";
import { query } from "@/lib/database";
import { hashToken } from "@/lib/users";
import { sendTelegram } from "@/lib/social-hiring/notify";
import { secretMatches } from "@/lib/secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!secretMatches(req.headers.get("x-telegram-bot-api-secret-token"), process.env.TELEGRAM_WEBHOOK_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  const update = await req.json().catch(() => null);
  const msg = update?.message;
  const chat = msg?.chat;
  const text: string = typeof msg?.text === "string" ? msg.text.trim() : "";
  // Private chats only: a group link would send one person's matches to everyone in the group.
  if (!chat || chat.type !== "private" || !text) return NextResponse.json({ ok: true });
  const chatId = String(chat.id);

  const start = text.match(/^\/start(?:@\w+)?\s+([A-Za-z0-9_-]{20,64})$/);
  if (start) {
    const rows = await query<{ id: number }>(
      `UPDATE users SET telegram_chat_id = $2, telegram_link_hash = NULL, telegram_link_expires_at = NULL,
         alert_prefs = alert_prefs || '{"enabled": true}'::jsonb
       WHERE telegram_link_hash = $1 AND telegram_link_expires_at > now()
       RETURNING id`,
      [hashToken(start[1]), chatId]
    );
    await sendTelegram(
      chatId,
      rows.length
        ? "Connected. You'll get a message when new hiring posts that fit your profile show up. Reply /stop any time to turn this off."
        : "This link has expired or was already used. Open My profile on Startup Finder and press <b>Connect Telegram</b> again."
    );
    return NextResponse.json({ ok: true });
  }
  if (/^\/stop(?:@\w+)?$/.test(text)) {
    await query(`UPDATE users SET telegram_chat_id = NULL, alert_prefs = alert_prefs || '{"enabled": false}'::jsonb WHERE telegram_chat_id = $1`, [chatId]);
    await sendTelegram(chatId, "Alerts are off. You can turn them back on from My profile on Startup Finder.");
    return NextResponse.json({ ok: true });
  }
  if (/^\/start(?:@\w+)?$/.test(text)) {
    await sendTelegram(chatId, "To get alerts, open <b>My profile</b> on Startup Finder and press <b>Connect Telegram</b>.");
  }
  return NextResponse.json({ ok: true });
}
