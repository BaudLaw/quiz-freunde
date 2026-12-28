// questions.accepted_answers ist TEXT, pool_questions.accepted_answers ein Array.
export function toAnswerText(value: unknown): string {
  if (Array.isArray(value)) {
    return value.map(String).filter(Boolean).join(" | ");
  }

  if (typeof value !== "string") {
    return "";
  }

  // Frueher als JSON gespeicherte Listen wieder lesbar machen.
  if (value.startsWith("[")) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return toAnswerText(parsed);
    } catch {
      // Kein JSON: Text unveraendert lassen.
    }
  }

  return value;
}
