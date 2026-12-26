import path from "node:path";

import type { CollectionBeforeOperationHook } from "payload";

import { refusal } from "../expenses/hooks";

export const MAX_FILE_MB = 25;
export const MAX_FILES = 30;

/**
 * What is accepted, and the type each is stored as: browsers send many of these without one.
 * iPhones convert HEIC photos to JPEG when a file field does not accept HEIC.
 */
const TYPES: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".svg": "image/svg+xml",
  ".ai": "application/postscript",
  ".eps": "application/postscript",
  ".step": "text/plain",
  ".stp": "text/plain",
  ".dxf": "text/plain",
  ".dwg": "image/vnd.dwg",
};

/** The types Payload may find in a file's content (EPS has its own), and the extensions, which the browser's file picker needs. */
export const CONCEPT_MIME_TYPES = [...new Set(Object.values(TYPES)), "application/eps", ...Object.keys(TYPES)];

export const WRONG_TYPE = "Use a JPG, PNG, WebP, PDF, SVG, AI, EPS, STEP, DXF, or DWG file.";
export const TOO_LARGE = `Files can be up to ${MAX_FILE_MB} MB.`;
/** The type a file is stored as, from its name; undefined when it is not accepted. */
export const storedType = (filename: string): string | undefined => TYPES[path.extname(filename).toLowerCase()];

/** Refuses other kinds of files, and files that are too large. */
export const checkConceptFile: CollectionBeforeOperationHook = ({ args, req }) => {
  if (!req.file) return args;
  const type = storedType(req.file.name);
  if (!type) throw refusal(WRONG_TYPE, 400);
  if (req.file.size > MAX_FILE_MB * 1024 * 1024) throw refusal(TOO_LARGE, 400);
  req.file.mimetype = type;
  return args;
};
