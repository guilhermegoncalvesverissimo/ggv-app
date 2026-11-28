/** A small image data URL (the cropper makes ~20–40 KB JPEGs). */
export const validIcon = (v: unknown): v is string =>
  typeof v === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(v) && v.length < 300_000;
