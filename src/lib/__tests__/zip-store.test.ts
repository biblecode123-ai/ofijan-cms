import { describe, expect, it } from "vitest";
import { buildStoredZip, crc32 } from "../zip-store";

describe("zip-store", () => {
  it("computes the standard CRC-32", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });

  it("writes local headers, a central directory and an end record", () => {
    const zip = buildStoredZip([
      { name: "manifest.json", content: '{"a":1}' },
      { name: "questions.json", content: "[]" },
    ]);
    const view = new DataView(zip.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const end = zip.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    const centralOffset = view.getUint32(end + 16, true);
    expect(view.getUint32(centralOffset, true)).toBe(0x02014b50);
  });
});
