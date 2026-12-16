/**
 * Quiz open and close times are set and shown in Addis Ababa time
 * (Africa/Addis_Ababa, UTC+03:00 all year, no daylight saving), whatever
 * time zone the admin's computer uses. The backend stores UTC.
 *
 * A `<input type="datetime-local">` value has no zone, so:
 *  - toAddisInputValue turns a stored time into the Addis wall-clock value
 *    the input shows;
 *  - fromAddisInputValue turns what the admin typed back into a UTC ISO
 *    time ("...Z"). The backend's datetime cast keeps the wall-clock part of
 *    a string and drops its offset, so it must receive UTC.
 *
 * Copying the stored string into the input (`iso.slice(0, 16)`) shows the
 * UTC clock and saves it back 3 hours off, which is the bug these replace.
 */
export const ADDIS_OFFSET_MINUTES = 180;
const ADDIS_OFFSET = "+03:00";

const pad = (n: number) => String(n).padStart(2, "0");

/** Stored time (ISO, any offset) → "YYYY-MM-DDTHH:mm" in Addis time, or "". */
export function toAddisInputValue(value?: string | null): string {
  if (!value) return "";
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return "";
  const d = new Date(ms + ADDIS_OFFSET_MINUTES * 60_000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** "YYYY-MM-DDTHH:mm" typed as Addis time → UTC ISO string, or null. */
export function fromAddisInputValue(value?: string | null): string | null {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value.trim());
  if (!m) return null;
  const iso = `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6] ?? "00"}${ADDIS_OFFSET}`;
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? null : new Date(ms).toISOString();
}

/** A stored time as readable Addis time, e.g. "Dec 16, 2026, 9:00 AM". */
export function formatAddis(value?: string | null): string {
  if (!value) return "-";
  const ms = Date.parse(value);
  if (Number.isNaN(ms)) return "-";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Addis_Ababa",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(ms));
}

export type QuizWindowState = "hidden" | "scheduled" | "open" | "closed" | "always";

/** Where a quiz stands now, from its hidden flag and open/close times. */
export function quizWindowState(
  quiz: { is_active?: boolean | number | null; active_from?: string | null; active_until?: string | null },
  now: number = Date.now(),
): QuizWindowState {
  if (!quiz.is_active) return "hidden";
  const from = quiz.active_from ? Date.parse(quiz.active_from) : NaN;
  const until = quiz.active_until ? Date.parse(quiz.active_until) : NaN;
  if (!Number.isNaN(from) && now < from) return "scheduled";
  if (!Number.isNaN(until) && now > until) return "closed";
  if (Number.isNaN(from) && Number.isNaN(until)) return "always";
  return "open";
}
