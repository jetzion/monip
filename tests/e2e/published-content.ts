import { expect, type APIRequestContext } from "@playwright/test";

type Category = { id: number; title: string; slug: string };
type Product = { name: string; slug: string; category: Category; subcategory?: Category | null };
type Story = { title: string; slug: string };

/** Published documents as a visitor sees them; fails when there are none. */
async function published<T>(request: APIRequestContext, collection: string): Promise<T[]> {
  const response = await request.get(`/api/${collection}`, {
    params: { "where[_status][equals]": "published", depth: 1, limit: 0, sort: "id" },
  });
  const { docs } = (await response.json()) as { docs: T[] };
  expect(docs.length, `published ${collection}`).toBeGreaterThan(0);
  return docs;
}

export const publishedProducts = (request: APIRequestContext) => published<Product>(request, "products");
export const publishedStories = (request: APIRequestContext) => published<Story>(request, "success-stories");
