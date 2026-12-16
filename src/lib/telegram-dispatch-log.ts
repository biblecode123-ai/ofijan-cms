/**
 * Durable record of daily Telegram quiz deliveries.
 *
 * Why this exists: the cron endpoint runs every minute, often in a fresh process
 * (cPanel/Passenger restarts, serverless cold starts). In-memory guards are lost
 * between runs, which allowed the same department to be posted to repeatedly.
 * This store persists, per department:
 *   - which question IDs were sent on each local date (and whether the day is done)
 *   - how many attempts were made today (to stop hammering on permanent errors)
 *   - a rolling history of sent question IDs, so questions rotate across days
 *
 * It also provides a simple cross-process lock so overlapping cron runs cannot
 * dispatch at the same time.
 *
 * Storage: JSON file in TELEGRAM_DATA_DIR (default: process.cwd()). Tests use
 * memory only.
 */
import fs from "fs";
import path from "path";

interface DayRecord {
  sent: number[];
  attempts: number;
  completed: boolean;
  updated_at: string;
}

interface DepartmentRecord {
  history: number[]; // most recent last
  days: Record<string, DayRecord>; // key: YYYY-MM-DD (department local date)
}

interface DispatchLogData {
  departments: Record<string, DepartmentRecord>;
}

const HISTORY_LIMIT = 2000;
const DAYS_TO_KEEP = 14;
export const MAX_ATTEMPTS_PER_DAY = 3;

function isTestEnv(): boolean {
  return process.env.NODE_ENV === "test" || !!process.env.VITEST;
}

export function getTelegramDataDir(): string {
  return process.env.TELEGRAM_DATA_DIR || process.cwd();
}

class TelegramDispatchLog {
  private data: DispatchLogData = { departments: {} };
  private memoryLock = false;

  private get filePath(): string {
    return path.join(getTelegramDataDir(), ".telegram-dispatch-log.json");
  }

  private get lockPath(): string {
    return path.join(getTelegramDataDir(), ".telegram-cron.lock");
  }

  /** Re-read from disk so changes from other processes are seen. */
  reload(): void {
    if (isTestEnv()) return;
    try {
      if (fs.existsSync(this.filePath)) {
        const parsed = JSON.parse(fs.readFileSync(this.filePath, "utf-8"));
        if (parsed && typeof parsed === "object" && parsed.departments) {
          this.data = parsed;
          return;
        }
      }
    } catch (e: any) {
      console.warn("[TelegramDispatchLog] could not read log:", e?.message);
    }
  }

  private save(): void {
    if (isTestEnv()) return;
    try {
      const tmp = `${this.filePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data), "utf-8");
      fs.renameSync(tmp, this.filePath);
    } catch (e: any) {
      console.error("[TelegramDispatchLog] could not write log:", e?.message);
    }
  }

  private dept(deptId: string | number): DepartmentRecord {
    const key = String(deptId);
    if (!this.data.departments[key]) {
      this.data.departments[key] = { history: [], days: {} };
    }
    return this.data.departments[key];
  }

  private day(deptId: string | number, date: string): DayRecord {
    const d = this.dept(deptId);
    if (!d.days[date]) {
      d.days[date] = { sent: [], attempts: 0, completed: false, updated_at: new Date().toISOString() };
    }
    return d.days[date];
  }

  getDay(deptId: string | number, date: string): DayRecord | null {
    return this.data.departments[String(deptId)]?.days?.[date] ?? null;
  }

  sentOn(deptId: string | number, date: string): Set<number> {
    return new Set((this.getDay(deptId, date)?.sent ?? []).map(Number));
  }

  history(deptId: string | number): number[] {
    return (this.data.departments[String(deptId)]?.history ?? []).map(Number);
  }

  /** Forget the rotation history (used when every question has been sent once). */
  resetHistory(deptId: string | number): void {
    this.dept(deptId).history = [];
    this.save();
  }

  recordAttempt(deptId: string | number, date: string): void {
    const d = this.day(deptId, date);
    d.attempts += 1;
    d.updated_at = new Date().toISOString();
    this.prune(deptId);
    this.save();
  }

  recordSent(deptId: string | number, date: string, questionId: number): void {
    const qid = Number(questionId);
    const d = this.day(deptId, date);
    if (!d.sent.includes(qid)) d.sent.push(qid);
    d.updated_at = new Date().toISOString();
    const dept = this.dept(deptId);
    dept.history = dept.history.filter((id) => id !== qid);
    dept.history.push(qid);
    if (dept.history.length > HISTORY_LIMIT) {
      dept.history = dept.history.slice(-HISTORY_LIMIT);
    }
    this.save();
  }

  markCompleted(deptId: string | number, date: string): void {
    const d = this.day(deptId, date);
    d.completed = true;
    d.updated_at = new Date().toISOString();
    this.save();
  }

  private prune(deptId: string | number): void {
    const dept = this.dept(deptId);
    const dates = Object.keys(dept.days).sort();
    while (dates.length > DAYS_TO_KEEP) {
      const oldest = dates.shift();
      if (oldest) delete dept.days[oldest];
    }
  }

  /**
   * Cross-process lock. Returns true if acquired. A lock older than staleMs is
   * treated as abandoned (e.g. the process crashed) and taken over.
   */
  acquireLock(staleMs = 10 * 60 * 1000): boolean {
    if (isTestEnv()) {
      if (this.memoryLock) return false;
      this.memoryLock = true;
      return true;
    }
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const fd = fs.openSync(this.lockPath, "wx");
        fs.writeSync(fd, JSON.stringify({ pid: process.pid, at: new Date().toISOString() }));
        fs.closeSync(fd);
        return true;
      } catch (e: any) {
        if (e?.code !== "EEXIST") {
          // Cannot create lock files here (read-only FS). Do not block delivery;
          // the durable per-day record still prevents duplicate posts.
          console.warn("[TelegramDispatchLog] lock unavailable:", e?.message);
          return true;
        }
        try {
          const age = Date.now() - fs.statSync(this.lockPath).mtimeMs;
          if (age > staleMs) {
            fs.unlinkSync(this.lockPath);
            continue;
          }
        } catch {
          continue;
        }
        return false;
      }
    }
    return false;
  }

  releaseLock(): void {
    if (isTestEnv()) {
      this.memoryLock = false;
      return;
    }
    try {
      fs.unlinkSync(this.lockPath);
    } catch {
      /* already gone */
    }
  }

  /** Test helper. */
  resetForTest(): void {
    this.data = { departments: {} };
    this.memoryLock = false;
  }
}

export const telegramDispatchLog = new TelegramDispatchLog();

// ─── Schedule helpers ────────────────────────────────────────────────────────

export const DEFAULT_TIMEZONE = "Africa/Addis_Ababa";

/** How long after the configured send time a missed run may still deliver. */
export const CATCH_UP_MINUTES = 180;

export function normalizeSendTime(sendTime?: string | null): { hour: number; minute: number; label: string } {
  const [h, m] = String(sendTime || "08:00").split(":").map((v) => parseInt(v, 10));
  const hour = Number.isFinite(h) && h >= 0 && h <= 23 ? h : 8;
  const minute = Number.isFinite(m) && m >= 0 && m <= 59 ? m : 0;
  return { hour, minute, label: `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}` };
}

function safeTimezone(timezone?: string | null): string {
  const tz = timezone || DEFAULT_TIMEZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return tz;
  } catch {
    return DEFAULT_TIMEZONE;
  }
}

/** Local date (YYYY-MM-DD) and minutes since local midnight for `now` in `timezone`. */
export function getLocalClock(timezone?: string | null, now: Date = new Date()): { date: string; minutes: number } {
  const tz = safeTimezone(timezone);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const hour = parseInt(get("hour"), 10) % 24; // some runtimes print "24" at midnight
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: hour * 60 + parseInt(get("minute"), 10),
  };
}

/**
 * A department is due when the local time is at or after its send time and no
 * more than CATCH_UP_MINUTES late. Never before the send time.
 */
export function getScheduleStatus(
  sendTime: string | null | undefined,
  timezone: string | null | undefined,
  now: Date = new Date(),
  catchUpMinutes: number = CATCH_UP_MINUTES
): { due: boolean; localDate: string; minutesLate: number; sendTime: string } {
  const { date, minutes } = getLocalClock(timezone, now);
  const st = normalizeSendTime(sendTime);
  const minutesLate = minutes - (st.hour * 60 + st.minute);
  return {
    due: minutesLate >= 0 && minutesLate <= catchUpMinutes,
    localDate: date,
    minutesLate,
    sendTime: st.label,
  };
}

/** Unbiased in-place shuffle (Fisher–Yates) on a copy. */
export function shuffle<T>(items: T[]): T[] {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Pick `count` questions, preferring ones never sent (or least recently sent),
 * and never repeating a question already sent today.
 */
export function pickRotatingQuestions<T extends { id: number | string }>(
  pool: T[],
  count: number,
  sentToday: Set<number>,
  history: number[]
): T[] {
  const unique = new Map<number, T>();
  for (const q of pool) {
    const id = Number(q.id);
    if (!Number.isFinite(id) || sentToday.has(id) || unique.has(id)) continue;
    unique.set(id, q);
  }
  const candidates = Array.from(unique.values());
  const recency = new Map<number, number>();
  history.forEach((id, idx) => recency.set(Number(id), idx));

  const neverSent = shuffle(candidates.filter((q) => !recency.has(Number(q.id))));
  const sentBefore = candidates
    .filter((q) => recency.has(Number(q.id)))
    .sort((a, b) => (recency.get(Number(a.id)) ?? 0) - (recency.get(Number(b.id)) ?? 0));

  return [...neverSent, ...sentBefore].slice(0, Math.max(0, count));
}
