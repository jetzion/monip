/** What to do first in a collection that has nothing in it yet, by collection slug. */
export const EMPTY_HINTS: Record<string, { title: string; text: string }> = {
  inquiries: {
    title: "No inquiries yet",
    text: "Messages sent from the Contact page and from product pages appear here, newest first.",
  },
  products: {
    title: "No products yet",
    text: "Add a product with its photos and category, then publish it to show it in the catalog.",
  },
  "success-stories": {
    title: "No success stories yet",
    text: "Add a story about a finished project. Publish it to show it on the Success Stories page.",
  },
  services: {
    title: "No services yet",
    text: "Add a service. The Services page and its menu link appear once one is published.",
  },
  clients: {
    title: "No client logos yet",
    text: "Add a client with its logo. Publish only clients MONIP has approval to name.",
  },
  "product-concepts": {
    title: "No product concepts yet",
    text: "Add an idea with images, a description, or both, then start its review.",
  },
  offices: {
    title: "No offices yet",
    text: "Add an office to show it on the About page map and list.",
  },
  pages: {
    title: "No pages yet",
    text: "Add a page such as About or Privacy. Its link appears on the site once it is published.",
  },
  media: {
    title: "No images yet",
    text: "Use Bulk Upload to add several images at once. Give each one alt text describing it.",
  },
};

/** True when the list is narrowed by a search or a filter, so being empty is not news. */
export function isFiltered(searchParams: Record<string, unknown> | undefined): boolean {
  if (!searchParams) return false;
  return Object.keys(searchParams).some((key) => key === "search" || key === "where" || key.startsWith("where["));
}
