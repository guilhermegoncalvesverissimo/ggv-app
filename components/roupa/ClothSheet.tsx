"use client";

import { useRef, useState } from "react";
import { Camera, ClipboardPaste, ExternalLink, Link2, Loader2, X } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { DeleteRow, Field, SheetActions, inputCls } from "@/components/viagens/fields";
import { parseAmountToCents } from "@/lib/wallet/format";
import { CATEGORIES, type CategoryId, type Cloth, type ClothInput, type ClothStatus, type LinkPreview } from "@/lib/roupa/types";
import { compressPhoto, imageFromClipboard } from "@/lib/roupa/image";
import { cn } from "@/lib/utils";

const centsToText = (c?: number) => (c == null ? "" : (c / 100).toFixed(2).replace(".", ","));

/** Guess the category from the product name. */
function guessCategory(name: string): CategoryId | null {
  const n = name.toLowerCase();
  if (/t[eé]nis|sapat|bota|sneaker|shoe|sand[aá]lia|chinel|loafer|mocassim/.test(n)) return "calcado";
  if (/cal[cç]as?|jeans|chino|cal[cç][aã]o|short|bermuda|jogger|trouser|pant/.test(n)) return "calcas";
  if (/casaco|blus[aã]o|parka|bomber|jacket|coat|sobretudo|colete|corta-vento|gilet/.test(n)) return "casacos";
  if (/camisa|shirt(?!.*t-)/.test(n) && !/t-?shirt/.test(n)) return "camisas";
  if (/t-?shirt|polo|sweat|camisola|hoodie|top|malha|pullover|cardigan/.test(n)) return "tops";
  if (/bon[eé]|chap[eé]u|cinto|carteira|mochila|saco|[oó]culos|rel[oó]gio|meias|gorro|cachecol|cap\b|bag/.test(n)) return "acessorios";
  return null;
}

/** Add or edit a piece. Pasting a shop link fills name, brand, photo and price. */
export function ClothSheet({
  open,
  onClose,
  cloth,
  onSubmit,
  onDelete,
}: {
  open: boolean;
  onClose: () => void;
  cloth?: Cloth | null;
  onSubmit: (v: ClothInput) => void;
  onDelete?: () => void;
}) {
  const [link, setLink] = useState("");
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState<CategoryId>("outros");
  const [image, setImage] = useState<string | undefined>();
  const [price, setPrice] = useState("");
  const [size, setSize] = useState("");
  const [status, setStatus] = useState<ClothStatus>("want");
  const [notes, setNotes] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [reading, setReading] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [lastRead, setLastRead] = useState("");

  const key = open ? (cloth?.id ?? "new") : null;
  const [lastKey, setLastKey] = useState<string | null>(null);
  if (key !== lastKey) {
    setLastKey(key);
    setConfirm(false);
    setNote(null);
    if (open) {
      setLink(cloth?.link ?? "");
      setName(cloth?.name ?? "");
      setBrand(cloth?.brand ?? "");
      setCategory(cloth?.category ?? "outros");
      setImage(cloth?.image);
      setPrice(centsToText(cloth?.priceCents));
      setSize(cloth?.size ?? "");
      setStatus(cloth?.status ?? "want");
      setNotes(cloth?.notes ?? "");
      setLastRead(cloth?.link ?? "");
    }
  }

  // Reads the shop page and fills whatever is still empty.
  const readLink = async (value: string) => {
    const url = value.trim();
    if (!/^https?:\/\/\S+$/i.test(url) || url === lastRead) return;
    setLastRead(url);
    setReading(true);
    setNote(null);
    try {
      const r = await fetch(`/api/roupa/link?url=${encodeURIComponent(url)}`, { cache: "no-store" });
      const j = (await r.json()) as LinkPreview & { error?: string };
      if (!r.ok) throw new Error(j.error ?? "Não foi possível ler o link");
      if (j.name) setName((v) => v || j.name!);
      if (j.brand) setBrand((v) => v || j.brand!);
      if (j.image) setImage((v) => v || j.image);
      if (j.priceCents) setPrice((v) => v || centsToText(j.priceCents));
      const guess = j.name ? guessCategory(j.name) : null;
      if (guess) setCategory((c) => (c === "outros" ? guess : c));
      if (!j.name && !j.image && !j.priceCents) setNote("A loja não deu detalhes: preenche à mão.");
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Não foi possível ler o link");
    } finally {
      setReading(false);
    }
  };

  const applyPhoto = async (file: File | null | undefined) => {
    if (!file) return;
    try {
      setImage(await compressPhoto(file));
    } catch {
      setNote("Não foi possível usar essa foto");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };
  const pastePhoto = async () => {
    try {
      const f = await imageFromClipboard();
      if (f) await applyPhoto(f);
      else setNote("Não há nenhuma imagem copiada");
    } catch (e) {
      if (!(e instanceof Error && e.name === "NotAllowedError")) setNote("Não foi possível colar");
    }
  };
  const pasteLink = async () => {
    try {
      const t = (await navigator.clipboard.readText()).trim();
      if (/^https?:\/\//i.test(t)) {
        setLink(t);
        void readLink(t);
      } else setNote("Não há nenhum link copiado");
    } catch {
      /* dismissed */
    }
  };

  const cents = parseAmountToCents(price);
  const valid = !!name.trim();

  return (
    <Sheet open={open} onClose={onClose}>
      <h2 className="px-1 pb-1 text-lg font-semibold tracking-tight">{cloth ? "Editar peça" : "Nova peça"}</h2>
      <form
        className="space-y-3 pt-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          onSubmit({
            name: name.trim(),
            brand: brand.trim() || undefined,
            category,
            link: link.trim() || undefined,
            image,
            priceCents: price.trim() && Number.isFinite(cents) ? cents : undefined,
            size: size.trim() || undefined,
            status,
            notes: notes.trim() || undefined,
          });
          onClose();
        }}
      >
        <Field label="Link da loja">
          <div className="relative">
            <input
              type="url"
              inputMode="url"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onBlur={() => void readLink(link)}
              onPaste={(e) => {
                const t = e.clipboardData.getData("text").trim();
                if (/^https?:\/\//i.test(t)) setTimeout(() => void readLink(t), 0);
              }}
              placeholder="Cola aqui o link do produto"
              className={`${inputCls} pr-12`}
            />
            <button
              type="button"
              onClick={pasteLink}
              aria-label="Colar link"
              className="absolute right-2 top-1/2 mt-0.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-canvas-soft text-ink"
            >
              {reading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        {note && <p className="-mt-1 px-1 text-xs text-muted">{note}</p>}

        <div className="flex gap-3">
          <div className="relative h-32 w-24 shrink-0 overflow-hidden rounded-2xl bg-canvas-soft/50">
            {image ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- shop photo or data URL */}
                <img src={image} alt="" className="h-full w-full object-cover" referrerPolicy="no-referrer" />
                <button
                  type="button"
                  onClick={() => setImage(undefined)}
                  aria-label="Remover foto"
                  className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-white/90 text-[#0e0e10] shadow"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2.5} />
                </button>
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-1 rounded-full bg-card-bg px-2.5 py-1 text-[11px] font-medium text-ink shadow-sm"
                >
                  <Camera className="h-3.5 w-3.5" /> Foto
                </button>
                <button
                  type="button"
                  onClick={pastePhoto}
                  className="flex items-center gap-1 rounded-full bg-card-bg px-2.5 py-1 text-[11px] font-medium text-ink shadow-sm"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" /> Colar
                </button>
              </div>
            )}
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => applyPhoto(e.target.files?.[0])} />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <Field label="Nome">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex.: Casaco de lã"
                className={inputCls}
              />
            </Field>
            <Field label="Marca">
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Opcional"
                className={inputCls}
              />
            </Field>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Field label="Preço (€)">
            <input
              type="text"
              inputMode="decimal"
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/[^0-9.,]/g, "").slice(0, 10))}
              placeholder="0,00"
              className={inputCls}
            />
          </Field>
          <Field label="Tamanho">
            <input type="text" value={size} onChange={(e) => setSize(e.target.value)} placeholder="M, 42…" className={inputCls} />
          </Field>
        </div>

        <div>
          <span className="block text-xs font-medium uppercase tracking-wide text-muted">Tipo</span>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategory(c.id)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm font-medium",
                  category === c.id ? "bg-elevated text-white" : "bg-canvas-soft/40 text-ink"
                )}
              >
                {c.emoji} {c.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex h-12 rounded-2xl bg-canvas-soft/40 p-1">
          {(["want", "bought"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              className={cn("flex-1 rounded-xl text-sm font-medium", status === s ? "bg-elevated text-white" : "text-muted")}
            >
              {s === "want" ? "Quero comprar" : "Já comprei"}
            </button>
          ))}
        </div>

        <Field label="Notas">
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder="Cor, onde vi, esperar pelos saldos… (opcional)"
            className={`${inputCls} resize-none text-sm`}
          />
        </Field>

        {cloth?.link && (
          <a
            href={cloth.link}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-1.5 rounded-full bg-canvas-soft/50 px-4 py-3 text-sm font-medium text-ink"
          >
            <ExternalLink className="h-4 w-4" /> Abrir na loja
          </a>
        )}

        <SheetActions onCancel={onClose} submitLabel={cloth ? "Guardar" : "Adicionar"} disabled={!valid} />
        {cloth && onDelete && (
          <DeleteRow
            label="Remover peça"
            confirming={confirm}
            setConfirming={setConfirm}
            onConfirm={() => {
              onDelete();
              onClose();
            }}
          />
        )}
      </form>
    </Sheet>
  );
}
