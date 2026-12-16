/**
 * Where the question editor sends people. The same editor serves the admin,
 * teacher and encoder areas, so every link is built from the area the
 * editor is open in rather than hard-coded to /admin.
 */

export type EditorArea = "/admin" | "/teacher" | "/encoder";

/** The CMS area for a pathname, such as "/teacher/exams/4/questions/create". */
export function areaFromPath(pathname: string | null | undefined): EditorArea {
  const first = (pathname || "").split("/").filter(Boolean)[0];
  if (first === "teacher") return "/teacher";
  if (first === "encoder") return "/encoder";
  return "/admin";
}

/** The list of an exam's questions in that area. Encoders have no exam pages, so they go to their question bank. */
export function examQuestionsPath(area: EditorArea, examId: number | null | undefined): string {
  if (area === "/encoder" || !examId) return `${area}/questions`;
  return `${area}/exams/${examId}/questions`;
}

export type EditorRole = "admin" | "encoder" | "teacher";

/**
 * Which save route a session uses. Admin pages and admin or encoder accounts
 * use the question API; teachers use their exam endpoint, which also checks
 * that the exam is theirs.
 */
export function editorRole(area: EditorArea, userRole: unknown): EditorRole {
  const raw = typeof userRole === "object" && userRole !== null ? (userRole as any).slug ?? (userRole as any).name : userRole;
  const role = typeof raw === "string" ? raw.toLowerCase() : "";
  if (role === "admin" || area === "/admin") return "admin";
  if (role === "encoder") return "encoder";
  return "teacher";
}
