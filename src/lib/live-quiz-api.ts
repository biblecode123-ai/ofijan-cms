import { fetchApi } from "@/lib/api";

/**
 * Live quiz shows for TikTok Live (backend: /api/v1/admin/live-quiz).
 * A show runs a standalone quiz one question at a time; players answer on
 * ofijan.com/play or, through the TikTok bridge, by commenting a letter.
 */

export type LiveStatus = "lobby" | "question" | "reveal" | "leaderboard" | "ended";

export interface LiveOption {
  id: number;
  letter: string;
  text: string;
  image: string | null;
}

export interface LiveRow {
  rank: number;
  player_id: number;
  name: string;
  source: "web" | "tiktok";
  score: number;
  correct: number;
  streak: number;
}

export interface LiveHostState {
  id: number;
  code: string;
  status: LiveStatus;
  auto_advance: boolean;
  allow_tiktok: boolean;
  tiktok_delay_seconds: number;
  quiz: { id: number | null; title: string | null };
  league: { id: number; name: string; icon: string | null } | null;
  question_index: number;
  question_count: number;
  question: {
    id: number;
    text: string;
    options: LiveOption[];
    seconds: number;
    started_at: string | null;
    ends_at: string | null;
  } | null;
  reveal: { correct_letters: string[]; counts: Record<string, number>; correct_count: number } | null;
  leaderboard: LiveRow[];
  players: number;
  answered: number;
  next_at: string | null;
  server_time: string;
  host: {
    current_answer: { option_ids: number[]; letters: string[] } | null;
    live_counts: Record<string, number>;
    next_question: { text: string } | null;
    ended_at: string | null;
    xp_awarded: boolean;
  };
}

export interface LiveSessionSummary {
  id: number;
  code: string;
  status: LiveStatus;
  quiz: { id: number | null; title: string | null };
  league: { id: number; name: string } | null;
  players: number;
  question_count: number;
  allow_tiktok: boolean;
  created_at: string | null;
  ended_at: string | null;
}

export interface CreateLivePayload {
  quiz_id: number;
  league_id?: number | null;
  default_seconds: number;
  auto_advance: boolean;
  allow_tiktok: boolean;
  tiktok_delay_seconds: number;
}

const BASE = "/admin/live-quiz";

const data = <T,>(value: unknown): T =>
  value && typeof value === "object" && "data" in (value as Record<string, unknown>) ? (value as { data: T }).data : (value as T);

export const liveQuizApi = {
  list: async () => {
    const rows = data<unknown>(await fetchApi<unknown>(BASE));
    return Array.isArray(rows) ? (rows as LiveSessionSummary[]) : [];
  },
  create: async (payload: CreateLivePayload) => {
    const res = (await fetchApi<unknown>(BASE, { method: "POST", body: JSON.stringify(payload) })) as {
      data: LiveHostState;
      bridge_token: string | null;
      skipped_questions: number;
    };
    return res;
  },
  get: async (id: number) => data<LiveHostState>(await fetchApi<unknown>(`${BASE}/${id}`)),
  next: async (id: number) => data<LiveHostState>(await fetchApi<unknown>(`${BASE}/${id}/next`, { method: "POST" })),
  end: async (id: number) => data<LiveHostState>(await fetchApi<unknown>(`${BASE}/${id}/end`, { method: "POST" })),
  newBridgeToken: async (id: number) =>
    ((await fetchApi<unknown>(`${BASE}/${id}/bridge-token`, { method: "POST" })) as { bridge_token: string }).bridge_token,
};

/** What the host's one big button does next, by phase. */
export function nextActionLabel(state: Pick<LiveHostState, "status" | "question_index" | "question_count">): string | null {
  const last = state.question_index >= state.question_count - 1;
  switch (state.status) {
    case "lobby":
      return "Start the first question";
    case "question":
      return "Reveal the answer now";
    case "reveal":
      return last ? "Show the winners" : "Show the top players";
    case "leaderboard":
      return last ? "Show the winners" : `Next question (${state.question_index + 2} of ${state.question_count})`;
    default:
      return null;
  }
}

/** The command a streamer runs to connect TikTok comments to a show. */
export function bridgeCommand(tiktokUser: string, code: string, token: string): string {
  const user = tiktokUser.trim().replace(/^@/, "") || "your_tiktok_name";
  return `TIKTOK_USERNAME=${user} LIVE_CODE=${code} BRIDGE_TOKEN=${token} npm start`;
}
