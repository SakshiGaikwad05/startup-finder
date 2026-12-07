"use client";
// "Live hiring alerts" card on My profile. Opt-in only: nothing is sent until the user connects
// Telegram (which turns alerts on) or flips the switch themselves.
import { useEffect, useState } from "react";
import { api, jsonBody } from "@/components/api";
import { Icon } from "@/components/Icon";
import { btnPrimary, btnSecondary } from "@/components/ui";

interface AlertState {
  prefs: { enabled: boolean; minScore: number };
  telegramAvailable: boolean;
  telegramConnected: boolean;
}

const LEVELS: [number, string][] = [
  [80, "Only great matches"],
  [65, "Great and most good matches"],
  [50, "Anything that might fit"],
];

export function AlertSettings({ explorer }: { explorer: boolean }) {
  const [s, setS] = useState<AlertState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);

  const load = async () => {
    const { ok, data, error } = await api<AlertState>("/api/me/alerts");
    if (!ok) return setError(error);
    setS(data);
  };
  useEffect(() => {
    load();
  }, []);

  async function save(patch: Partial<AlertState["prefs"]>) {
    setBusy(true);
    const { ok, data, error } = await api<AlertState>("/api/me/alerts", { method: "PUT", ...jsonBody(patch) });
    setBusy(false);
    if (!ok) return setError(error);
    setError(null);
    setS(data);
  }

  async function connect() {
    setBusy(true);
    const { ok, data, error } = await api<{ url: string }>("/api/me/alerts", { method: "POST" });
    setBusy(false);
    if (!ok) return setError(error);
    setLink(data.url);
    window.open(data.url, "_blank", "noopener,noreferrer");
  }

  async function disconnect() {
    setBusy(true);
    const { ok, data, error } = await api<AlertState>("/api/me/alerts", { method: "DELETE" });
    setBusy(false);
    if (!ok) return setError(error);
    setLink(null);
    setS(data);
  }

  return (
    <section id="alerts" className="scroll-mt-20 rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100 text-gray-600">
        <Icon name="bell" className="h-5 w-5" />
      </div>
      <h2 className="mt-3 text-lg font-semibold text-gray-900">Live hiring alerts</h2>
      <p className="mt-1 text-sm leading-relaxed text-gray-600">
        Get a Telegram message when a new hiring post on X, Reddit or Hacker News fits your profile. At most one message every 15 minutes. Off unless you turn it
        on.
      </p>

      {error && <p className="mt-3 text-sm font-medium text-rose-700">{error}</p>}

      {!s ? null : explorer ? (
        <p className="mt-4 rounded-xl bg-brand-50 p-3 text-sm text-gray-800">Add your skills first, so alerts only send posts that fit you.</p>
      ) : !s.telegramAvailable ? (
        <p className="mt-4 rounded-xl bg-gray-50 p-3 text-sm text-gray-600">
          Telegram alerts aren&apos;t set up on this site yet. New posts that fit you still show as a count on the Live hiring tab.
        </p>
      ) : (
        <div className="mt-4 space-y-4">
          {s.telegramConnected ? (
            <>
              <label className="flex items-center justify-between gap-3 text-sm font-medium text-gray-800">
                Send me alerts
                <input
                  type="checkbox"
                  role="switch"
                  checked={s.prefs.enabled}
                  disabled={busy}
                  onChange={(e) => save({ enabled: e.target.checked })}
                  className="h-5 w-5 accent-brand-600"
                />
              </label>
              <label className="block text-sm font-medium text-gray-800">
                Which posts
                <select
                  value={s.prefs.minScore}
                  disabled={busy || !s.prefs.enabled}
                  onChange={(e) => save({ minScore: Number(e.target.value) })}
                  className="mt-1.5 w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-sm"
                >
                  {LEVELS.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l} ({v}%+)
                    </option>
                  ))}
                  {!LEVELS.some(([v]) => v === s.prefs.minScore) && <option value={s.prefs.minScore}>{s.prefs.minScore}%+</option>}
                </select>
              </label>
              <button onClick={disconnect} disabled={busy} className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-rose-700 hover:bg-rose-50">
                <Icon name="x" className="h-4 w-4" />
                Disconnect Telegram
              </button>
            </>
          ) : (
            <>
              <button onClick={connect} disabled={busy} className={`${btnPrimary} w-full`}>
                <Icon name={busy ? "spinner" : "send"} className="h-4 w-4" />
                Connect Telegram
              </button>
              {link && (
                <div className="space-y-2 text-xs text-gray-600">
                  <p>
                    Telegram should open. Press <b>Start</b> in the chat with the bot, then come back here. The link works once, for 30 minutes.{" "}
                    <a href={link} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 hover:underline">
                      Open it again
                    </a>
                  </p>
                  <button onClick={load} className={`${btnSecondary} !py-1.5 text-[13px]`}>
                    I pressed Start
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
