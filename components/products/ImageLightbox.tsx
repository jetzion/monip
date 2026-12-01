"use client";

import { cn } from "cn";
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from "lucide-react";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { iconButtonClassName } from "@/components/ui/icon-button";

import type { GalleryImage } from "./ProductGallery";

type Props = {
  images: GalleryImage[];
  /** Index of the image to show; null keeps the lightbox closed. */
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
};

/** Where to centre the zoomed photo, as fractions of its width and height. */
type Focus = { x: number; y: number };

/**
 * Enlarged view of the whole, uncropped product photos: a panel 70% of the window over
 * the dimmed page (full screen on phones); a click outside closes it. Arrows (and the arrow
 * keys) step through the gallery; clicking the photo, or the zoom button, shows
 * it at its original size, never larger, centred where it was clicked. Phones
 * can also pinch to zoom. Esc or the close button closes it.
 */
export function ImageLightbox({ images, index, onIndexChange, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const [focus, setFocus] = useState<Focus | null>(null);
  const image = index === null ? undefined : images[index];
  const zoomed = focus !== null;
  const many = images.length > 1;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (image && !dialog.open) dialog.showModal();
    if (!image && dialog.open) dialog.close();
  }, [image]);

  // Freeze the page behind while open, so the wheel over the backdrop does not scroll it.
  const open = image !== undefined;
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = "";
    };
  }, [open]);

  // Scroll the zoomed photo so the clicked point is in the middle of the view.
  useLayoutEffect(() => {
    const view = viewRef.current;
    if (!view || !focus || !image) return;
    view.scrollLeft = focus.x * image.width - view.clientWidth / 2;
    view.scrollTop = focus.y * image.height - view.clientHeight / 2;
  }, [focus, image]);

  const show = (next: number) => {
    setFocus(null);
    onIndexChange((next + images.length) % images.length);
  };

  /** Zooming helps only when the photo is larger than the view. */
  const toggleZoom = (at: Focus = { x: 0.5, y: 0.5 }) => {
    const view = viewRef.current;
    const larger = Boolean(view && image && (image.width > view.clientWidth || image.height > view.clientHeight));
    setFocus(zoomed || !larger ? null : at);
  };

  const close = () => {
    setFocus(null);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label={image ? `Product image: ${image.name || image.alt}` : "Product image"}
      onClose={close}
      // A click on the backdrop targets the dialog itself; its content covers the rest.
      onClick={(event) => event.target === event.currentTarget && dialogRef.current?.close()}
      onKeyDown={(event) => {
        // While zoomed, the arrow keys pan the photo instead.
        if (!many || zoomed || index === null) return;
        if (event.key === "ArrowLeft") show(index - 1);
        if (event.key === "ArrowRight") show(index + 1);
      }}
      className="m-0 hidden h-dvh max-h-none w-screen max-w-none flex-col overflow-hidden bg-white text-navy backdrop:bg-navy/60 open:flex sm:m-auto sm:h-[70vh] sm:w-[70vw] sm:rounded-xl sm:shadow-card"
    >
      {image && index !== null && (
        <>
          <div className="flex items-center gap-2 border-b border-border px-3 py-2 sm:px-4">
            <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground" aria-live="polite">
              {many && `${index + 1} / ${images.length}`}
              {image.name && <span className="ml-3 font-medium text-navy">{image.name}</span>}
            </p>
            <button
              type="button"
              onClick={() => toggleZoom()}
              aria-pressed={zoomed}
              className={iconButtonClassName()}
            >
              {zoomed ? <ZoomOut aria-hidden="true" className="size-5" /> : <ZoomIn aria-hidden="true" className="size-5" />}
              <span className="sr-only">Zoom</span>
            </button>
            <button type="button" onClick={() => dialogRef.current?.close()} className={iconButtonClassName()}>
              <X aria-hidden="true" className="size-5" />
              <span className="sr-only">Close</span>
            </button>
          </div>

          <div className="relative min-h-0 flex-1">
            <div ref={viewRef} className="flex size-full overflow-auto overscroll-contain">
              <Image
                key={image.url}
                src={image.url}
                alt={image.alt}
                width={image.width}
                height={image.height}
                sizes={zoomed ? `${image.width}px` : "100vw"}
                loading="eager"
                onClick={(event) => {
                  const rect = event.currentTarget.getBoundingClientRect();
                  toggleZoom({ x: (event.clientX - rect.left) / rect.width, y: (event.clientY - rect.top) / rect.height });
                }}
                className={cn(
                  "m-auto bg-white",
                  zoomed ? "max-w-none cursor-zoom-out" : "max-h-full w-auto max-w-full object-contain cursor-zoom-in",
                )}
                style={zoomed ? { width: image.width, height: image.height } : undefined}
              />
            </div>
            {many && (
              <>
                <button
                  type="button"
                  onClick={() => show(index - 1)}
                  className={cn(iconButtonClassName({ overlay: true }), "absolute left-3 top-1/2 -translate-y-1/2")}
                >
                  <ChevronLeft aria-hidden="true" className="size-5" />
                  <span className="sr-only">Previous image</span>
                </button>
                <button
                  type="button"
                  onClick={() => show(index + 1)}
                  className={cn(iconButtonClassName({ overlay: true }), "absolute right-3 top-1/2 -translate-y-1/2")}
                >
                  <ChevronRight aria-hidden="true" className="size-5" />
                  <span className="sr-only">Next image</span>
                </button>
              </>
            )}
          </div>
        </>
      )}
    </dialog>
  );
}
