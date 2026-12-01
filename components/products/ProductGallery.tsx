"use client";

import { cn } from "cn";
import { ZoomIn } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";

import { ImageMorph } from "@/components/media/ImageMorph";
import { iconButtonClassName } from "@/components/ui/icon-button";

import { FramedImage, type FramedImageData } from "./FramedImage";
import { ImageLightbox } from "./ImageLightbox";

export type GalleryImage = FramedImageData & { name: string | null };

type Props = { images: GalleryImage[]; morphName: string };

/** View transition name that moves from the clicked thumbnail to the preview. */
const PICK = "gallery-pick";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Large preview with a row of thumbnails below. Clicking a thumbnail morphs
 * it into the preview; the selected thumbnail is outlined and its name underlined.
 * Clicking the preview opens it enlarged (ImageLightbox) to zoom in.
 */
export function ProductGallery({ images, morphName }: Props) {
  const [selected, setSelected] = useState(0);
  const [enlarged, setEnlarged] = useState<number | null>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const current = images[selected];
  if (!current) return null;

  /** Shares one transition name between the thumbnail (before) and the preview (after). */
  const select = (index: number, thumb: HTMLElement) => {
    const preview = previewRef.current;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (index === selected || !preview || reduced || !document.startViewTransition) {
      setSelected(index);
      return;
    }
    thumb.style.viewTransitionName = PICK;
    const transition = document.startViewTransition(async () => {
      thumb.style.viewTransitionName = "";
      flushSync(() => setSelected(index));
      preview.style.viewTransitionName = PICK;
      // Wait for the large image so the morph lands on the new picture.
      await Promise.race([preview.querySelector("img")?.decode(), wait(1500)]).catch(() => {});
    });
    void transition.finished.finally(() => {
      preview.style.viewTransitionName = "";
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <ImageMorph name={morphName}>
        <div ref={previewRef} className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
          <button
            type="button"
            onClick={() => setEnlarged(selected)}
            aria-label={`Enlarge image: ${current.name || current.alt}`}
            className="group relative block w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-azure"
          >
            <FramedImage image={current} sizes="(min-width: 1024px) 55vw, 100vw" eager />
            <span aria-hidden="true" className={cn(iconButtonClassName({ overlay: true }), "absolute bottom-3 right-3")}>
              <ZoomIn className="size-5" />
            </span>
          </button>
        </div>
      </ImageMorph>
      <ImageLightbox
        images={images}
        index={enlarged}
        onIndexChange={(index) => {
          setEnlarged(index);
          setSelected(index);
        }}
        onClose={() => setEnlarged(null)}
      />
      {images.length > 1 && (
        <ul className="grid grid-cols-3 gap-4 sm:grid-cols-4">
          {images.map((image, index) => {
            const active = index === selected;
            return (
              <li key={index}>
                <button
                  type="button"
                  onClick={(event) => select(index, event.currentTarget.firstElementChild as HTMLElement)}
                  aria-pressed={active}
                  aria-label={`Show image: ${image.name || image.alt}`}
                  className="group flex w-full cursor-pointer flex-col gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-azure focus-visible:ring-offset-2"
                >
                  <span
                    className={cn(
                      "block overflow-hidden rounded-lg border bg-card shadow-card transition-colors",
                      active ? "border-gold ring-2 ring-gold" : "border-border group-hover:border-gold/60",
                    )}
                  >
                    <FramedImage image={{ ...image, alt: "" }} sizes="(min-width: 640px) 15vw, 33vw" />
                  </span>
                  {image.name && (
                    <span
                      className={cn(
                        "text-center text-sm underline-offset-4",
                        active ? "font-medium text-foreground underline decoration-gold decoration-2" : "text-muted-foreground",
                      )}
                    >
                      {image.name}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
