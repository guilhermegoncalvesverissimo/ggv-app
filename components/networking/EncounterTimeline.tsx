"use client";

import { useMemo, useState } from "react";
import { Camera, ChevronDown, Clock, StickyNote } from "lucide-react";
import { PhotoGrid } from "@/components/ui/PhotoGrid";
import { deletePhoto, uploadPhoto } from "@/lib/photos/client";
import { cn } from "@/lib/utils";
import { SwipeToDelete } from "@/components/ui/SwipeToDelete";
import type { Encounter } from "@/lib/networking/types";

const dayMonthFmt = new Intl.DateTimeFormat("pt-PT", {
  day: "numeric",
  month: "short",
});

const timeFmt = new Intl.DateTimeFormat("pt-PT", {
  hour: "2-digit",
  minute: "2-digit",
});

function fmtRelative(ts: number, now = Date.now()): string {
  const diff = now - ts;
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "agora mesmo";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `há ${d} d`;
  return dayMonthFmt.format(new Date(ts));
}

export function EncounterTimeline({
  personId,
  encounters,
  onDelete,
  onNotes,
  onEdit,
}: {
  personId: string;
  encounters: Encounter[];
  onDelete: (encounterId: string) => void;
  onNotes: (encounterId: string, notes: string) => void;
  onEdit: (encounterId: string, update: (e: Encounter) => Encounter) => void;
}) {
  // Tapping a meeting opens it in place: notes and photos.
  const [expanded, setExpanded] = useState<string | null>(null);
  // Most recent first.
  const ordered = useMemo(
    () => [...encounters].sort((a, b) => b.at - a.at),
    [encounters]
  );
  const [openId, setOpenId] = useState<string | null>(null);

  if (ordered.length === 0) {
    return (
      <div className="rounded-2xl bg-canvas-soft/30 p-4 text-center text-xs text-muted">
        <Clock className="mx-auto mb-1 h-4 w-4" />
        Sem encontros registados ainda.
      </div>
    );
  }

  return (
    <ul className="overflow-hidden rounded-2xl bg-canvas-soft/30">
      {ordered.map((e, i) => (
        <li key={e.id} className="list-none">
        <SwipeToDelete
          isOpen={openId === e.id}
          onRequestOpen={() => setOpenId(e.id)}
          onClose={() =>
            setOpenId((id) => (id === e.id ? null : id))
          }
          onDelete={() => {
            onDelete(e.id);
            if (openId === e.id) setOpenId(null);
          }}
          className={i === 0 ? "" : "border-t border-canvas-soft/60"}
          contentClassName="bg-transparent"
        >
          <button
            type="button"
            onClick={() => {
              // A tap that closes a swiped-open row shouldn't also expand it.
              if (openId) return;
              setExpanded((x) => (x === e.id ? null : e.id));
            }}
            className="flex w-full items-center gap-2 px-4 py-2.5 text-left"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-ink">{fmtRelative(e.at)}</span>
              {expanded !== e.id && e.notes && (
                <span className="mt-0.5 block truncate text-xs text-muted">{e.notes}</span>
              )}
            </span>
            {expanded !== e.id && (e.photos?.length ?? 0) > 0 && (
              <span className="flex shrink-0 items-center gap-0.5 text-xs text-muted">
                <Camera className="h-3.5 w-3.5" /> {e.photos!.length}
              </span>
            )}
            <span className="shrink-0 text-xs text-muted tabular-nums">
              {dayMonthFmt.format(new Date(e.at))} · {timeFmt.format(new Date(e.at))}
            </span>
            <ChevronDown
              className={cn("h-4 w-4 shrink-0 text-muted transition-transform", expanded === e.id && "rotate-180")}
            />
          </button>
        </SwipeToDelete>
        {expanded === e.id && (
          <EncounterDetails
            key={`d-${e.id}`}
            personId={personId}
            encounter={e}
            onNotes={(notes) => onNotes(e.id, notes)}
            onEdit={(update) => onEdit(e.id, update)}
          />
        )}
        </li>
      ))}
    </ul>
  );
}

/** Notes (saved when you stop typing) and photos of one meeting. */
function EncounterDetails({
  personId,
  encounter,
  onNotes,
  onEdit,
}: {
  personId: string;
  encounter: Encounter;
  onNotes: (notes: string) => void;
  onEdit: (update: (e: Encounter) => Encounter) => void;
}) {
  const [draft, setDraft] = useState(encounter.notes ?? "");
  const [saved, setSaved] = useState(encounter.notes ?? "");
  const pending = encounter.id.startsWith("temp_");
  const base = `/api/people/${personId}/encounters/${encounter.id}/fotos`;

  const save = () => {
    const v = draft.trim();
    if (v === saved) return;
    setSaved(v);
    onNotes(v);
  };

  return (
    <div className="space-y-3 border-t border-canvas-soft/60 bg-card-bg/60 px-4 pb-4 pt-3">
      <label className="block">
        <span className="flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-muted">
          <StickyNote className="h-3.5 w-3.5" /> Observações
        </span>
        <textarea
          value={draft}
          onChange={(ev) => setDraft(ev.target.value)}
          onBlur={save}
          rows={3}
          placeholder="Onde foi, do que falaram, o que ficou combinado…"
          className="mt-1 w-full resize-none rounded-2xl bg-canvas-soft/40 px-3 py-2.5 text-sm text-ink outline-none ring-2 ring-transparent focus:bg-card-bg focus:ring-accent"
        />
      </label>
      {draft.trim() !== saved && (
        <button
          type="button"
          onClick={save}
          className="w-full rounded-full bg-elevated px-4 py-2.5 text-sm font-medium text-white"
        >
          Guardar observações
        </button>
      )}
      {pending ? (
        <p className="text-xs text-muted">A guardar o encontro… as fotos ficam disponíveis daqui a um instante.</p>
      ) : (
        <PhotoGrid
          bare
          photos={encounter.photos ?? []}
          setPhotos={(update) => onEdit((e) => ({ ...e, photos: update(e.photos ?? []) }))}
          upload={(ph) => uploadPhoto(base, ph)}
          remove={(id) => deletePhoto(`${base}/${id}`)}
        />
      )}
    </div>
  );
}
