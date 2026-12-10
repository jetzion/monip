import { revalidatePath } from "next/cache";
import type {
  CollectionAfterChangeHook,
  CollectionAfterDeleteHook,
  GlobalAfterChangeHook,
  PayloadRequest,
} from "payload";

import { affectsPublicSite } from "../lib/publish-state";
import type { Product } from "../payload-types";

/** Scripts outside Next.js (e.g. the seed) set this to skip revalidation. */
const skip = (req: PayloadRequest) => Boolean(req.context.disableRevalidate);

const revalidateProductPaths = (...slugs: (string | null | undefined)[]) => {
  revalidatePath("/");
  revalidatePath("/products");
  revalidatePath("/sitemap.xml");
  for (const slug of new Set(slugs)) {
    if (slug) revalidatePath(`/products/${slug}`);
  }
};

export const revalidateProduct: CollectionAfterChangeHook<Product> = ({
  doc,
  previousDoc,
  req,
}) => {
  if (!skip(req) && affectsPublicSite(doc, previousDoc)) {
    revalidateProductPaths(doc.slug, previousDoc?.slug);
  }
  return doc;
};

export const revalidateDeletedProduct: CollectionAfterDeleteHook<Product> = ({ doc, req }) => {
  if (!skip(req)) revalidateProductPaths(doc.slug);
  return doc;
};

/** Content that can change site navigation (services, pages) refreshes every page. */
export const revalidateSite: CollectionAfterChangeHook = ({ doc, previousDoc, req }) => {
  if (!skip(req) && affectsPublicSite(doc, previousDoc)) revalidatePath("/", "layout");
  return doc;
};

export const revalidateSiteOnDelete: CollectionAfterDeleteHook = ({ doc, req }) => {
  if (!skip(req)) revalidatePath("/", "layout");
  return doc;
};

/** Category names appear on every product page, so refresh them all. */
export const revalidateCategories: CollectionAfterChangeHook = ({ doc, req }) => {
  if (!skip(req)) {
    revalidatePath("/");
    revalidatePath("/products", "layout");
  }
  return doc;
};

export const revalidateDeletedCategory: CollectionAfterDeleteHook = ({ doc, req }) => {
  if (!skip(req)) {
    revalidatePath("/");
    revalidatePath("/products", "layout");
  }
  return doc;
};

export const revalidateHome: GlobalAfterChangeHook = ({ doc, previousDoc, req }) => {
  if (!skip(req) && affectsPublicSite(doc, previousDoc)) revalidatePath("/");
  return doc;
};

/** Chat invitation settings appear on most pages, so refresh them all. */
export const revalidateSiteGlobal: GlobalAfterChangeHook = ({ doc, req }) => {
  if (!skip(req)) revalidatePath("/", "layout");
  return doc;
};

/**
 * A replaced file gets a new URL (`?v=<_objectKey>`, lib/media/versioned-url.ts), so pages
 * that show it must be rebuilt; new media and text edits (alt, name) leave them alone.
 */
export const revalidateReplacedMedia: CollectionAfterChangeHook = ({ doc, previousDoc, operation, req }) => {
  const replaced =
    operation === "update" && (doc._objectKey !== previousDoc?._objectKey || doc.filename !== previousDoc?.filename);
  if (!skip(req) && replaced) revalidatePath("/", "layout");
  return doc;
};
