// Jackpotfelder: pro Spiel fuenf zufaellige Felder mit Zusatzpunkten.

export const JACKPOT_COUNT = 5;
export const JACKPOT_BONUS = 200;
// So lange bleibt die goldene Karte stehen, bevor die Frage aufgeht.
export const JACKPOT_REVEAL_MS = 5000;

type Field = { category: string; points: number };

function shuffle<T>(items: T[]) {
  const result = [...items];

  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }

  return result;
}

// Je ein Feld pro Punktstufe, moeglichst jedes in einer anderen Kategorie.
export function pickJackpots<T extends Field>(questions: T[]) {
  const categories = shuffle([...new Set(questions.map((q) => q.category))]);
  const levels = shuffle([...new Set(questions.map((q) => Number(q.points)))]);
  const picked = new Set<T>();

  for (let i = 0; i < JACKPOT_COUNT; i++) {
    const category = categories[i % categories.length];
    const level = levels[i % levels.length];
    const field = questions.find(
      (q) => q.category === category && Number(q.points) === level
    );

    if (field) picked.add(field);
  }

  return picked;
}

export function questionValue(question: {
  points?: number;
  is_jackpot?: boolean;
}) {
  return Number(question.points || 0) + (question.is_jackpot ? JACKPOT_BONUS : 0);
}
