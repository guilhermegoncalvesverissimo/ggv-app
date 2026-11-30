"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  Clapperboard,
  FolderKanban,
  Languages,
  MessageCircle,
  Newspaper,
  Plane,
  Users,
  UtensilsCrossed,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { HeartsIcon } from "@/components/icons/HeartsIcon";
import { cn } from "@/lib/utils";

type Tab = {
  href: string;
  label: string;
  icon: LucideIcon | typeof HeartsIcon;
};

/** Lazer: a small app inside the app, with its own nav. */
const LAZER_TABS: Tab[] = [
  { href: "/restaurantes", label: "Restaurantes", icon: UtensilsCrossed },
  { href: "/viagens", label: "Viagens", icon: Plane },
  { href: "/dobragem", label: "Vídeos em português", icon: Languages },
  { href: "/series", label: "Séries e filmes", icon: Clapperboard },
];

const MAIN_TABS: Tab[] = [
  { href: "/noticias", label: "Notícias", icon: Newspaper },
  { href: "/networking", label: "Networking", icon: Users },
  { href: "/chat", label: "Notas", icon: MessageCircle },
  { href: "/finance", label: "Wallet", icon: Wallet },
  { href: "/projects", label: "Projetos", icon: FolderKanban },
  { href: LAZER_TABS[0].href, label: "Lazer", icon: HeartsIcon },
];

const under = (pathname: string, href: string) =>
  pathname === href || pathname.startsWith(`${href}/`);

const inLazer = (pathname: string) => LAZER_TABS.some((t) => under(pathname, t.href));

// Where each side was left, so the hearts reopen the last Lazer tab and the
// back button returns to the main tab you came from.
const LAST_MAIN = "ggv:nav:last-main";
const LAST_LAZER = "ggv:nav:last-lazer";

function read(key: string, fallback: string): string {
  try {
    return window.sessionStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const lazer = inLazer(pathname);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(lazer ? LAST_LAZER : LAST_MAIN, pathname);
    } catch {
      /* private mode */
    }
  }, [pathname, lazer]);

  const open = (key: string, fallback: string) => router.push(read(key, fallback));
  const goTo = (key: string, fallback: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    open(key, fallback);
  };

  const tabs = lazer ? LAZER_TABS : MAIN_TABS;
  const activeIndex = tabs.findIndex(
    ({ href }) => under(pathname, href) || (pathname === "/" && href === "/noticias")
  );

  /* ---- Shrink on scroll (Instagram / iOS 26 style) ----------------------
   * Scrolling the page down zooms the bar out (towards its bottom edge); any
   * scroll up, reaching the top, a page change or touching the bar brings
   * it back. Driven by the page's scroll box (<main class="app-scroll">). */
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
  // New page: full size again (adjusted during render, not in an effect).
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setCompact(false);
  }

  /* ---- Drag the white "cursor" across the tabs -------------------------
   * Press anywhere on the tabs and slide: the white circle follows the
   * finger, the icon under it lights up, and letting go opens that tab. A
   * plain tap still goes through the links' own click. */
  const pill = useRef<HTMLDivElement>(null);
  const tabEls = useRef<(HTMLAnchorElement | null)[]>([]);
  const drag = useRef<{ startX: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  // While dragging: circle centre (px from the pill's left) and the tab under it.
  // `live` is false once released: the circle then glides to the chosen tab
  // and stays there until the new page becomes the active one.
  const [dragAt, setDragAt] = useState<{ x: number; i: number; live: boolean } | null>(null);
  const [rest, setRest] = useState<number | null>(null); // circle centre at the active tab

  // Screen px → the pill's own px. While the bar is shrunk (compact) the
  // screen rects are scaled but the circle moves in unscaled pixels.
  const unscale = () => {
    const el = pill.current;
    const w = el?.getBoundingClientRect().width;
    return el && w ? el.offsetWidth / w : 1;
  };
  const centres = () => {
    const box = pill.current?.getBoundingClientRect();
    const k = unscale();
    // Only this bar's tabs: after switching main ⇄ Lazer the ref array still
    // holds the other bar's extra (now detached) links, which measured as
    // off-screen and dragged the circle out of the pill.
    return tabEls.current.slice(0, tabs.length).map((el) => {
      const r = el?.getBoundingClientRect();
      return box && r ? (r.left - box.left + r.width / 2) * k : 0;
    });
  };
  const nearest = (x: number) => {
    const cs = centres();
    let best = 0;
    cs.forEach((c, i) => {
      if (Math.abs(c - x) < Math.abs(cs[best] - x)) best = i;
    });
    return best;
  };

  // Where the circle rests: measured after layout (and on resize / mode swap).
  useEffect(() => {
    const measure = () => {
      setRest(activeIndex >= 0 ? centres()[activeIndex] ?? null : null);
      // A released drag hands the circle back once the new tab is active -
      // in the same update as the new resting spot, so it never jumps back.
      setDragAt((d) => (d && !d.live ? null : d));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- centres() only reads refs + `tabs`, which follows `lazer`
  }, [activeIndex, lazer]);


  const toLocal = (clientX: number) =>
    (clientX - (pill.current?.getBoundingClientRect().left ?? 0)) * unscale();

  const onPointerDown = (e: React.PointerEvent) => {
    setCompact(false);
    if (e.button !== 0 || !(e.target as HTMLElement).closest("[data-tab]")) return;
    drag.current = { startX: e.clientX, moved: false };
    suppressClick.current = false;
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    if (!d.moved && Math.abs(e.clientX - d.startX) < 8) return;
    if (!d.moved) {
      d.moved = true;
      pill.current?.setPointerCapture(e.pointerId);
    }
    const cs = centres();
    const x = Math.min(Math.max(toLocal(e.clientX), cs[0]), cs[cs.length - 1]);
    setDragAt({ x, i: nearest(x), live: true });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d?.moved) return;
    suppressClick.current = true; // the release would otherwise click a link
    const i = nearest(toLocal(e.clientX));
    const { href, icon } = tabs[i];
    // Leave the circle on the chosen tab until the route catches up.
    setDragAt({ x: centres()[i], i, live: false });
    setTimeout(() => setDragAt((d) => (d && !d.live ? null : d)), 1500); // safety net
    if (i === activeIndex) return;
    if (!lazer && icon === HeartsIcon) open(LAST_LAZER, href);
    else router.push(href);
  };
  const onPointerCancel = () => {
    drag.current = null;
    setDragAt(null);
  };

  const dragging = !!dragAt?.live;
  const lit = dragAt?.i ?? activeIndex;
  const circleX = dragAt?.x ?? rest;

  // Light mode gets a short, faint shadow: the dark-theme one reaches ~45px
  // below the pill, into iOS's home-indicator area, where it shows as a grey
  // glow. Masking that area with an opaque strip only cut the glow off in a
  // hard horizontal line, so the shadow itself is kept small instead.
  return (
    <nav
      aria-label={lazer ? "Navegação Lazer" : "Navegação principal"}
      className="pointer-events-none fixed inset-x-0 bottom-[var(--nav-bottom)] z-30 mx-auto flex max-w-[480px] origin-bottom justify-center px-5 transition-transform duration-[450ms] ease-[cubic-bezier(.2,.8,.2,1)]"
      // Zoom out towards the bottom edge, like iOS 26 tab bars. No extra
      // sinking: the bar already sits low and would get cut off.
      style={{ transform: compact ? "scale(0.78)" : "none" }}
    >
      <div
        // Remount on mode change so the swap plays the enter animation.
        key={lazer ? "lazer" : "main"}
        ref={pill}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onClickCapture={(e) => {
          if (suppressClick.current) {
            e.preventDefault();
            e.stopPropagation();
            suppressClick.current = false;
          }
        }}
        className="bottom-nav-pill nav-swap pointer-events-auto relative flex touch-none select-none items-center gap-0 rounded-full bg-elevated/95 p-1 shadow-[0_6px_16px_-8px_rgba(15,12,41,0.35)] dark:shadow-[0_18px_40px_-12px_rgba(15,12,41,0.55)] ring-1 ring-white/10 backdrop-blur transition-[transform,opacity] duration-200"
      >
        {circleX !== null && (
          <span
            aria-hidden
            className={cn(
              "pointer-events-none absolute left-0 top-1/2 h-[54px] w-[54px] rounded-full bg-white",
              dragging
                ? "shadow-[0_6px_18px_-6px_rgba(0,0,0,0.5)]"
                : "transition-transform duration-300 ease-[cubic-bezier(.2,.9,.3,1.2)]"
            )}
            // Scale lives in the same transform, after the translate. With the
            // separate `scale` property (Tailwind's scale-110) the browser
            // scales the translate too, so the circle drifted ahead of the
            // finger and overshot the pill at the ends.
            style={{ transform: `translate(${circleX - 27}px, -50%) scale(${dragging ? 1.1 : 1})` }}
          />
        )}
        {lazer && (
          <>
            <Link
              href="/noticias"
              onClick={goTo(LAST_MAIN, "/noticias")}
              aria-label="Voltar ao menu principal"
              className="flex h-[54px] w-[54px] items-center justify-center rounded-full text-white/65 transition hover:text-white"
            >
              <ChevronLeft className="h-6 w-6" strokeWidth={2} />
            </Link>
            <span aria-hidden className="mx-0.5 h-6 w-px bg-white/15" />
          </>
        )}
        {tabs.map(({ href, label, icon: Icon }, i) => {
          const isLazerEntry = !lazer && Icon === HeartsIcon;
          const active = i === activeIndex;
          return (
            <Link
              key={label}
              ref={(el) => {
                tabEls.current[i] = el;
              }}
              data-tab
              draggable={false}
              href={href}
              onClick={isLazerEntry ? goTo(LAST_LAZER, href) : undefined}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative z-10 flex h-[54px] w-[54px] items-center justify-center rounded-full transition-colors duration-150",
                // The circle under the lit tab is always white in both themes,
                // so its icon must always be dark - `text-ink` would invert to
                // white in dark mode and vanish.
                i === lit ? "text-[#0e0e10]" : "text-white/65 hover:text-white"
              )}
            >
              <Icon className="h-6 w-6" strokeWidth={2} />
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
