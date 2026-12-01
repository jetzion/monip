"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "cn";
import { useEffect, useRef, useState } from "react";

type Props = {
  label: string;
  children: React.ReactNode;
};

const arrowClassName =
  "flex size-8 shrink-0 items-center justify-center rounded-full border border-border bg-white text-navy transition-colors hover:border-primary/50 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

/**
 * One row of tags at their natural width (e.g. catalog categories); scrolls
 * sideways when they do not fit, with an arrow floating over each end that
 * has more to show, so the tags line up with the page and never shift.
 */
export function TagScroller({ label, children }: Props) {
  const list = useRef<HTMLUListElement>(null);
  const [state, setState] = useState({ overflow: false, start: true, end: true });

  const measure = () => {
    const el = list.current;
    if (!el) return;
    setState({
      overflow: el.scrollWidth > el.clientWidth + 1,
      start: el.scrollLeft <= 1,
      end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
    });
  };

  // Bring the selected tag into view on load, and re-measure when the row resizes.
  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const active = el.querySelector<HTMLElement>("[aria-current='page']")?.parentElement;
    if (active && active.offsetLeft + active.offsetWidth > el.clientWidth) {
      el.scrollLeft = active.offsetLeft - 48; // clear of the left arrow
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, []);

  const scrollBy = (direction: 1 | -1) => {
    list.current?.scrollBy({ left: direction * list.current.clientWidth * 0.8, behavior: "smooth" });
  };

  /** An arrow on a white fade, over the end of the row that has more tags. */
  const arrow = (direction: 1 | -1) => (
    <div
      className={cn(
        "pointer-events-none absolute inset-y-0 flex items-center from-white via-white to-transparent",
        direction === 1 ? "right-0 bg-gradient-to-l pl-8" : "left-0 bg-gradient-to-r pr-8",
      )}
    >
      <button
        type="button"
        aria-label={`${direction === 1 ? "Next" : "Previous"} ${label}`}
        className={cn(arrowClassName, "pointer-events-auto")}
        onClick={() => scrollBy(direction)}
      >
        {direction === 1 ? <ChevronRight className="size-4" aria-hidden /> : <ChevronLeft className="size-4" aria-hidden />}
      </button>
    </div>
  );

  return (
    <div className="relative">
      <ul
        ref={list}
        aria-label={label.charAt(0).toUpperCase() + label.slice(1)}
        onScroll={measure}
        className="relative flex snap-x scroll-px-12 gap-2 overflow-x-auto [scrollbar-width:none]"
      >
        {children}
      </ul>
      {state.overflow && !state.start && arrow(-1)}
      {state.overflow && !state.end && arrow(1)}
    </div>
  );
}
