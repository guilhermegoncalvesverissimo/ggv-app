export type ClothStatus = "want" | "bought";

export const CATEGORIES = [
  { id: "tops", label: "Tops", emoji: "👕" },
  { id: "camisas", label: "Camisas", emoji: "👔" },
  { id: "calcas", label: "Calças", emoji: "👖" },
  { id: "casacos", label: "Casacos", emoji: "🧥" },
  { id: "calcado", label: "Calçado", emoji: "👟" },
  { id: "acessorios", label: "Acessórios", emoji: "🧢" },
  { id: "outros", label: "Outros", emoji: "🛍️" },
] as const;
export type CategoryId = (typeof CATEGORIES)[number]["id"];
export const categoryOf = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[CATEGORIES.length - 1];

export type Cloth = {
  id: string;
  name: string;
  brand?: string;
  category: CategoryId;
  link?: string;
  /** Shop photo URL or our own photo as a small JPEG data URL. */
  image?: string;
  priceCents?: number;
  size?: string;
  status: ClothStatus;
  notes?: string;
  createdAt: number;
  updatedAt: number;
};

export type ClothInput = Omit<Cloth, "id" | "createdAt" | "updatedAt">;

/** What the shop page tells us about a product link. */
export type LinkPreview = { name?: string; brand?: string; image?: string; priceCents?: number };
