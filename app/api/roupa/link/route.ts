import { NextResponse, type NextRequest } from "next/server";
import type { LinkPreview } from "@/lib/roupa/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Reads a shop's product page and returns what it says about the product:
 * name, brand, photo and price (Open Graph tags, product meta, JSON-LD).
 * Session-protected; only public http(s) hosts.
 */

const PRIVATE_HOST = /^(localhost|.*\.local|.*\.internal|0\.0\.0\.0|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|\[?::1\]?|\[?f[cd][0-9a-f]{2}:)/i;

const decode = (s: string) =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/\s+/g, " ")
    .trim();

function meta(html: string, keys: string[]): string | undefined {
  for (const k of keys) {
    const esc = k.replace(/[.*+?^${}()|[\]\\:]/g, "\\$&");
    const a = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${esc}["'][^>]*content=["']([^"']+)["']`, "i").exec(html);
    const b = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name|itemprop)=["']${esc}["']`, "i").exec(html);
    const v = a?.[1] ?? b?.[1];
    if (v) return decode(v);
  }
  return undefined;
}

const toCents = (v: unknown): number | undefined => {
  if (v == null) return undefined;
  const s = String(v).replace(/[^\d.,]/g, "");
  if (!s) return undefined;
  // "1.299,95" / "1,299.95" / "29,95" / "29.95"
  const last = Math.max(s.lastIndexOf(","), s.lastIndexOf("."));
  const n = last >= 0 && s.length - last - 1 <= 2 ? Number(s.slice(0, last).replace(/[.,]/g, "") + "." + s.slice(last + 1)) : Number(s.replace(/[.,]/g, ""));
  return Number.isFinite(n) && n > 0 && n < 100_000 ? Math.round(n * 100) : undefined;
};

/** Walks JSON-LD blocks for a Product (also inside @graph / arrays). */
function fromJsonLd(html: string): LinkPreview {
  const out: LinkPreview = {};
  const blocks = html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  const visit = (n: unknown) => {
    if (!n || typeof n !== "object") return;
    if (Array.isArray(n)) return n.forEach(visit);
    const o = n as Record<string, unknown>;
    const type = ([] as unknown[]).concat(o["@type"] ?? []).map(String);
    if (type.some((t) => /product/i.test(t))) {
      if (!out.name && typeof o.name === "string") out.name = decode(o.name);
      const brand = o.brand as { name?: string } | string | undefined;
      if (!out.brand) out.brand = typeof brand === "string" ? brand : brand?.name;
      const img = ([] as unknown[]).concat(o.image ?? [])[0];
      if (!out.image) out.image = typeof img === "string" ? img : (img as { url?: string } | undefined)?.url;
      const offers = ([] as unknown[]).concat(o.offers ?? []);
      for (const of of offers) {
        const x = of as Record<string, unknown>;
        const p = toCents(x.price ?? x.lowPrice ?? (x.priceSpecification as Record<string, unknown> | undefined)?.price);
        if (p && !out.priceCents) out.priceCents = p;
      }
    }
    Object.values(o).forEach((v) => typeof v === "object" && visit(v));
  };
  for (const m of blocks) {
    try {
      visit(JSON.parse(m[1].trim()));
    } catch {
      /* broken JSON-LD */
    }
  }
  return out;
}

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("url") ?? "";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return NextResponse.json({ error: "Link inválido" }, { status: 400 });
  }
  if (!/^https?:$/.test(url.protocol) || PRIVATE_HOST.test(url.hostname)) {
    return NextResponse.json({ error: "Link inválido" }, { status: 400 });
  }

  let html = "";
  try {
    const r = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
        "Accept-Language": "pt-PT,pt;q=0.9,en;q=0.8",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!r.ok) return NextResponse.json({ error: `A loja respondeu ${r.status}` }, { status: 502 });
    html = (await r.text()).slice(0, 2_000_000);
  } catch {
    return NextResponse.json({ error: "Não foi possível abrir o link" }, { status: 502 });
  }

  const ld = fromJsonLd(html);
  const title = /<title[^>]*>([^<]+)<\/title>/i.exec(html)?.[1];
  const preview: LinkPreview = {
    name: ld.name ?? meta(html, ["og:title", "twitter:title"]) ?? (title ? decode(title) : undefined),
    brand: ld.brand ?? meta(html, ["product:brand", "og:brand", "og:site_name"]),
    image: ld.image ?? meta(html, ["og:image:secure_url", "og:image", "twitter:image"]),
    priceCents:
      ld.priceCents ??
      toCents(meta(html, ["product:price:amount", "og:price:amount", "price", "twitter:data1"])),
  };
  // Relative image paths become absolute.
  if (preview.image) {
    try {
      preview.image = new URL(preview.image, url).toString();
    } catch {
      delete preview.image;
    }
  }
  if (preview.name) preview.name = preview.name.slice(0, 120);
  if (preview.brand) preview.brand = preview.brand.slice(0, 60);
  return NextResponse.json(preview);
}
