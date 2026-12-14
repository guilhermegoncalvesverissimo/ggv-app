"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  FolderKanban,
  Languages,
  MessageCircle,
  Newspaper,
  Plane,
  Shirt,
  Users,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { completeBars, moveInBars, PER_BAR, validBars } from "@/lib/nav/bars";
import { useNavContext, type NavContextItem } from "@/lib/nav/context";
import { cn } from "@/lib/utils";

/*
 * The phone nav, with the same behaviour as the Agiliz app's:
 *
 *  - Bars of up to five icons; the arrows step from one bar to the next
 *    (holding an arrow, or parking the dragged circle on it, keeps stepping).
 *  - The white cursor sits on the open tab as a pill with its name, and can
 *    be dragged from icon to icon; letting go opens that tab.
 *  - Long-pressing an icon opens "Arrumar a barra": drag each icon to the bar
 *    and position you want. Saved on this device.
 *  - Inside a section with things in it (the Wallet's pages, the trips) the
 *    nav becomes that section's own bar (see lib/nav/context.ts).
 *  - Scrolling down shrinks it, like iOS 26 / Instagram.
 */

type Item = {
  id: string;
  href: string;
  name: string;
  label: string;
  icon: LucideIcon;
  /** Shown as the GGV symbol instead of an icon: the app's home section. */
  logo?: boolean;
};

const ITEMS: Item[] = [
  { id: "noticias", href: "/noticias", name: "Notícias", label: "Notícias", icon: Newspaper },
  { id: "networking", href: "/networking", name: "Networking", label: "Networking", icon: Users },
  { id: "wallet", href: "/finance", name: "Wallet", label: "Wallet", icon: Wallet, logo: true },
  { id: "notas", href: "/chat", name: "Notas", label: "Notas", icon: MessageCircle },
  { id: "projetos", href: "/projects", name: "Projetos", label: "Projetos", icon: FolderKanban },
  { id: "restaurantes", href: "/restaurantes", name: "Restaurantes", label: "Restaurantes", icon: UtensilsCrossed },
  { id: "viagens", href: "/viagens", name: "Viagens", label: "Viagens", icon: Plane },
  { id: "videos", href: "/dobragem", name: "Vídeos", label: "Vídeos em português", icon: Languages },
  { id: "series", href: "/series", name: "Séries", label: "Séries e filmes", icon: Clapperboard },
  { id: "roupa", href: "/roupa", name: "Roupa", label: "Roupa", icon: Shirt },
];
const IDS = ITEMS.map((i) => i.id);
const item = (id: string) => ITEMS.find((i) => i.id === id)!;
/** Bars shown in the editor (an empty one doesn't show in the nav). */
const BARS = 3;
// Factory layout: the main bar (the Wallet, as the GGV symbol, in the middle),
// then what used to be "Lazer".
const FACTORY: string[][] = [IDS.slice(0, 5), IDS.slice(5), []];
const KEY = "ggv:nav:bars";
/** Items of a section shown at a time, next to the section's own icon (3 leaves room for the open one's name). */
const PER_CONTEXT = 3;

const under = (path: string, href: string) =>
  path === href || path.startsWith(`${href}/`) || (path === "/" && href === "/noticias");

function parseBars(raw: string | null): string[][] {
  try {
    // A tab added to the app joins the saved layout instead of throwing it away.
    const o = completeBars(JSON.parse(raw ?? "null") as unknown, IDS);
    if (validBars(o, IDS)) return [...o, ...Array.from({ length: Math.max(0, BARS - o.length) }, () => [])];
  } catch {
    /* bad JSON */
  }
  return FACTORY;
}

// The saved layout as a tiny external store (localStorage), so the server
// render and the first client render agree (factory layout) and the saved one
// comes in right after.
const barListeners = new Set<() => void>();
let cache: { raw: string | null; bars: string[][] } = { raw: null, bars: FACTORY };
function readRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
function getBars(): string[][] {
  const raw = readRaw();
  if (raw !== cache.raw) cache = { raw, bars: parseBars(raw) };
  return cache.bars;
}
function saveBars(next: string[][]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* no storage: keep it for this visit */
    cache = { raw: JSON.stringify(next), bars: next };
  }
  barListeners.forEach((l) => l());
}
function useBars(): string[][] {
  return useSyncExternalStore(
    (l) => {
      barListeners.add(l);
      return () => barListeners.delete(l);
    },
    getBars,
    () => FACTORY
  );
}

function ContextFace({ c, size = 30 }: { c: NavContextItem; size?: number }) {
  if (c.icon) return <c.icon className="h-[22px] w-[22px]" strokeWidth={2} />;
  if (c.photo)
    // eslint-disable-next-line @next/next/no-img-element -- small static photo
    return <img src={c.photo} alt="" draggable={false} className="rounded-full object-cover" style={{ width: size, height: size }} />;
  return (
    <span
      className="flex items-center justify-center rounded-full text-[13px] font-semibold text-white"
      style={{ width: size, height: size, background: c.color ? `linear-gradient(160deg, ${c.color}, ${c.color}cc)` : "rgba(255,255,255,.18)" }}
    >
      {c.emoji ?? c.initials ?? c.name[0]?.toUpperCase()}
    </span>
  );
}

/** The GGV symbol (transparent, black) on a lime disc, the Wallet's colour. */
function GgvMark({ size = 40, ring = false }: { size?: number; ring?: boolean }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-[#c6f432] shadow-[0_4px_12px_-4px_rgba(198,244,50,0.55)] transition-shadow",
        ring && "ring-2 ring-[#c6f432] ring-offset-[3px] ring-offset-elevated"
      )}
      style={{ width: size, height: size }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- small static mark */}
      <img
        src="/ggv-mark.png"
        alt=""
        draggable={false}
        className="pointer-events-none h-auto"
        style={{ width: Math.round(size * 0.6) }}
      />
    </span>
  );
}

function Glyph({ it, size = 24, logo = 40, ring = false }: { it: Item; size?: number; logo?: number; ring?: boolean }) {
  if (it.logo) return <GgvMark size={logo} ring={ring} />;
  const Icon = it.icon;
  return <Icon className="pointer-events-none shrink-0" style={{ width: size, height: size }} strokeWidth={2} />;
}

const TAB =
  "relative z-10 flex h-[54px] min-w-[46px] shrink-0 items-center justify-center gap-1.5 rounded-full transition-colors duration-150 [-webkit-tap-highlight-color:transparent]";
const ARROW = "relative z-10 flex h-[54px] w-[28px] shrink-0 items-center justify-center rounded-full transition-colors";
const NAME = "min-w-0 truncate text-[13px] font-bold";

export function BottomNav() {
  const path = usePathname();
  const router = useRouter();
  const bars = useBars();

  // Only bars with icons count in the nav.
  const full = bars.filter((b) => b.length > 0).map((b) => b.map(item));
  const nBars = full.length;
  const pageBar = full.findIndex((b) => b.some((i) => under(path, i.href)));
  const [wantedBar, setBar] = useState(Math.max(0, pageBar));
  // New page (or layout): the bar on show is the page's (adjusted during render).
  const barKey = `${path}|${pageBar}`;
  const [seenBarKey, setSeenBarKey] = useState(barKey);
  if (seenBarKey !== barKey) {
    setSeenBarKey(barKey);
    setBar(Math.max(0, pageBar));
  }
  const bar = Math.min(wantedBar, nBars - 1);

  const onBar = full[bar] ?? [];
  const active = pageBar === bar ? onBar.findIndex((i) => under(path, i.href)) : -1;
  const hasBack = bar > 0;
  const hasNext = bar < nBars - 1;

  const ctx = useNavContext();
  // Inside a section with items, the left arrow "closes" the context: the
  // usual nav comes back without leaving the page. Tapping the section's tab
  // opens it again.
  const [closed, setClosed] = useState(false);
  const [page, setPage] = useState(0);
  const ctxSection = ctx?.section ?? null;
  const [seenSection, setSeenSection] = useState(ctxSection);
  if (seenSection !== ctxSection) {
    setSeenSection(ctxSection);
    setClosed(false);
    setPage(0);
  }
  const inCtx = ctx !== null && !closed;
  // The page of items follows the open one.
  const activePos = ctx?.active ? ctx.items.findIndex((i) => i.id === ctx.active) : -1;
  const [seenActivePos, setSeenActivePos] = useState(activePos);
  if (seenActivePos !== activePos) {
    setSeenActivePos(activePos);
    if (activePos >= 0) setPage(Math.floor(activePos / PER_CONTEXT));
  }
  const ctxPages = ctx ? Math.max(1, Math.ceil(ctx.items.length / PER_CONTEXT)) : 1;
  const thisPage = Math.min(page, ctxPages - 1);
  const visible = ctx ? ctx.items.slice(thisPage * PER_CONTEXT, thisPage * PER_CONTEXT + PER_CONTEXT) : [];
  const visiblePos = ctx?.active ? visible.findIndex((i) => i.id === ctx.active) : -1;
  // Where the white cursor rests: on a section bar, the list ("list") or the
  // open item ("c0"…); on the usual bar, the page's tab ("i0"…).
  const restTarget = inCtx
    ? ctx?.active == null
      ? "list"
      : visiblePos >= 0
        ? `c${visiblePos}`
        : null
    : active >= 0 && !onBar[active]?.logo
      ? `i${active}`
      : null;

  /* ---- Shrink on scroll ---------------------------------------------------- */
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const scroller = document.querySelector<HTMLElement>("main.app-scroll");
    if (!scroller) return;
    let last = scroller.scrollTop;
    const onScroll = () => {
      const y = scroller.scrollTop;
      const dy = y - last;
      if (y < 24) setCompact(false);
      else if (dy > 6) setCompact(true);
      else if (dy < -6) setCompact(false);
      if (Math.abs(dy) > 6 || y < 24) last = y;
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    return () => scroller.removeEventListener("scroll", onScroll);
  }, []);
  const [seenPath, setSeenPath] = useState(path);
  if (seenPath !== path) {
    setSeenPath(path);
    setCompact(false);
  }

  /* ---- Cursor and targets: [back] icons [next] ----------------------------- */
  const pill = useRef<HTMLDivElement>(null);
  const drag = useRef<{
    finger: number;
    startX: number;
    moved: boolean;
    press: ReturnType<typeof setTimeout> | ReturnType<typeof setInterval> | null;
    repeat: boolean;
  } | null>(null);
  const noClick = useRef(false);
  const [dragAt, setDragAt] = useState<{ x: number; target: string; live: boolean } | null>(null);
  const [rest, setRest] = useState<{ x: number; width: number } | null>(null);
  const [arranging, setArranging] = useState(false);

  // Layout measures (offsetLeft/offsetWidth), not screen ones: the bar scales
  // when it shrinks and when it pops in, and screen measures would misplace
  // the cursor.
  const targets = () =>
    [...(pill.current?.querySelectorAll<HTMLElement>("[data-target]") ?? [])].map((el) => ({
      target: el.dataset.target!,
      x: el.offsetLeft + el.offsetWidth / 2,
      width: el.offsetWidth,
    }));
  const nearest = (x: number) => targets().reduce((m, a) => (Math.abs(a.x - x) < Math.abs(m.x - x) ? a : m));
  const local = (clientX: number) => {
    const el = pill.current;
    const r = el?.getBoundingClientRect();
    return el && r && r.width ? (clientX - r.left) * (el.offsetWidth / r.width) : 0;
  };

  useEffect(() => {
    const measure = () => {
      if (!pill.current) return;
      const a = restTarget ? targets().find((x) => x.target === restTarget) : null;
      setRest(a ? { x: a.x, width: a.width } : null);
      // A released drag hands the cursor back once the new tab is active.
      setDragAt((d) => (d && !d.live ? null : d));
    };
    measure();
    // Re-measure when the bar changes size (font loading, a name coming in).
    const obs = typeof ResizeObserver !== "undefined" && pill.current ? new ResizeObserver(measure) : null;
    if (obs && pill.current) obs.observe(pill.current);
    window.addEventListener("resize", measure);
    return () => {
      obs?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [restTarget, bar, bars, inCtx, thisPage, visible.length]);

  const choose = (target: string) => {
    // Section bar: the arrows page through the items (past either end, back
    // to the usual bar), "list" is the section's list, each item opens itself.
    if (inCtx && ctx) {
      if (target === "back") return thisPage > 0 ? setPage(thisPage - 1) : setClosed(true);
      if (target === "next") return thisPage < ctxPages - 1 ? setPage(thisPage + 1) : setClosed(true);
      if (target === "list") return ctx.onSelect(null);
      const picked = visible[Number(target.slice(1))];
      if (picked) ctx.onSelect(picked.id);
      return;
    }
    if (target === "back") setBar((b) => Math.max(0, b - 1));
    else if (target === "next") setBar((b) => Math.min(nBars - 1, b + 1));
    else {
      const it = onBar[Number(target.slice(1))];
      // The tab of the section you're in (with its bar closed) reopens that bar.
      if (it && ctx && it.id === ctx.section && under(path, it.href)) setClosed(false);
      else if (it && !under(path, it.href)) router.push(it.href);
    }
  };
  const chooseNow = useRef(choose);
  useEffect(() => {
    chooseNow.current = choose;
  });

  const stopPress = () => {
    const p = drag.current?.press;
    if (p) {
      clearTimeout(p as ReturnType<typeof setTimeout>);
      clearInterval(p as ReturnType<typeof setInterval>);
    }
  };
  const onPointerDown = (e: React.PointerEvent) => {
    setCompact(false);
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-target]");
    if (e.button !== 0 || !el) return;
    noClick.current = false;
    jumped.current = false;
    const target = el.dataset.target!;
    let press: ReturnType<typeof setTimeout> | ReturnType<typeof setInterval> | null = null;
    if (target === "next" || target === "back") {
      // Holding an arrow keeps stepping through the bars (or item pages).
      press = setInterval(() => {
        if (!drag.current) return clearInterval(press as ReturnType<typeof setInterval>);
        noClick.current = true;
        navigator.vibrate?.(8);
        chooseNow.current(target);
      }, 550);
    } else if (!inCtx && target.startsWith("i")) {
      // Long-press an icon (without moving): open the layout editor.
      press = setTimeout(() => {
        drag.current = null;
        noClick.current = true;
        setDragAt(null);
        setArranging(true);
        navigator.vibrate?.(12);
      }, 480);
    }
    drag.current = { finger: e.pointerId, startX: e.clientX, moved: false, press, repeat: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    // Only the finger that touched the bar counts.
    if (!d || d.finger !== e.pointerId) return;
    if (!d.moved && Math.abs(e.clientX - d.startX) < 8) return;
    if (!d.moved) {
      d.moved = true;
      stopPress();
      try {
        pill.current?.setPointerCapture(e.pointerId);
      } catch {
        /* pointer that can't be captured */
      }
    }
    const ts = targets();
    const x = Math.min(Math.max(local(e.clientX), ts[0].x), ts[ts.length - 1].x);
    setDragAt({ x, target: nearest(x).target, live: true });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d && d.finger !== e.pointerId) return;
    stopPress();
    drag.current = null;
    if (!d?.moved) return;
    noClick.current = true; // the release would otherwise click a link
    const a = nearest(local(e.clientX));
    // Dropping on the arrow that already stepped the bar doesn't step it again.
    if (jumped.current && (a.target === "next" || a.target === "back")) {
      jumped.current = false;
      setDragAt(null);
      return;
    }
    jumped.current = false;
    if (a.target.startsWith("i") || a.target.startsWith("c") || a.target === "list") {
      // The cursor stays on the chosen icon until the new page arrives.
      setDragAt({ x: a.x, target: a.target, live: false });
      setTimeout(() => setDragAt((x) => (x && !x.live ? null : x)), 1500);
    } else setDragAt(null);
    choose(a.target);
  };
  const onPointerCancel = () => {
    stopPress();
    drag.current = null;
    setDragAt(null);
  };

  // Safety net: if the finger lifts and the bar misses it, the cursor doesn't
  // stay stuck half way, on top of an arrow.
  useEffect(() => {
    const ended = (e: Event) => {
      if ("touches" in e && (e as TouchEvent).touches.length > 0) return;
      setTimeout(() => {
        if (!drag.current) return;
        stopPress();
        drag.current = null;
        setDragAt((d) => (d?.live ? null : d));
      }, 0);
    };
    const types = ["pointerup", "pointercancel", "touchend", "touchcancel"] as const;
    for (const t of types) window.addEventListener(t, ended, true);
    return () => {
      for (const t of types) window.removeEventListener(t, ended, true);
    };
  }, []);

  // With the dragged cursor parked on an arrow, the bar steps on, and keeps
  // stepping while it stays there: any tab is one gesture away.
  const jumped = useRef(false);
  const dragTarget = dragAt?.live ? dragAt.target : null;
  useEffect(() => {
    if (dragTarget !== "next" && dragTarget !== "back") return;
    const t = setTimeout(() => {
      jumped.current = true;
      navigator.vibrate?.(8);
      chooseNow.current(dragTarget);
    }, 550);
    return () => clearTimeout(t);
  }, [dragTarget, bar, thisPage, inCtx]);

  const dragging = !!dragAt?.live;
  const lit = dragAt ? dragAt.target : restTarget;
  const cursorX = dragAt?.x ?? rest?.x ?? null;
  // At rest the cursor is a pill the size of the tab (with its name); dragging, a circle.
  const cursorW = dragAt ? 54 : (rest?.width ?? 54);

  const pillProps = {
    ref: pill,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClickCapture: (e: React.MouseEvent) => {
      if (noClick.current) {
        e.preventDefault();
        e.stopPropagation();
        noClick.current = false;
      }
    },
    className:
      "bottom-nav-pill pointer-events-auto relative flex max-w-full touch-none select-none items-center gap-0.5 rounded-full bg-elevated/95 p-1 shadow-[0_6px_16px_-8px_rgba(15,12,41,0.35)] ring-1 ring-white/10 backdrop-blur transition-[transform,opacity] duration-200 [-webkit-touch-callout:none] dark:shadow-[0_18px_40px_-12px_rgba(15,12,41,0.55)]",
  };

  const cursor =
    cursorX !== null ? (
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute left-0 top-1/2 h-[54px] rounded-full bg-white",
          dragging
            ? "shadow-[0_6px_18px_-6px_rgba(0,0,0,0.5)]"
            : "transition-[transform,width] duration-300 ease-[cubic-bezier(.2,.9,.3,1.2)]"
        )}
        // Scale lives in the same transform, after the translate (a separate
        // `scale` would scale the translate too and overshoot the ends).
        style={{ width: cursorW, transform: `translate(${cursorX - cursorW / 2}px, -50%) scale(${dragging ? 1.1 : 1})` }}
      />
    ) : null;

  const arrow = (target: "back" | "next", label: string) => (
    <button
      type="button"
      data-target={target}
      aria-label={label}
      onClick={() => choose(target)}
      className={cn(ARROW, lit === target ? "text-[#0e0e10]" : "text-white/50")}
    >
      {target === "back" ? <ChevronLeft className="h-5 w-5" strokeWidth={2.25} /> : <ChevronRight className="h-5 w-5" strokeWidth={2.25} />}
    </button>
  );

  const shell = (label: string, children: React.ReactNode, animKey: string) => (
    <nav
      aria-label={label}
      className="pointer-events-none fixed inset-x-0 bottom-[var(--nav-bottom)] z-30 mx-auto flex max-w-[480px] origin-bottom justify-center px-2 transition-transform duration-[450ms] ease-[cubic-bezier(.2,.8,.2,1)]"
      style={{ transform: compact ? "scale(0.78)" : "none" }}
    >
      {/* The pill isn't remounted on a swap (the finger dragging the cursor
          would lose it): renaming the animation replays it instead. */}
      <div {...pillProps} style={{ animation: `${animKey} 220ms ease-out` }}>
        {cursor}
        {children}
      </div>
    </nav>
  );

  // Inside a section with items: the bar is only that section. [‹] goes back
  // to the usual bar (or the previous page of items), the section's icon is
  // its list, each item opens itself and [›] shows the next ones.
  if (ctx && inCtx) {
    const sec = ITEMS.find((i) => i.id === ctx.section);
    const onList = ctx.active === null;
    return shell(
      ctx.title,
      <>
        {arrow("back", thisPage > 0 ? "Anteriores" : "Voltar à barra principal")}
        <button
          type="button"
          data-target="list"
          aria-label={ctx.title}
          aria-current={onList ? "page" : undefined}
          onClick={() => choose("list")}
          className={cn(TAB, onList && !dragAt && "min-w-0 shrink pl-2.5 pr-3", lit === "list" ? "text-[#0e0e10]" : "text-white/65")}
        >
          {sec && <Glyph it={sec} logo={34} />}
          {onList && !dragAt && <span className={NAME}>{ctx.title}</span>}
        </button>
        {visible.map((c, n) => {
          const open = c.id === ctx.active;
          return (
            <button
              key={c.id}
              type="button"
              data-target={`c${n}`}
              aria-label={c.name}
              aria-current={open ? "page" : undefined}
              onClick={() => choose(`c${n}`)}
              className={cn(TAB, open && !dragAt && "min-w-0 shrink pl-2.5 pr-3", lit === `c${n}` ? "text-[#0e0e10]" : "text-white/65")}
            >
              <span className="shrink-0">
                <ContextFace c={c} />
              </span>
              {open && !dragAt && <span className={NAME}>{c.name}</span>}
              {!!c.unread && !open && (
                <span aria-label={`${c.unread} por ler`} className="absolute right-2 top-2.5 h-2 w-2 rounded-full bg-[#ff5a5f]" />
              )}
            </button>
          );
        })}
        {arrow("next", thisPage < ctxPages - 1 ? "Seguintes" : "Voltar à barra principal")}
      </>,
      `navSwap${thisPage % 2 ? "B" : ""}`
    );
  }

  return (
    <>
      {arranging && (
        <Arrange
          bars={bars}
          onChange={saveBars}
          onClose={() => setArranging(false)}
        />
      )}
      {shell(
        "Navegação",
        <>
          {hasBack && arrow("back", "Barra anterior")}
          {onBar.map((it, i) => {
            const isActive = i === active;
            // The GGV symbol has its own highlight (a ring); the cursor and name skip it.
            const named = isActive && !dragAt && !it.logo;
            return (
              <Link
                key={it.id}
                data-target={`i${i}`}
                draggable={false}
                href={it.href}
                aria-label={it.label}
                aria-current={isActive ? "page" : undefined}
                onClick={(e) => {
                  // The tab of the section you're in reopens its bar.
                  if (ctx && it.id === ctx.section && under(path, it.href)) {
                    e.preventDefault();
                    setClosed(false);
                  }
                }}
                className={cn(
                  TAB,
                  named && "min-w-0 shrink pl-2.5 pr-3",
                  it.logo && "mx-1 min-w-[52px]",
                  // The cursor is white in both themes, so the lit icon is always dark.
                  lit === `i${i}` ? "text-[#0e0e10]" : "text-white/65 hover:text-white"
                )}
              >
                <Glyph it={it} logo={44} ring={isActive && !dragAt} />
                {named && <span className={NAME}>{it.name}</span>}
              </Link>
            );
          })}
          {hasNext && arrow("next", "Barra seguinte")}
        </>,
        `navSwap${bar % 2 ? "B" : ""}`
      )}
    </>
  );
}

/** The layout editor: the bars on show; drag an icon to another bar, or onto another icon. */
function Arrange({ bars, onChange, onClose }: { bars: string[][]; onChange: (b: string[][]) => void; onClose: () => void }) {
  type Spot = { bar: number; pos: number | null };
  const [held, setHeld] = useState<{ finger: number; bar: number; pos: number; x: number; y: number } | null>(null);
  const [over, setOver] = useState<Spot | null>(null);

  // The spot under the finger: an icon (bar and position) or, off the icons, the whole bar.
  const spotAt = (x: number, y: number): Spot | null => {
    const els = document.elementsFromPoint(x, y) as HTMLElement[];
    const icon = els.find((e) => e.dataset?.pos !== undefined);
    if (icon) return { bar: Number(icon.dataset.bar), pos: Number(icon.dataset.pos) };
    const row = els.find((e) => e.dataset?.row !== undefined);
    return row ? { bar: Number(row.dataset.row), pos: null } : null;
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-end bg-black/45" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Arrumar a barra"
        onClick={(e) => e.stopPropagation()}
        onContextMenu={(e) => e.preventDefault()}
        className="nav-swap mx-auto w-full max-w-[480px] touch-none select-none rounded-t-[26px] bg-[#16161b] px-4 pt-[18px] pb-[calc(18px+env(safe-area-inset-bottom))] text-white [-webkit-touch-callout:none]"
        onPointerMove={(e) => {
          if (!held || held.finger !== e.pointerId) return;
          setHeld({ ...held, x: e.clientX, y: e.clientY });
          setOver(spotAt(e.clientX, e.clientY));
        }}
        onPointerUp={(e) => {
          if (!held || held.finger !== e.pointerId) return;
          const to = spotAt(e.clientX, e.clientY);
          if (to) {
            const next = moveInBars(bars, held, to);
            if (next !== bars) onChange(next);
          }
          setHeld(null);
          setOver(null);
        }}
        onPointerCancel={() => {
          setHeld(null);
          setOver(null);
        }}
      >
        <div className="flex items-center justify-between">
          <b className="text-[19px] font-semibold tracking-tight">Arrumar a barra</b>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-white px-4 py-2 text-[13.5px] font-bold text-[#0e0e10]"
          >
            Concluído
          </button>
        </div>
        <p className="mb-3.5 mt-1 text-[13px] text-white/70">
          Arrasta cada ícone para a barra onde o queres: cada barra leva até cinco e pode ficar com menos. Em cima de
          outro ícone da mesma barra, trocam de lugar.
        </p>
        {bars.map((ids, b) => {
          const fits = ids.length < PER_BAR;
          // The bar lights up when the icon coming from another one fits in it.
          const takes = !!held && held.bar !== b && over?.bar === b && fits;
          return (
            <div
              key={b}
              data-row={b}
              className={cn(
                "mb-2.5 grid min-h-[90px] grid-cols-[18px_repeat(5,minmax(0,1fr))] items-center gap-1.5 rounded-[22px] bg-white/[0.06] p-2",
                takes && "bg-[#c6f432]/15 shadow-[inset_0_0_0_2px_#c6f432]"
              )}
            >
              <span className="text-center text-[11px] text-white/45">{b + 1}</span>
              {ids.map((id, pos) => {
                const it = item(id);
                const isHeld = held?.bar === b && held.pos === pos;
                return (
                  <div
                    key={id}
                    data-bar={b}
                    data-pos={pos}
                    onPointerDown={(e) => {
                      setHeld({ finger: e.pointerId, bar: b, pos, x: e.clientX, y: e.clientY });
                      // With capture the panel gets the rest of the gesture even off the icon.
                      try {
                        e.currentTarget.closest<HTMLElement>("[role=dialog]")?.setPointerCapture(e.pointerId);
                      } catch {
                        /* pointer that can't be captured */
                      }
                    }}
                    className={cn(
                      "flex h-[74px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-white/[0.07] text-white/90",
                      isHeld && "opacity-25",
                      over?.bar === b && over.pos === pos && !isHeld && "bg-[#c6f432]/20 shadow-[inset_0_0_0_2px_#c6f432]"
                    )}
                  >
                    <Glyph it={it} size={22} logo={30} />
                    <small className="pointer-events-none max-w-full truncate px-1 text-[11px] font-semibold">{it.name}</small>
                  </div>
                );
              })}
              {ids.length === 0 && (
                <span className="pointer-events-none col-[2/-1] text-[12.5px] text-white/45">Barra vazia: não aparece</span>
              )}
            </div>
          );
        })}
        <button type="button" onClick={() => onChange(FACTORY)} className="mx-auto mt-1.5 block text-[13px] text-white/60">
          Repor a ordem de origem
        </button>
        {held && (
          <div
            className="pointer-events-none fixed z-[61] -ml-[30px] -mt-[30px] flex h-[60px] w-[60px] items-center justify-center rounded-full bg-white text-[#0e0e10] shadow-[0_10px_24px_rgba(0,0,0,0.4)]"
            style={{ left: held.x, top: held.y }}
          >
            <Glyph it={item(bars[held.bar][held.pos])} logo={40} />
          </div>
        )}
      </div>
    </div>
  );
}
