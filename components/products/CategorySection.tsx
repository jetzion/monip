"use client";

import { cn } from "cn";
import { ChevronDown } from "lucide-react";
import { useState } from "react";

import { SectionHeading } from "@/components/content/SectionHeading";
import { iconButtonClassName } from "@/components/ui/icon-button";

type Props = {
  id: number;
  title: string;
  count: number;
  children: React.ReactNode;
};

/** A catalog category: heading, product count, and a button that collapses or expands its products. */
export function CategorySection({ id, title, count, children }: Props) {
  const [open, setOpen] = useState(true);
  const headingId = `category-${id}`;
  const productsId = `category-${id}-products`;
  return (
    <section aria-labelledby={headingId}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b border-border pb-4">
        <SectionHeading id={headingId} className="text-2xl sm:text-3xl">
          {title}
        </SectionHeading>
        <div className="flex items-center gap-2">
          <p className="text-sm text-muted-foreground">
            {count} {count === 1 ? "product" : "products"}
          </p>
          <button
            type="button"
            aria-expanded={open}
            aria-controls={productsId}
            onClick={() => setOpen(!open)}
            className={iconButtonClassName()}
          >
            <ChevronDown
              aria-hidden="true"
              className={cn("size-4 transition-transform motion-reduce:transition-none", !open && "-rotate-90")}
            />
            <span className="sr-only">Show {title} products</span>
          </button>
        </div>
      </div>
      <div id={productsId} hidden={!open}>
        {children}
      </div>
    </section>
  );
}
