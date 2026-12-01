import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { eb } from "@/lib/banco/enable";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Starts the bank consent flow and returns the bank's authorisation URL. */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as { name?: string; country?: string };
  const name = body.name?.trim() || "Revolut";
  const country = body.country?.trim() || "PT";
  const state = randomUUID();
  const redirect = `${req.nextUrl.origin}/api/banco/callback`;
  try {
    const j = await eb<{ url: string }>("/auth", {
      method: "POST",
      body: {
        access: { valid_until: new Date(Date.now() + 180 * 86_400_000).toISOString() },
        aspsp: { name, country },
        state,
        redirect_url: redirect,
        psu_type: "personal",
      },
    });
    const res = NextResponse.json({ url: j.url });
    res.cookies.set("ggv_bank_state", JSON.stringify({ state, name, country }), {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/api/banco",
      maxAge: 1800,
    });
    return res;
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 502 });
  }
}
