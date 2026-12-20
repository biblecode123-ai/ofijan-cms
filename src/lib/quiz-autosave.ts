import { emptyQuestion, type QuestionDraft } from "@/lib/standalone-quiz-api";

/**
 * Autosave for the quiz editor. Unsaved work is kept in this browser's
 * local storage, one entry per quiz ("new" for a quiz not saved yet), and
 * offered back when the editor opens again. Saving to the server clears it.
 */

export interface AutosaveEntry<F> {
  version: 1;
  savedAt: string;
  form: F;
  questions: QuestionDraft[];
  /** True when images or audio did not fit and were left out. */
  mediaDropped: boolean;
}

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const autosaveKey = (quizId: number | null | undefined) => `ofijan-quiz-draft:${quizId ?? "new"}`;

const OPTION_DEFAULTS = { option_image: null, match_text: "", is_correct: false, option_text: "" };

const stripMedia = (q: QuestionDraft): QuestionDraft => ({
  ...q,
  question_image: q.question_image?.startsWith("data:") ? null : q.question_image,
  audio: q.audio?.startsWith("data:") ? null : q.audio,
  options: q.options.map((o) => ({ ...o, option_image: o.option_image?.startsWith("data:") ? null : o.option_image })),
});

/** Saves; when the browser is out of room, tries again without new images and audio. */
export function saveAutosave<F>(
  storage: StorageLike,
  quizId: number | null | undefined,
  form: F,
  questions: QuestionDraft[],
  now = new Date()
): "saved" | "saved-without-media" | "failed" {
  const entry: AutosaveEntry<F> = { version: 1, savedAt: now.toISOString(), form, questions, mediaDropped: false };
  try {
    storage.setItem(autosaveKey(quizId), JSON.stringify(entry));
    return "saved";
  } catch {
    try {
      storage.setItem(autosaveKey(quizId), JSON.stringify({ ...entry, questions: questions.map(stripMedia), mediaDropped: true }));
      return "saved-without-media";
    } catch {
      return "failed";
    }
  }
}

/** The saved entry, filled out to the current draft shape; null if missing or unreadable. */
export function loadAutosave<F extends object>(storage: StorageLike, quizId: number | null | undefined, emptyForm: F): AutosaveEntry<F> | null {
  let raw: string | null = null;
  try {
    raw = storage.getItem(autosaveKey(quizId));
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AutosaveEntry<F>>;
    if (parsed.version !== 1 || !Array.isArray(parsed.questions) || typeof parsed.savedAt !== "string") return null;
    const base = emptyQuestion();
    const questions = parsed.questions
      .filter((q): q is QuestionDraft => !!q && typeof q === "object" && typeof (q as QuestionDraft).question_text === "string")
      .map((q) => ({
        ...base,
        ...q,
        options: Array.isArray(q.options)
          ? q.options.map((o) => ({ ...OPTION_DEFAULTS, ...(o as Partial<QuestionDraft["options"][number]>) }) as QuestionDraft["options"][number])
          : base.options,
      }));
    return {
      version: 1,
      savedAt: parsed.savedAt,
      form: { ...emptyForm, ...(parsed.form ?? {}) },
      questions,
      mediaDropped: !!parsed.mediaDropped,
    };
  } catch {
    return null;
  }
}

export function clearAutosave(storage: StorageLike, quizId: number | null | undefined): void {
  try {
    storage.removeItem(autosaveKey(quizId));
  } catch {
    // Storage may be blocked; nothing to clear then.
  }
}

/** "just now", "5 minutes ago", "3 hours ago", or the date. */
export function savedAgo(savedAt: string, now = new Date()): string {
  const ms = now.getTime() - new Date(savedAt).getTime();
  if (!Number.isFinite(ms) || ms < 60_000) return "just now";
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 48) return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  return new Date(savedAt).toLocaleDateString();
}
