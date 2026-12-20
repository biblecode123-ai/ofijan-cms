import { describe, expect, it } from "vitest";
import { bridgeCommand, nextActionLabel } from "@/lib/live-quiz-api";
import { draftsToPayload, emptyQuestion, liveSeconds, questionToDraft, validateQuestions } from "@/lib/standalone-quiz-api";

describe("nextActionLabel", () => {
  const at = (status: "lobby" | "question" | "reveal" | "leaderboard" | "ended", question_index: number) => ({
    status,
    question_index,
    question_count: 3,
  });

  it("names what the host's one button does in each phase", () => {
    expect(nextActionLabel(at("lobby", -1))).toBe("Start the first question");
    expect(nextActionLabel(at("question", 0))).toBe("Reveal the answer now");
    expect(nextActionLabel(at("reveal", 0))).toBe("Show the top players");
    expect(nextActionLabel(at("leaderboard", 0))).toBe("Next question (2 of 3)");
    expect(nextActionLabel(at("reveal", 2))).toBe("Show the winners");
    expect(nextActionLabel(at("ended", 2))).toBeNull();
  });
});

describe("bridgeCommand", () => {
  it("strips the @ and fills a placeholder name", () => {
    expect(bridgeCommand("@ofijan", "K7Q2XM", "tok")).toBe("TIKTOK_USERNAME=ofijan LIVE_CODE=K7Q2XM BRIDGE_TOKEN=tok npm start");
    expect(bridgeCommand("", "K7Q2XM", "tok")).toContain("TIKTOK_USERNAME=your_tiktok_name");
  });
});

describe("live timer per question", () => {
  const base = () => ({
    ...emptyQuestion(),
    question_text: "Q",
    options: emptyQuestion().options.map((o, i) => ({ ...o, option_text: `O${i}` })),
  });

  it("is sent as whole seconds, or null for the show's default", () => {
    expect(draftsToPayload([{ ...base(), time_limit: "15" }])[0].time_limit_seconds).toBe(15);
    expect(draftsToPayload([{ ...base(), time_limit: "" }])[0].time_limit_seconds).toBeNull();
    expect(liveSeconds("2")).toBe(5);
    expect(liveSeconds("999")).toBe(300);
    expect(liveSeconds("abc")).toBeNull();
  });

  it("loads from the API and is validated", () => {
    const draft = questionToDraft({ question_text: "Q", question_type: "single_choice", points: 1, time_limit_seconds: 30, options: [] });
    expect(draft.time_limit).toBe("30");
    expect(validateQuestions([{ ...base(), time_limit: "3" }])).toContain("Question 1 needs a live timer of 5 to 300 seconds, or none.");
    expect(validateQuestions([{ ...base(), time_limit: "20" }])).toEqual([]);
  });
});
