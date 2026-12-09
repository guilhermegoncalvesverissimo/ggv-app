"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, ClipboardPaste, X } from "lucide-react";
import { loadImageFromFile } from "@/lib/networking/avatar";
import { AvatarCropper } from "./AvatarCropper";
import { colorFor, initialsOf } from "@/lib/networking/colors";

/**
 * Circular avatar with file-input upload. Tap to pick a photo, then adjust
 * position/zoom in the cropper (with a live preview of the bubble). When one
 * is set, a small ✕ button removes it. Photos are compressed to a small JPEG
 * data URL before bubbling up.
 *
 * The clipboard badge pastes a copied image straight into the cropper
 * (iOS shows its "Colar" bubble the first time). Cmd/Ctrl+V works too
 * while the picker is on screen.
 */
export function AvatarPicker({
  name,
  badge,
  value,
  onChange,
  size = 96,
}: {
  name: string;
  badge?: string;
  value: string | undefined;
  onChange: (next: string | undefined) => void;
  size?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<HTMLImageElement | null>(null);
  const color = colorFor(name || "?");
  const initials = initialsOf(name || "?");

  const [note, setNote] = useState<string | null>(null);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 2500);
    return () => clearTimeout(t);
  }, [note]);

  const pasteFromClipboard = async () => {
    try {
      if (!navigator.clipboard?.read) throw new Error("unsupported");
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) {
          const blob = await item.getType(type);
          await onPick(new File([blob], "colado", { type }));
          return;
        }
      }
      setNote("Não há nenhuma imagem copiada");
    } catch (e) {
      // NotAllowedError = the user dismissed the paste prompt; stay quiet.
      if (e instanceof Error && e.name === "NotAllowedError") return;
      setNote(e instanceof Error && e.message === "unsupported" ? "Este browser não deixa colar imagens" : "Não foi possível colar");
    }
  };

  // Cmd/Ctrl+V anywhere while this picker is mounted (images only, so text
  // pastes into the name field keep working).
  const pickRef = useRef<(f: File) => void>(() => {});
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"));
      if (!file) return;
      e.preventDefault();
      pickRef.current(file);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const onPick = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      setEditing(await loadImageFromFile(file));
    } catch {
      // Could surface an error toast - for now, silently keep the previous avatar.
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  useEffect(() => {
    pickRef.current = (f) => void onPick(f);
  });

  return (
    <div className="relative inline-flex" style={{ width: size, height: size }}>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        aria-label={value ? "Substituir foto" : "Adicionar foto"}
        disabled={busy}
        style={{ width: size, height: size }}
        className="relative flex items-center justify-center overflow-hidden rounded-full text-white shadow-[0_8px_20px_-10px_rgba(15,12,41,0.35)] transition active:scale-95 disabled:opacity-60"
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={value}
            alt=""
            className="h-full w-full object-cover"
            draggable={false}
          />
        ) : (
          <span
            className="flex h-full w-full items-center justify-center font-semibold"
            style={{
              background: `linear-gradient(160deg, ${color}, ${color}cc)`,
              fontSize: Math.round(size * 0.32),
            }}
          >
            {badge || initials}
          </span>
        )}

        {/* Camera overlay hint */}
        <span className="pointer-events-none absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-elevated text-on-elevated shadow-md ring-2 ring-card-bg">
          <Camera className="h-3.5 w-3.5" strokeWidth={2.25} />
        </span>
      </button>

      <button
        type="button"
        onClick={pasteFromClipboard}
        aria-label="Colar imagem"
        title="Colar imagem"
        disabled={busy}
        className="absolute bottom-0 left-0 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#0e0e10] shadow-md ring-2 ring-card-bg transition active:scale-90"
      >
        <ClipboardPaste className="h-3.5 w-3.5" strokeWidth={2.25} />
      </button>

      {note && (
        <span className="absolute left-1/2 top-full z-10 mt-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-elevated px-3 py-1 text-xs font-medium text-on-elevated shadow-md">
          {note}
        </span>
      )}

      {value && !busy && (
        <button
          type="button"
          onClick={() => onChange(undefined)}
          aria-label="Remover foto"
          className="absolute -top-1 -left-1 flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#0e0e10] shadow-md ring-2 ring-card-bg"
        >
          <X className="h-3.5 w-3.5" strokeWidth={2.5} />
        </button>
      )}

      {editing && (
        <AvatarCropper
          image={editing}
          onCancel={() => setEditing(null)}
          onConfirm={(dataUrl) => {
            setEditing(null);
            onChange(dataUrl);
          }}
        />
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => onPick(e.target.files?.[0])}
      />
    </div>
  );
}
