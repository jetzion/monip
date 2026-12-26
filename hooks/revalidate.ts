import { revalidatePath } from "next/cache";
import { after } from "next/server";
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

type Target = [path: string, type?: "layout"];
const SECOND_REFRESH_MS = 10_000;

/**
 * Rebuilds pages on their next visit, and once more a little later: Next.js keeps a page whose
 * rebuild was already running, with the old content, when this change was saved (PLAN.md, 2026-12-26).
 */
function refresh(...targets: Target[]) {
  const revalidate = () => targets.forEach(([path, type]) => revalidatePath(path, type));
  revalidate();
  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, SECOND_REFRESH_MS));
    revalidate();
  });
}

const revalidateProductPaths = (...slugs: (string | null | undefined)[]) => {
  const products = [...new Set(slugs)].filter(Boolean).map((slug) => `/products/${slug}`);
  refresh(...["/", "/products", "/sitemap.xml", ...products].map((path): Target => [path]));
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
  if (!skip(req) && affectsPublicSite(doc, previousDoc)) refresh(["/", "layout"]);
  return doc;
};

export const revalidateSiteOnDelete: CollectionAfterDeleteHook = ({ doc, req }) => {
  if (!skip(req)) refresh(["/", "layout"]);
  return doc;
};

/** Category names appear on every product page, so refresh them all. */
export const revalidateCategories: CollectionAfterChangeHook = ({ doc, req }) => {
  if (!skip(req)) {
    refresh(["/"], ["/products", "layout"]);
  }
  return doc;
};

export const revalidateDeletedCategory: CollectionAfterDeleteHook = ({ doc, req }) => {
  if (!skip(req)) {
    refresh(["/"], ["/products", "layout"]);
  }
  return doc;
};

export const revalidateHome: GlobalAfterChangeHook = ({ doc, previousDoc, req }) => {
  if (!skip(req) && affectsPublicSite(doc, previousDoc)) refresh(["/"]);
  return doc;
};

/** Chat invitation settings appear on most pages, so refresh them all. */
export const revalidateSiteGlobal: GlobalAfterChangeHook = ({ doc, req }) => {
  if (!skip(req)) refresh(["/", "layout"]);
  return doc;
};

/**
 * A replaced file gets a new URL (`?v=<_objectKey>`, lib/media/versioned-url.ts), so pages
 * that show it must be rebuilt; new media and text edits (alt, name) leave them alone.
 */
export const revalidateReplacedMedia: CollectionAfterChangeHook = ({ doc, previousDoc, operation, req }) => {
  const replaced =
    operation === "update" && (doc._objectKey !== previousDoc?._objectKey || doc.filename !== previousDoc?.filename);
  if (!skip(req) && replaced) refresh(["/", "layout"]);
  return doc;
};
