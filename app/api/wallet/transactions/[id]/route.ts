import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/news/supabase";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json(
      { error: "Storage not configured" },
      { status: 503 }
    );
  }

  let body: {
    accountId?: string;
    type?: "income" | "expense";
    amountCents?: number;
    category?: string;
    note?: string;
    date?: string;
    eventId?: string | null;
    covers?: { txId?: unknown; amountCents?: unknown; person?: unknown }[] | null;
    debtors?: { name?: unknown; amountCents?: unknown }[] | null;
    mergedInto?: string | null;
    asset?: string | null;
    splitOf?: string | null;
  };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const patch: Record<string, unknown> = {};
  if (typeof body.accountId === "string" && body.accountId)
    patch.account_id = body.accountId;
  if (body.type === "income" || body.type === "expense")
    patch.type = body.type;
  if (
    typeof body.amountCents === "number" &&
    Number.isFinite(body.amountCents) &&
    body.amountCents >= 0
  )
    patch.amount_cents = Math.round(body.amountCents);
  if (typeof body.category === "string" && body.category)
    patch.category = body.category;
  if ("note" in body) patch.note = body.note?.trim() || null;
  if (typeof body.date === "string" && body.date) patch.date = body.date;
  if ("eventId" in body) patch.event_id = body.eventId || null;
  if ("debtors" in body) {
    const list = Array.isArray(body.debtors)
      ? body.debtors
          .filter(
            (d) =>
              typeof d?.name === "string" &&
              d.name.trim() &&
              typeof d.amountCents === "number" &&
              Number.isFinite(d.amountCents) &&
              d.amountCents >= 0
          )
          .slice(0, 30)
          .map((d) => ({ name: (d.name as string).trim().slice(0, 60), amountCents: Math.round(d.amountCents as number) }))
      : [];
    patch.debtors = list.length ? list : null;
  }
  if ("splitOf" in body) {
    const v = body.splitOf;
    if (v !== null && (typeof v !== "string" || !/^[0-9a-f-]{36}$/i.test(v) || v === id))
      return NextResponse.json({ error: "Invalid splitOf" }, { status: 400 });
    patch.split_of = v;
  }
  if ("asset" in body)
    patch.asset = typeof body.asset === "string" && body.asset.trim() ? body.asset.trim().slice(0, 80) : null;
  if ("mergedInto" in body) {
    const m = body.mergedInto;
    if (m !== null && (typeof m !== "string" || !/^[0-9a-f-]{36}$/i.test(m) || m === id))
      return NextResponse.json({ error: "Invalid mergedInto" }, { status: 400 });
    patch.merged_into = m;
  }
  if ("covers" in body) {
    const list = Array.isArray(body.covers)
      ? body.covers
          .filter(
            (c) =>
              typeof c?.txId === "string" &&
              /^[0-9a-f-]{36}$/i.test(c.txId) &&
              c.txId !== id &&
              typeof c.amountCents === "number" &&
              Number.isFinite(c.amountCents) &&
              c.amountCents > 0
          )
          .map((c) => ({
            txId: c.txId as string,
            amountCents: Math.round(c.amountCents as number),
            ...(typeof c.person === "string" && c.person.trim() ? { person: c.person.trim().slice(0, 60) } : {}),
          }))
      : [];
    patch.covers = list.length ? list : null;
  }

  // A real change to the movement itself (not links like merges or
  // reimbursements) marks it as edited. The form sends every field, so
  // compare with what's stored.
  const own = ["account_id", "type", "amount_cents", "category", "note", "date"].filter((k) => k in patch);
  if (own.length) {
    const { data: cur } = await sb.from("ggv_transactions").select(own.join(",")).eq("id", id).single();
    const row = (cur ?? {}) as unknown as Record<string, unknown>;
    if (cur && own.some((k) => (row[k] ?? null) !== (patch[k] ?? null))) patch.edited_at = new Date().toISOString();
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
  }

  let { error } = await sb
    .from("ggv_transactions")
    .update(patch)
    .eq("id", id);
  // Before 0026 there's no edited_at column: save the change without the mark.
  if (error && /edited_at/.test(error.message) && "edited_at" in patch) {
    delete patch.edited_at;
    ({ error } = await sb.from("ggv_transactions").update(patch).eq("id", id));
  }
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const sb = getSupabaseAdmin();
  if (!sb) {
    return NextResponse.json(
      { error: "Storage not configured" },
      { status: 503 }
    );
  }
  const { error } = await sb.from("ggv_transactions").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
