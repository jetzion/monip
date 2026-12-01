"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { useEffect, useRef, useState } from "react";

type Props = {
  /** Number of tags; arrows appear only when there are more than fit. */
  count: number;
  label: string;
  children: React.ReactNode;
};

/** Tags that fit in one row: phones, tablets (sm), desktops (lg); matches `tagItemClassName`. */
export const TAGS_PER_ROW = { base: 4, sm: 6, lg: 8 };

/** Shows the arrows only at screen sizes where the tags do not all fit. */
function arrowDisplay(count: number) {
  if (count > TAGS_PER_ROW.lg) return "flex";
  if (count > TAGS_PER_ROW.sm) return "flex lg:hidden";
  if (count > TAGS_PER_ROW.base) return "flex sm:hidden";
  return null;
}

const arrowClassName =
  "size-7 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white transition-colors hover:bg-white/20 active:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-navy disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-white/10";

/** One row of tags (e.g. catalog categories), as many across as `TAGS_PER_ROW` allows; scrolls sideways when there are more. */
export function TagScroller({ count, label, children }: Props) {
  const list = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const display = arrowDisplay(count);

  const updateEdges = () => {
    const el = list.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft <= 1, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 });
  };

  // Bring the selected tag into view when the page loads.
  useEffect(() => {
    const el = list.current;
    const active = el?.querySelector<HTMLElement>("[aria-current='page']")?.parentElement;
    if (el && active && active.offsetLeft + active.offsetWidth > el.clientWidth) {
      el.scrollLeft = active.offsetLeft;
    }
    updateEdges();
  }, []);

  const scrollBy = (direction: 1 | -1) => {
    list.current?.scrollBy({ left: direction * list.current.clientWidth, behavior: "smooth" });
  };

  return (
    <div className="flex items-center gap-2">
      {display && (
        <button
          type="button"
          aria-label={`Previous ${label}`}
          className={cn(display, arrowClassName)}
          disabled={edges.start}
          onClick={() => scrollBy(-1)}
        >
          <ChevronLeft className="size-4" aria-hidden />
        </button>
      )}
      <ul
        ref={list}
        aria-label={label.charAt(0).toUpperCase() + label.slice(1)}
        onScroll={updateEdges}
        className="relative flex min-w-0 flex-1 snap-x snap-mandatory gap-2 overflow-x-auto [scrollbar-width:none]"
      >
        {children}
      </ul>
      {display && (
        <button
          type="button"
          aria-label={`Next ${label}`}
          className={cn(display, arrowClassName)}
          disabled={edges.end}
          onClick={() => scrollBy(1)}
        >
          <ChevronRight className="size-4" aria-hidden />
        </button>
      )}
    </div>
  );
}
