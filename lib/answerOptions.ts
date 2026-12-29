// Antwortmoeglichkeiten stehen als "Bern | Zuerich | Basel" in einem Textfeld.
export function splitAnswerOptions(value: unknown): string[] {
  return String(value ?? "")
    .split("|")
    .map((option) => option.trim())
    .filter(Boolean);
}
