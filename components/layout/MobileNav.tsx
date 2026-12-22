"use client";

import { Menu, X } from "lucide-react";
import { startTransition, useEffect, useState, ViewTransition } from "react";

import { iconButtonClassName } from "@/components/ui/icon-button";

import { NavLinks } from "./NavLinks";

type Props = { items: { href: string; label: string }[] };

/** Disclosure menu for small screens; drops open, retracts on close, and closes on Escape or navigation. */
export function MobileNav({ items }: Props) {
  const [open, setOpen] = useState(false);
  const toggle = (next: boolean) => startTransition(() => setOpen(next));

  // Always listening, so Escape pressed while the menu is still opening closes it too.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) =>
      event.key === "Escape" && startTransition(() => setOpen(false));
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-nav"
        onClick={() => toggle(!open)}
        className={iconButtonClassName()}
      >
        {open ? <X aria-hidden="true" className="size-5" /> : <Menu aria-hidden="true" className="size-5" />}
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
      </button>
      {open && (
        <ViewTransition exit="menu-close" default="none">
          <nav
            id="mobile-nav"
            aria-label="Main"
            className="mobile-menu absolute inset-x-0 top-full z-40 border-b border-border bg-white shadow-card"
          >
            <div className="mx-auto max-w-6xl px-4 py-2 sm:px-6">
              <NavLinks
                items={[...items, { href: "/contact", label: "Discuss a project" }]}
                onNavigate={() => setOpen(false)}
                variant="mobile"
              />
            </div>
          </nav>
        </ViewTransition>
      )}
    </div>
  );
}
