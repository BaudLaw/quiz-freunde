// Kategorien, in denen sofort alle buzzern duerfen.
// Seit dem Spielabend abgeschaltet: Ueberall antwortet zuerst, wer am Zug ist.
// Markierungen in Pools und Quiz-Sets bleiben fuer spaeter erhalten.
const BUZZ_ALL_ENABLED = false;

export const BUZZ_ALL_TAG = "alle-buzzern";

export function isBuzzAll(categories: unknown, category: unknown): boolean {
  return (
    BUZZ_ALL_ENABLED &&
    Array.isArray(categories) &&
    typeof category === "string" &&
    categories.includes(category)
  );
}

export function isMarked(value: unknown): boolean {
  return ["x", "ja", "1", "true"].includes(String(value ?? "").trim().toLowerCase());
}
