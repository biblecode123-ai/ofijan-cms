/**
 * Question images. The backend stores an uploaded image as a path on its
 * public disk (for example "questions/abc.png") and returns that path as
 * question_image, so the editor has to turn it into a URL to show it.
 */

const BACKEND_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || "https://2019api.ofijan.com").replace(/\/api\/?$/, "").replace(/\/$/, "");

export function resolveQuestionImageUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  const v = value.trim();
  if (!v) return null;
  if (/^(data:|blob:|https?:\/\/)/i.test(v)) return v;
  if (v.startsWith("/storage/")) return `${BACKEND_ORIGIN}${v}`;
  if (v.startsWith("/")) return v;
  const path = v.replace(/^storage\//, "");
  return `${BACKEND_ORIGIN}/storage/${path}`;
}

/** Largest file the editor accepts before compressing. */
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error || new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

/**
 * Shrink an image to at most maxWidth pixels wide and return it as a data URL.
 * If the browser can't decode or redraw it, the original file is returned as
 * a data URL instead, so the upload is never silently lost.
 */
export async function compressImage(file: File, maxWidth = 1200, quality = 0.82): Promise<string> {
  const original = await readAsDataUrl(file);
  // Keep GIFs and SVGs as they are: redrawing loses animation or sharpness.
  if (/image\/(gif|svg)/i.test(file.type)) return original;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode the image."));
      el.src = original;
    });
    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return original;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const out = canvas.toDataURL("image/jpeg", quality);
    // Keep whichever is smaller (a small PNG diagram can beat its JPEG).
    return out.length < original.length ? out : original;
  } catch {
    return original;
  }
}
