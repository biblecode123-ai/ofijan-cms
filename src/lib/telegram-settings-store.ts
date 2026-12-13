import fs from "fs";
import path from "path";

export interface DepartmentTelegramConfig {
  id: number | string;
  department_id: number;
  name: string;
  chat_id: string;
  questions_per_day: number;
  send_time: string; // e.g. "21:01:00" or "08:00:00"
  timezone: string; // default: "Africa/Addis_Ababa"
  daily_quiz_enabled: boolean;
  new_question_notifications_enabled?: boolean;
  enabled: boolean;
  telegram_bot_token?: string;
  exam_category_id?: number | null;
  /** Set when an admin saves this department in the CMS. Saved values then win over backend defaults. */
  updated_at?: string;
}

/** Telegram allows ~20 messages per minute in one group, so keep a daily batch below that. */
export const MAX_QUESTIONS_PER_DAY = 20;

function sanitizeDepartmentUpdates(updates: Partial<DepartmentTelegramConfig>): Partial<DepartmentTelegramConfig> {
  const clean: Partial<DepartmentTelegramConfig> = { ...updates };
  if (updates.questions_per_day !== undefined) {
    const n = parseInt(String(updates.questions_per_day), 10);
    clean.questions_per_day = Math.min(MAX_QUESTIONS_PER_DAY, Math.max(1, Number.isFinite(n) ? n : 5));
  }
  if (updates.send_time !== undefined) {
    const m = String(updates.send_time || "").match(/^(\d{1,2}):(\d{1,2})/);
    const h = m ? parseInt(m[1], 10) : NaN;
    const min = m ? parseInt(m[2], 10) : NaN;
    clean.send_time =
      Number.isFinite(h) && h >= 0 && h <= 23 && Number.isFinite(min) && min >= 0 && min <= 59
        ? `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}:00`
        : "08:00:00";
  }
  if (updates.chat_id !== undefined) {
    clean.chat_id = String(updates.chat_id ?? "").trim();
  }
  if (updates.timezone !== undefined) {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: String(updates.timezone) });
    } catch {
      clean.timezone = "Africa/Addis_Ababa";
    }
  }
  return clean;
}

/**
 * Merge a department row from the Laravel backend with the CMS's saved settings.
 * If an admin saved the department in this CMS (`updated_at` present), those
 * scheduling fields win; otherwise backend values win. Previously backend
 * defaults always won, so admin edits looked ignored whenever the backend
 * didn't persist them.
 */
export function mergeDepartmentConfig(backend: any, stored: DepartmentTelegramConfig | null): any {
  const d = backend || {};
  const s: any = stored || {};
  const adminSaved = !!s.updated_at;
  const pick = (field: string, backendValue: any, fallback: any) => {
    if (adminSaved && s[field] !== undefined && s[field] !== null && s[field] !== "") return s[field];
    if (backendValue !== undefined && backendValue !== null && backendValue !== "") return backendValue;
    if (s[field] !== undefined && s[field] !== null && s[field] !== "") return s[field];
    return fallback;
  };
  return {
    ...s,
    ...d,
    chat_id: pick("chat_id", d.chat_id || d.telegram_chat_id, ""),
    send_time: pick("send_time", d.send_time, "08:00:00"),
    timezone: pick("timezone", d.timezone, "Africa/Addis_Ababa"),
    questions_per_day: pick("questions_per_day", d.questions_per_day, 5),
    daily_quiz_enabled: pick("daily_quiz_enabled", d.daily_quiz_enabled, true),
    enabled: pick("enabled", d.enabled, true),
  };
}

export interface CachedQuestionOption {
  id?: number | string;
  option_text: string;
  is_correct: boolean | number;
}

export interface CachedQuestion {
  id: number;
  question_text: string;
  department_id?: number;
  explanation?: string;
  options: CachedQuestionOption[];
  /** Exam relationship some cached payloads carry alongside the question. */
  exam?: { department_id?: number; [key: string]: any };
}

export interface TelegramSettingsCache {
  bot_token?: string;
  bot_username?: string;
  default_channel_id?: string;
  departments: Record<string, DepartmentTelegramConfig>;
  cached_questions: Record<string, CachedQuestion[]>; // deptId -> questions
  last_updated: string;
}

// Authoritative default configuration matching live CMS settings
const INITIAL_DEPARTMENTS: DepartmentTelegramConfig[] = [
  {
    id: 1,
    department_id: 1,
    name: "Computer Science",
    chat_id: "-1004376768315",
    questions_per_day: 5,
    send_time: "21:01:00",
    timezone: "Africa/Addis_Ababa",
    daily_quiz_enabled: true,
    new_question_notifications_enabled: true,
    enabled: true,
  },
  {
    id: 2,
    department_id: 2,
    name: "Civil Engineering",
    chat_id: "-1004428198402",
    questions_per_day: 5,
    send_time: "08:00:00",
    timezone: "Africa/Addis_Ababa",
    daily_quiz_enabled: true,
    new_question_notifications_enabled: true,
    enabled: true,
  },
  {
    id: 6,
    department_id: 6,
    name: "Management || Business Administration || Business Management",
    chat_id: "-1003777881912",
    questions_per_day: 5,
    send_time: "08:00:00",
    timezone: "Africa/Addis_Ababa",
    daily_quiz_enabled: true,
    new_question_notifications_enabled: true,
    enabled: true,
  },
  {
    id: 9,
    department_id: 9,
    name: "Marketing Managment",
    chat_id: "-1004347452699",
    questions_per_day: 5,
    send_time: "08:00:00",
    timezone: "Africa/Addis_Ababa",
    daily_quiz_enabled: true,
    new_question_notifications_enabled: true,
    enabled: true,
  },
  {
    id: 10,
    department_id: 10,
    name: "Economics",
    chat_id: "-5581280659",
    questions_per_day: 5,
    send_time: "08:00:00",
    timezone: "Africa/Addis_Ababa",
    daily_quiz_enabled: true,
    new_question_notifications_enabled: true,
    enabled: true,
  },
  {
    id: 22,
    department_id: 22,
    name: "Agricultural Economics",
    chat_id: "-1004498211143",
    questions_per_day: 5,
    send_time: "08:00:00",
    timezone: "Africa/Addis_Ababa",
    daily_quiz_enabled: true,
    new_question_notifications_enabled: true,
    enabled: true,
  },
  {
    id: 30,
    department_id: 30,
    name: "Pharmacy",
    chat_id: "-5451917098",
    questions_per_day: 5,
    send_time: "16:23:00",
    timezone: "Africa/Addis_Ababa",
    daily_quiz_enabled: true,
    new_question_notifications_enabled: true,
    enabled: true,
  },
  {
    id: 31,
    department_id: 31,
    name: "Nursing",
    chat_id: "-5325562550",
    questions_per_day: 5,
    send_time: "15:29:00",
    timezone: "Africa/Addis_Ababa",
    daily_quiz_enabled: true,
    new_question_notifications_enabled: true,
    enabled: true,
  },
];

class TelegramSettingsStore {
  private cachePath: string;
  private cache: TelegramSettingsCache;

  constructor() {
    this.cachePath = path.join(process.cwd(), ".telegram-settings-cache.json");
    this.cache = this.loadFromDisk();
  }

  private isTest(): boolean {
    return process.env.NODE_ENV === "test" || !!process.env.VITEST;
  }

  private loadFromDisk(): TelegramSettingsCache {
    if (this.isTest()) {
      return {
        bot_token: "",
        bot_username: "ofijandailyquiz_bot",
        default_channel_id: "",
        departments: {},
        cached_questions: {},
        last_updated: new Date().toISOString(),
      };
    }
    try {
      if (fs.existsSync(this.cachePath)) {
        const raw = fs.readFileSync(this.cachePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return {
            bot_token: parsed.bot_token || process.env.TELEGRAM_BOT_TOKEN || "",
            bot_username: parsed.bot_username || "ofijandailyquiz_bot",
            default_channel_id: parsed.default_channel_id || "",
            departments: { ...this.buildDefaultDeptMap(), ...(parsed.departments || {}) },
            cached_questions: parsed.cached_questions || {},
            last_updated: parsed.last_updated || new Date().toISOString(),
          };
        }
      }
    } catch {
      // ignore read errors
    }

    return {
      bot_token: process.env.TELEGRAM_BOT_TOKEN || "",
      bot_username: "ofijandailyquiz_bot",
      default_channel_id: "",
      departments: this.buildDefaultDeptMap(),
      cached_questions: {},
      last_updated: new Date().toISOString(),
    };
  }

  private buildDefaultDeptMap(): Record<string, DepartmentTelegramConfig> {
    const map: Record<string, DepartmentTelegramConfig> = {};
    for (const dept of INITIAL_DEPARTMENTS) {
      map[String(dept.department_id)] = dept;
    }
    return map;
  }

  private saveToDisk(): void {
    if (this.isTest()) return;
    try {
      this.cache.last_updated = new Date().toISOString();
      fs.writeFileSync(this.cachePath, JSON.stringify(this.cache, null, 2), "utf-8");
    } catch {
      // non-fatal in read-only / serverless environments
    }
  }

  /** Re-read saved settings from disk so changes made by another server process are picked up. */
  public reload(): void {
    if (this.isTest()) return;
    this.cache = this.loadFromDisk();
  }

  public getBotToken(): string {
    if (this.isTest()) {
      return this.cache.bot_token || "";
    }
    return this.cache.bot_token || process.env.TELEGRAM_BOT_TOKEN || "";
  }

  public resetForTest(): void {
    this.cache = {
      bot_token: "",
      bot_username: "ofijandailyquiz_bot",
      default_channel_id: "",
      departments: {},
      cached_questions: {},
      last_updated: new Date().toISOString(),
    };
  }

  public setBotToken(token: string): void {
    if (!token) return;
    this.cache.bot_token = token.trim();
    this.saveToDisk();
  }

  public getBotUsername(): string {
    return this.cache.bot_username || "ofijandailyquiz_bot";
  }

  public setBotUsername(username: string): void {
    if (!username) return;
    this.cache.bot_username = username.trim().replace(/^@/, "");
    this.saveToDisk();
  }

  public getDepartment(deptId: string | number): DepartmentTelegramConfig | null {
    return this.cache.departments[String(deptId)] || null;
  }

  public getAllDepartments(): DepartmentTelegramConfig[] {
    return Object.values(this.cache.departments);
  }

  public updateDepartment(deptId: string | number, updates: Partial<DepartmentTelegramConfig>): void {
    const key = String(deptId);
    const existing = this.cache.departments[key] || {
      id: deptId,
      department_id: Number(deptId),
      name: `Department #${deptId}`,
      chat_id: "",
      questions_per_day: 5,
      send_time: "08:00:00",
      timezone: "Africa/Addis_Ababa",
      daily_quiz_enabled: true,
      enabled: true,
    };

    this.cache.departments[key] = {
      ...existing,
      ...sanitizeDepartmentUpdates(updates),
      id: deptId,
      department_id: Number(deptId),
      updated_at: new Date().toISOString(),
    };
    this.saveToDisk();
  }

  public clearCachedQuestions(deptId?: string | number): void {
    if (deptId !== undefined) {
      delete this.cache.cached_questions[String(deptId)];
    } else {
      this.cache.cached_questions = {};
    }
    this.saveToDisk();
  }

  public cacheQuestions(deptId: string | number, questions: CachedQuestion[]): void {
    if (!Array.isArray(questions) || questions.length === 0) return;
    const targetDept = Number(deptId);
    const key = String(deptId);
    const existing = this.cache.cached_questions[key] || [];

    // Filter questions to strictly prevent cross-department contamination
    const filteredNew = questions.filter((q) => {
      if (!q) return false;
      if (q.department_id != null && Number(q.department_id) !== targetDept) return false;
      if (q.exam?.department_id != null && Number(q.exam.department_id) !== targetDept) return false;
      return true;
    });

    if (filteredNew.length === 0) return;
    
    // Merge without duplicates by question id
    const map = new Map<number, CachedQuestion>();
    for (const q of existing) {
      if (q && q.id) {
        if (q.department_id != null && Number(q.department_id) !== targetDept) continue;
        if (q.exam?.department_id != null && Number(q.exam.department_id) !== targetDept) continue;
        map.set(q.id, q);
      }
    }
    for (const q of filteredNew) {
      if (q && q.id) map.set(q.id, { ...q, department_id: targetDept });
    }

    this.cache.cached_questions[key] = Array.from(map.values()).slice(0, 100);
    this.saveToDisk();
  }

  public getCachedQuestions(deptId: string | number): CachedQuestion[] {
    if (this.isTest()) return [];
    const targetDept = Number(deptId);
    const raw = this.cache.cached_questions[String(deptId)] || [];
    return raw.filter((q) => {
      if (!q) return false;
      if (q.department_id != null && Number(q.department_id) !== targetDept) return false;
      if (q.exam?.department_id != null && Number(q.exam.department_id) !== targetDept) return false;
      return true;
    });
  }
}

export const telegramSettingsStore = new TelegramSettingsStore();
