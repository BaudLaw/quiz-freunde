// Kategorien, in denen sofort alle buzzern duerfen.
export const BUZZ_ALL_TAG = "alle-buzzern";

export function isBuzzAll(categories: unknown, category: unknown): boolean {
  return (
    Array.isArray(categories) &&
    typeof category === "string" &&
    categories.includes(category)
  );
}

export function isMarked(value: unknown): boolean {
  return ["x", "ja", "1", "true"].includes(String(value ?? "").trim().toLowerCase());
}
