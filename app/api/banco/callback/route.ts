import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";
import { eb, type EbAccount } from "@/lib/banco/enable";
import { syncLink, type LinkRow } from "@/lib/banco/sync";
import { verifyState } from "@/lib/banco/state";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * The bank sends the user back here with ?code once they've consented.
 * Public route (see proxy.ts): the signed `state` is the proof. When this
 * browser has the app session we go straight to the bank page; otherwise
 * (Revolut often opens another browser) a small page says it's done.
 */
export async function GET(req: NextRequest) {
  const loggedIn = Boolean(verifySession(req.cookies.get(SESSION_COOKIE)?.value));
  const back = (q: string) => {
    if (loggedIn) return NextResponse.redirect(new URL(`/finance/banco?${q}`, req.nextUrl.origin));
    const qp = new URLSearchParams(q);
    const err = qp.get("erro");
    const n = Number(qp.get("novos") ?? 0);
    const title = err ? "Não foi possível ligar" : "Banco ligado";
    const text = err
      ? err
      : `${n} ${n === 1 ? "movimento importado" : "movimentos importados"}. Podes fechar esta janela e voltar à app.`;
    const html = `<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{margin:0;min-height:100dvh;display:grid;place-items:center;font-family:-apple-system,system-ui,sans-serif;background:#f5f5f7;color:#0e0e10}
@media (prefers-color-scheme:dark){body{background:#0e0e10;color:#f5f5f7}}
main{max-width:22rem;padding:2rem;text-align:center}h1{font-size:1.5rem;margin:0 0 .5rem}p{opacity:.7;line-height:1.4}
a{display:inline-block;margin-top:1rem;padding:.8rem 1.4rem;border-radius:999px;background:#0e0e10;color:#fff;text-decoration:none;font-weight:600}
@media (prefers-color-scheme:dark){a{background:#f5f5f7;color:#0e0e10}}</style></head>
<body><main><h1>${err ? "⚠️" : "✅"} ${title}</h1><p>${esc(text)}</p><a href="/finance/banco">Abrir a app</a></main></body></html>`;
    return new NextResponse(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
  };
  const p = req.nextUrl.searchParams;
  if (p.get("error")) return back(`erro=${encodeURIComponent(p.get("error_description") || p.get("error") || "")}`);

  const code = p.get("code");
  const saved = verifyState(p.get("state"));
  if (!code || !saved) return back("erro=" + encodeURIComponent("Pedido expirado ou inválido, tenta outra vez a partir da app."));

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
    return back(q);
  } catch (e) {
    return back("erro=" + encodeURIComponent(e instanceof Error ? e.message : String(e)));
  }
}
