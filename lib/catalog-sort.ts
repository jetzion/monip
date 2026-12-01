type SortCategory = { id: number; title: string; sortOrder?: number | null };
type SortProduct = { category?: unknown; subcategory?: unknown };

const asCategory = (value: unknown) =>
  typeof value === "object" && value !== null ? (value as SortCategory) : null;

const categoryId = (product: SortProduct) => asCategory(product.category)?.id ?? 0;

function compareSubcategories(a: SortCategory | null, b: SortCategory | null) {
  if (!a || !b) return a ? -1 : b ? 1 : 0;
  return (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.title.localeCompare(b.title);
}

/**
 * Orders products by subcategory (editors' order, then title; none last) within
 * each category, keeping the categories' order and, within a subcategory, the input order.
 */
export function sortBySubcategory<T extends SortProduct>(products: T[]): T[] {
  const categoryRank = new Map<number, number>();
  for (const product of products) {
    if (!categoryRank.has(categoryId(product))) categoryRank.set(categoryId(product), categoryRank.size);
  }
  return products.toSorted(
    (a, b) =>
      categoryRank.get(categoryId(a))! - categoryRank.get(categoryId(b))! ||
      compareSubcategories(asCategory(a.subcategory), asCategory(b.subcategory)),
  );
}
