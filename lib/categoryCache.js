const CATEGORIES_CACHE_TTL_MS = 60_000;
let cachedCategories = null;
let cachedCategoriesAt = 0;

/**
 * Returns global navigation categories with a 60-second in-memory TTL cache.
 * @param {import("../generated/prisma/client.js").PrismaClient} prismaClient
 */
export async function getCachedCategories(prismaClient) {
  const now = Date.now();
  if (cachedCategories && now - cachedCategoriesAt < CATEGORIES_CACHE_TTL_MS) {
    return cachedCategories;
  }
  cachedCategories = await prismaClient.category.findMany({ orderBy: { name: "asc" } });
  cachedCategoriesAt = now;
  return cachedCategories;
}

/**
 * Clears the cached global categories so admin mutations reflect immediately.
 */
export function invalidateCategoriesCache() {
  cachedCategories = null;
  cachedCategoriesAt = 0;
}
