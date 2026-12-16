import { Block, BlockType } from "./editor/types";

const BLOCK_TYPES: BlockType[] = [
  "text",
  "heading",
  "list",
  "quote",
  "image",
  "video",
  "callout",
  "table",
  "code",
  "equation",
  "chart",
  "diagram",
];

/**
 * Short notes store `{ blocks, schema_version }` JSON in `content`. Older notes
 * hold plain HTML instead, so callers fall back to `htmlToBlocks` (or SafeHTML
 * when displaying) rather than losing the lesson.
 */
export function parseShortNoteBlocks(content?: string | null): Block[] | null {
  const raw = content?.trim();
  if (!raw || !raw.startsWith("{")) return null;

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.blocks)) return null;

    const blocks = parsed.blocks
      .filter((block: any) => block && BLOCK_TYPES.includes(block.type))
      .map((block: any, index: number) => ({
        id: typeof block.id === "string" && block.id ? block.id : `block-${index}`,
        type: block.type as BlockType,
        data: block.data && typeof block.data === "object" ? block.data : {},
      }));

    return blocks.length > 0 ? blocks : null;
  } catch {
    return null;
  }
}

export function serializeBlocks(blocks: Block[]): string {
  return JSON.stringify({ blocks, schema_version: "1.0" });
}

let importedCounter = 0;
const importedId = () => `imported-${Date.now().toString(36)}-${(importedCounter++).toString(36)}`;

/**
 * Converts the HTML produced by the old RichTextEditor into blocks so existing
 * notes open in the block editor with their content intact.
 */
export function htmlToBlocks(html?: string | null): Block[] {
  const raw = html?.trim();
  if (!raw || typeof DOMParser === "undefined") return [];

  const doc = new DOMParser().parseFromString(raw, "text/html");
  const blocks: Block[] = [];
  const add = (type: BlockType, data: Record<string, any>) =>
    blocks.push({ id: importedId(), type, data });

  Array.from(doc.body.children).forEach((element) => {
    const tag = element.tagName.toLowerCase();
    const text = element.textContent?.trim() ?? "";

    if (tag === "h1" || tag === "h2" || tag === "h3" || tag === "h4") {
      if (text) add("heading", { level: Number(tag[1]), content: text });
      return;
    }

    if (tag === "ul" || tag === "ol") {
      const items = Array.from(element.querySelectorAll("li"))
        .map((li) => li.textContent?.trim() ?? "")
        .filter(Boolean);
      if (items.length > 0) {
        add("list", { style: tag === "ol" ? "numbered" : "bullet", items });
      }
      return;
    }

    if (tag === "blockquote") {
      if (text) add("quote", { content: text, attribution: "" });
      return;
    }

    if (tag === "pre") {
      const code = element.textContent ?? "";
      if (code.trim()) add("code", { language: "text", code });
      return;
    }

    if (tag === "table") {
      const rows = Array.from(element.querySelectorAll("tr"));
      if (rows.length > 0) {
        const cellsOf = (row: Element) =>
          Array.from(row.querySelectorAll("th,td")).map((cell) => cell.textContent?.trim() ?? "");
        const headers = cellsOf(rows[0]);
        const body = rows.slice(1).map(cellsOf);
        add("table", { headers, rows: body.length > 0 ? body : [headers.map(() => "")] });
      }
      return;
    }

    if (tag === "img") {
      const url = element.getAttribute("src") ?? "";
      if (url) add("image", { url, caption: element.getAttribute("alt") ?? "" });
      return;
    }

    if (tag === "figure") {
      const image = element.querySelector("img");
      const url = image?.getAttribute("src") ?? "";
      if (url) {
        add("image", {
          url,
          caption:
            element.querySelector("figcaption")?.textContent?.trim() ||
            image?.getAttribute("alt") ||
            "",
        });
      }
      return;
    }

    if (tag === "hr" || tag === "script" || tag === "style") return;

    if (text) {
      const inner = element.innerHTML.trim();
      add("text", { content: inner.startsWith("<") ? inner : `<p>${inner}</p>` });
    }
  });

  return blocks;
}
