import { CATEGORIES, type Cloth, type ClothInput } from "./types";

export type Row = {
  id: string;
  name: string;
  brand: string | null;
  category: string;
  link: string | null;
  image: string | null;
  price_cents: number | null;
  size: string | null;
  status: Cloth["status"];
  notes: string | null;
  created_at: string;
  updated_at: string;
};

export function toCloth(r: Row): Cloth {
  return {
    id: r.id,
    name: r.name,
    brand: r.brand ?? undefined,
    category: (CATEGORIES.some((c) => c.id === r.category) ? r.category : "outros") as Cloth["category"],
    link: r.link ?? undefined,
    image: r.image ?? undefined,
    priceCents: r.price_cents ?? undefined,
    size: r.size ?? undefined,
    status: r.status,
    notes: r.notes ?? undefined,
    createdAt: new Date(r.created_at).getTime(),
    updatedAt: new Date(r.updated_at).getTime(),
  };
}

const text = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);
const MAX_IMAGE = 400_000; // ~300 KB of JPEG as a data URL

export function toColumns(b: Partial<ClothInput>): Record<string, unknown> {
  const o: Record<string, unknown> = {};
  if ("name" in b) o.name = text(b.name);
  if ("brand" in b) o.brand = text(b.brand);
  if (typeof b.category === "string" && CATEGORIES.some((c) => c.id === b.category)) o.category = b.category;
  if ("link" in b) o.link = typeof b.link === "string" && /^https?:\/\//i.test(b.link.trim()) ? b.link.trim() : null;
  if ("image" in b) {
    const v = typeof b.image === "string" ? b.image.trim() : "";
    o.image = (/^https?:\/\//i.test(v) || /^data:image\/(jpeg|png|webp);base64,/.test(v)) && v.length <= MAX_IMAGE ? v : null;
  }
  if ("priceCents" in b)
    o.price_cents =
      typeof b.priceCents === "number" && Number.isFinite(b.priceCents) && b.priceCents >= 0 ? Math.round(b.priceCents) : null;
  if ("size" in b) o.size = text(b.size);
  if (b.status === "want" || b.status === "bought") o.status = b.status;
  if ("notes" in b) o.notes = text(b.notes);
  return o;
}

export const tableMissing = (msg?: string) => !!msg && /could not find the table|does not exist/i.test(msg);
