import sharp from "sharp";

export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIDE = 1568;

/** A picture as a JPEG, small enough for the AI and the PDF. */
export const toJpeg = (bytes: Buffer) =>
  sharp(bytes).rotate().resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" }).jpeg({ quality: 85 }).toBuffer();
