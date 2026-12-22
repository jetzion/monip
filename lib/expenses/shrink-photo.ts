/** Vercel refuses requests above 4.5 MB; this leaves room for the rest of the form. */
export const MAX_UPLOAD_BYTES = 4_000_000;
/** The server keeps receipts at most this large (collections/Receipts.ts). */
const MAX_SIDE = 2400;
const SMALL_ENOUGH = 1_000_000;

/** The size that fits within `max` on both sides, keeping the shape; never larger than the original. */
export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/** A phone photo as an upright JPEG small enough to upload; small photos and PDFs are unchanged. */
export async function shrinkPhoto(file: File): Promise<File> {
  if (file.type === "application/pdf") {
    if (file.size > MAX_UPLOAD_BYTES) throw new Error("This PDF is larger than 4 MB. Save a smaller copy, or photograph the receipt.");
    return file;
  }
  if (file.size <= SMALL_ENOUGH) return file;
  const photo = await createImageBitmap(file).catch(() => null);
  if (!photo) throw new Error("This photo cannot be opened here. Use a JPEG, PNG, or WebP image, or a PDF.");
  const canvas = document.createElement("canvas");
  Object.assign(canvas, fitWithin(photo.width, photo.height, MAX_SIDE));
  const context = canvas.getContext("2d")!;
  // JPEG has no transparency: without this, see-through areas turn black.
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(photo, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
  if (!blob || blob.size > MAX_UPLOAD_BYTES) throw new Error("This photo is too large. Take it again at a lower size.");
  return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.jpg`, { type: "image/jpeg" });
}
