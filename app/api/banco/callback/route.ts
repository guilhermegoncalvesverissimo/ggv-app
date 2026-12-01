import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { eb, type EbAccount } from "@/lib/banco/enable";
import { syncLink, type LinkRow } from "@/lib/banco/sync";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** The bank sends the user back here with ?code once they've consented. */
export async function GET(req: NextRequest) {
  const back = (q: string) => NextResponse.redirect(new URL(`/finance/banco?${q}`, req.nextUrl.origin));
  const p = req.nextUrl.searchParams;
  if (p.get("error")) return back(`erro=${encodeURIComponent(p.get("error_description") || p.get("error") || "")}`);

  const code = p.get("code");
  let saved: { state?: string; name?: string; country?: string } = {};
  try {
    saved = JSON.parse(req.cookies.get("ggv_bank_state")?.value ?? "{}");
  } catch {
    /* ignore */
  }
  if (!code || !saved.state || saved.state !== p.get("state")) return back("erro=" + encodeURIComponent("Pedido expirado, tenta outra vez."));

  const sb = getSupabaseAdmin();
  if (!sb) return back("erro=" + encodeURIComponent("Base de dados não configurada."));

  try {
    const s = await eb<{
      session_id: string;
      accounts?: EbAccount[];
      aspsp?: { name: string; country: string };
      access?: { valid_until?: string };
    }>("/sessions", { method: "POST", body: { code } });

    const accounts = (s.accounts ?? []).map((a) => ({
      uid: a.uid,
      iban: a.account_id?.iban,
      name: a.name ?? a.details ?? a.currency,
    }));
    const { data: prev } = await sb.from("ggv_bank_links").select("wallet_account, last_sync").limit(1);
    // One bank link at a time: a reconnect replaces the old one but keeps its settings.
    await sb.from("ggv_bank_links").delete().neq("session_id", s.session_id);
    const { data: row, error } = await sb
      .from("ggv_bank_links")
      .upsert(
        {
          session_id: s.session_id,
          aspsp_name: s.aspsp?.name ?? saved.name ?? "Revolut",
          aspsp_country: s.aspsp?.country ?? saved.country ?? "PT",
          valid_until: s.access?.valid_until ?? null,
          accounts,
          wallet_account: prev?.[0]?.wallet_account ?? null,
          last_sync: prev?.[0]?.last_sync ?? null,
          last_error: null,
        },
        { onConflict: "session_id" }
      )
      .select("*")
      .single();
    if (error) throw new Error(error.message);

    let q = "ligado=1";
    try {
      const r = await syncLink(sb, row as LinkRow);
      await sb.from("ggv_bank_links").update({ last_sync: new Date().toISOString() }).eq("id", row.id);
      q += `&novos=${r.added}`;
    } catch (e) {
      await sb.from("ggv_bank_links").update({ last_error: String(e instanceof Error ? e.message : e).slice(0, 500) }).eq("id", row.id);
    }
    const res = back(q);
    res.cookies.delete({ name: "ggv_bank_state", path: "/api/banco" });
    return res;
  } catch (e) {
    return back("erro=" + encodeURIComponent(e instanceof Error ? e.message : String(e)));
  }
}
