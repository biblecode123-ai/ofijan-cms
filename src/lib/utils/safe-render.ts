/**
 * Safely renders a value that might be a React child, string, number, or object.
 * Prevents "Objects are not valid as a React child" crashes.
 *
 * Handles:
 * - null/undefined → ""
 * - strings/numbers → String(val)
 * - Date objects → locale date string
 * - Arrays → recursively joined with ", "
 * - Objects → extracts .name, .name_en, .title, .slug, etc.
 * - Department/College objects → extracts .name
 * - Unknown objects → JSON.stringify (truncated at 50 chars)
 */
export const safeRender = (val: any): string => {
  if (val === null || val === undefined) return "";

  if (typeof val === "object") {
    // Date objects
    if (val instanceof Date) return val.toLocaleDateString();

    // Arrays — join recursively
    if (Array.isArray(val)) return val.map((v) => safeRender(v)).join(", ");

    // Try common name/identifier properties in priority order.
    // This covers: Department, College, University, ExamCategory,
    // Exam, Question, User, and any API-returned model objects.
    const name =
      val.name ||
      val.name_en ||
      val.name_am ||
      val.topic_name ||
      val.category_name ||
      val.college_name ||
      val.department_name ||
      val.university_name ||
      val.exam_title ||
      val.question_text ||
      val.display_name ||
      val.title ||
      val.full_name ||
      val.username ||
      val.email ||
      val.abbreviation ||
      val.slug;

    if (name && typeof name !== "object") return String(name);

    // If the extracted name is itself an object (nested), recurse
    if (name && typeof name === "object") return safeRender(name);

    // Fallback to ID
    if (val.id !== undefined && val.id !== null) {
      return `#${val.id}`;
    }

    // Final fallback: stringify but truncate if too large
    try {
      const str = JSON.stringify(val);
      return str.length > 50 ? "Data Object" : str;
    } catch {
      return "Data Object";
    }
  }

  return String(val);
};

/**
 * Extracts a plain string from a value that might be a string, object, or null.
 * Useful when you want the raw string value (not wrapped in safeRender) for
 * comparisons, filtering, or passing to other components.
 *
 * Example:
 *   extractString(dept)          // → "Civil Engineering" (from {name: "Civil Engineering"})
 *   extractString("Engineering") // → "Engineering"
 *   extractString(null)          // → ""
 */
export const extractString = (val: any): string => {
  if (val === null || val === undefined) return "";
  if (typeof val === "string") return val;
  if (typeof val === "number" || typeof val === "boolean") return String(val);
  if (typeof val === "object") {
    // Same priority chain as safeRender
    const name =
      val.name ||
      val.name_en ||
      val.name_am ||
      val.category_name ||
      val.college_name ||
      val.department_name ||
      val.university_name ||
      val.exam_title ||
      val.title ||
      val.display_name ||
      val.full_name ||
      val.abbreviation ||
      val.slug;
    if (name && typeof name === "string") return name;
    if (val.email && typeof val.email === "string") return val.email;
    if (val.id !== undefined) return String(val.id);
  }
  return String(val);
};
