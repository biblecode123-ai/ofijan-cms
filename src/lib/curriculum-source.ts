/**
 * Where the CMS curriculum pages read and write their data.
 *
 * Until now every /curriculum request was answered by the in-memory
 * `curriculumStore` (src/lib/curriculum-store.ts) and never reached Laravel,
 * so courses, chapters, topics and sub-topics edited in the CMS were lost on
 * restart and never seen by the website. The default is now the Laravel
 * backend. The in-memory store stays available for tests and local demos by
 * setting CURRICULUM_SOURCE=store.
 *
 * This file has no framework imports so it can be unit-tested on its own.
 */

export type CurriculumSource = "backend" | "store";

export function curriculumSource(env: Record<string, string | undefined> = process.env): CurriculumSource {
  const raw = (env.CURRICULUM_SOURCE || "").trim().toLowerCase();
  return raw === "store" ? "store" : "backend";
}

export function curriculumUsesLocalStore(env: Record<string, string | undefined> = process.env): boolean {
  return curriculumSource(env) === "store";
}

/** True for any proxy path that belongs to the curriculum module. */
export function isCurriculumPath(normalizedPath: string): boolean {
  return (
    normalizedPath === "/curriculum" ||
    normalizedPath.startsWith("/curriculum/") ||
    normalizedPath === "/admin/curriculum" ||
    normalizedPath.startsWith("/admin/curriculum/")
  );
}

/**
 * Laravel serves the curriculum module at /api/curriculum/* (routes/curriculum.php),
 * not under /api/v1 and not under /admin. `normalizedPath` already has /v1 removed.
 * Returns null for paths that are not curriculum paths.
 */
export function curriculumBackendUrl(backendBaseUrl: string, normalizedPath: string, search: string): string | null {
  if (!isCurriculumPath(normalizedPath)) return null;
  const path = normalizedPath.replace(/^\/admin(?=\/curriculum)/, "");
  if (path.includes("..")) return null;
  const base = backendBaseUrl.replace(/\/+$/, "").replace(/\/api$/, "");
  const query = search && search !== "?" ? (search.startsWith("?") ? search : `?${search}`) : "";
  return `${base}/api${path}${query}`;
}
