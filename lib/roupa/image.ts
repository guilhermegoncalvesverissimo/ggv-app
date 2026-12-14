import { loadImageFromFile } from "@/lib/networking/avatar";

/** Our own photo of a piece, shrunk to a small JPEG data URL (max 700px). */
export async function compressPhoto(file: File, maxDim = 700, quality = 0.78): Promise<string> {
  const img = await loadImageFromFile(file);
  const k = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * k));
  const h = Math.max(1, Math.round(img.naturalHeight * k));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context not available");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL("image/jpeg", quality);
}

/** The first image in the clipboard, if any (asks iOS's "Colar" bubble). */
export async function imageFromClipboard(): Promise<File | null> {
  if (!navigator.clipboard?.read) return null;
  const items = await navigator.clipboard.read();
  for (const item of items) {
    const type = item.types.find((t) => t.startsWith("image/"));
    if (type) return new File([await item.getType(type)], "colado", { type });
  }
  return null;
}
