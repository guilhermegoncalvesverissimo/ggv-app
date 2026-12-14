"use client";

import { useMemo, useState } from "react";
import { Plus, Shirt } from "lucide-react";
import { useClothes } from "@/lib/roupa/useClothes";
import { CATEGORIES, categoryOf, type CategoryId, type Cloth, type ClothStatus } from "@/lib/roupa/types";
import { formatCents } from "@/lib/wallet/format";
import { cn } from "@/lib/utils";
import { ClothSheet } from "./ClothSheet";

export function RoupaBoard() {
  const { clothes, hydrated, error, add, update, remove } = useClothes();
  const [tab, setTab] = useState<ClothStatus>("want");
  const [cat, setCat] = useState<CategoryId | "all">("all");
  const [addOpen, setAddOpen] = useState(false);
  const [editing, setEditing] = useState<Cloth | null>(null);

  const inTab = useMemo(() => clothes.filter((c) => c.status === tab), [clothes, tab]);
  const shown = cat === "all" ? inTab : inTab.filter((c) => c.category === cat);
  const usedCats = CATEGORIES.filter((c) => inTab.some((x) => x.category === c.id));
  const wanted = clothes.filter((c) => c.status === "want");
  const wantedTotal = wanted.reduce((s, c) => s + (c.priceCents ?? 0), 0);
  const boughtCount = clothes.length - wanted.length;

  if (!hydrated) return <div className="card flex items-center justify-center p-10 text-sm text-muted">A carregar…</div>;

  return (
    <>
      <section className="card p-6">
        <p className="text-xs uppercase tracking-wide text-muted">Lista de compras</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular-nums">{formatCents(wantedTotal)}</p>
        <p className="mt-1 text-sm text-muted">
          {wanted.length === 0
            ? "Ainda sem peças na lista."
            : `${wanted.length} ${wanted.length === 1 ? "peça" : "peças"} que queres comprar`}
        </p>
      </section>

      {error && <div className="card p-4 text-sm text-danger">{error}</div>}

      <div className="flex h-11 rounded-full bg-canvas-soft/50 p-1">
        {(["want", "bought"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setTab(s);
              setCat("all");
            }}
            className={cn("flex-1 rounded-full text-sm font-medium", tab === s ? "bg-elevated text-white" : "text-muted")}
          >
            {s === "want" ? `Quero (${wanted.length})` : `Comprado (${boughtCount})`}
          </button>
        ))}
      </div>

      {usedCats.length > 1 && (
        <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
          {[{ id: "all" as const, label: "Tudo", emoji: "" }, ...usedCats].map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={cn(
                "shrink-0 rounded-full px-3 py-1.5 text-sm font-medium",
                cat === c.id ? "bg-elevated text-white" : "bg-canvas-soft/50 text-ink"
              )}
            >
              {c.emoji ? `${c.emoji} ` : ""}
              {c.label}
            </button>
          ))}
        </div>
      )}

      {shown.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-soft">
            <Shirt className="h-6 w-6 text-accent" />
          </div>
          <p className="max-w-xs text-sm text-muted">
            {tab === "want"
              ? "Guarda aqui a roupa que queres comprar. Cola o link da loja e a app traz a foto, o nome e o preço."
              : "Quando comprares uma peça, marca-a como \"Já comprei\" e ela passa para aqui."}
          </p>
          {tab === "want" && (
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="rounded-full bg-elevated px-5 py-2.5 text-sm font-medium text-white transition active:scale-95"
            >
              Adicionar peça
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {shown.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setEditing(c)}
              className={cn(
                "card overflow-hidden text-left transition active:scale-[0.98]",
                c.id.startsWith("temp_") && "opacity-60"
              )}
            >
              <div className="relative aspect-[3/4] bg-canvas-soft/50">
                {c.image ? (
                  // eslint-disable-next-line @next/next/no-img-element -- shop photo or data URL
                  <img src={c.image} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" loading="lazy" />
                ) : (
                  <span className="flex h-full items-center justify-center text-4xl">{categoryOf(c.category).emoji}</span>
                )}
                {c.priceCents != null && (
                  <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold tabular-nums text-[#0e0e10] shadow">
                    {formatCents(c.priceCents)}
                  </span>
                )}
              </div>
              <div className="p-3">
                <p className="truncate text-sm font-semibold text-ink">{c.name}</p>
                <p className="truncate text-xs text-muted">
                  {[c.brand, c.size ? `Tam. ${c.size}` : null].filter(Boolean).join(" · ") || categoryOf(c.category).label}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        aria-label="Adicionar peça"
        onClick={() => setAddOpen(true)}
        className="fixed bottom-[calc(var(--nav-bottom)+5.5rem)] right-5 z-20 flex h-14 w-14 items-center justify-center rounded-full bg-elevated text-white shadow-[0_18px_40px_-12px_rgba(15,12,41,0.55)] transition active:scale-95"
      >
        <Plus className="h-6 w-6" strokeWidth={2.5} />
      </button>

      <ClothSheet open={addOpen} onClose={() => setAddOpen(false)} onSubmit={add} />
      <ClothSheet
        open={!!editing}
        onClose={() => setEditing(null)}
        cloth={editing}
        onSubmit={(v) => editing && update(editing.id, v)}
        onDelete={() => editing && remove(editing.id)}
      />
    </>
  );
}
