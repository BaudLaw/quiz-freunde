import { parseNumber } from "./numbers";
import type { CasinoQuestion } from "./types";

export type QuestionRow = {
  id: string;
  question: string;
  answer: string;
  unit: string;
  hint1: string;
  hint2: string;
  category: string;
  difficulty: number;
  source: string;
  image_url: string;
};

export const fromRow = (row: QuestionRow): CasinoQuestion => ({
  id: row.id,
  question: row.question,
  answer: row.answer,
  unit: row.unit,
  hint1: row.hint1,
  hint2: row.hint2,
  category: row.category,
  difficulty: row.difficulty,
  source: row.source,
  imageUrl: row.image_url,
});

export function prepareQuestion(input: unknown) {
  const data = (input || {}) as Record<string, unknown>;
  const text = (value: unknown, max: number) =>
    typeof value === "string" || typeof value === "number" ? String(value).trim().slice(0, max) : "";
  const answer = parseNumber(data.answer);
  const level = Number(data.difficulty);
  const row = {
    question: text(data.question, 300),
    answer: answer ?? "",
    unit: text(data.unit, 20),
    hint1: text(data.hint1, 200),
    hint2: text(data.hint2, 200),
    category: text(data.category, 60),
    difficulty: Number.isInteger(level) && level >= 1 && level <= 5 ? level : 3,
    source: text(data.source, 200),
    image_url: text(data.imageUrl, 1000),
  };
  const errors: string[] = [];

  if (!row.question) errors.push("Frage fehlt.");
  if (answer === null) errors.push("Die Antwort muss eine Zahl sein.");
  if (!row.hint1 || !row.hint2) errors.push("Es braucht beide Hinweise.");
  if (row.image_url && !/^https?:\/\//.test(row.image_url)) errors.push("Bild hat keine gültige Adresse.");

  return { row, errors };
}

const columns: Record<string, string> = {
  frage: "question",
  antwort: "answer",
  einheit: "unit",
  hinweis1: "hint1",
  "hinweis 1": "hint1",
  hinweis2: "hint2",
  "hinweis 2": "hint2",
  kategorie: "category",
  schwierigkeit: "difficulty",
  quelle: "source",
  bild: "imageUrl",
};

export type ImportQuestion = Record<string, string | number>;

// files: Dateinamen aus dem ZIP (leer bei reinem CSV oder Excel).
export function readQuestions(table: string[][], files: Set<string>, fileKey: (name: string) => string) {
  const errors: string[] = [];
  const questions: ImportQuestion[] = [];
  const header = (table[0] || []).map((name) => columns[name.trim().normalize("NFC").toLowerCase()] || "");

  if (["question", "answer", "hint1", "hint2"].some((name) => !header.includes(name))) {
    return {
      questions,
      errors: ['Die erste Zeile braucht die Spalten "Frage", "Antwort", "Hinweis1" und "Hinweis2".'],
    };
  }

  table.slice(1).forEach((cells, index) => {
    if (cells.every((cell) => !cell.trim())) return;
    const get = (name: string) => (header.includes(name) ? (cells[header.indexOf(name)] || "").trim() : "");
    const media = get("imageUrl");
    const link = /^https?:\/\//.test(media);
    const question: ImportQuestion = {
      question: get("question"),
      answer: get("answer"),
      unit: get("unit"),
      hint1: get("hint1"),
      hint2: get("hint2"),
      category: get("category"),
      difficulty: get("difficulty"),
      source: get("source"),
      imageUrl: link ? media : media && fileKey(media),
    };
    const problems = prepareQuestion({ ...question, imageUrl: "" }).errors;
    if (media && !link && !files.has(fileKey(media))) problems.push(`Datei "${media}" fehlt im ZIP.`);

    if (problems.length) errors.push(`Zeile ${index + 2}: ${problems.join(" ")}`);
    else questions.push(question);
  });

  if (!questions.length && !errors.length) errors.push("Die Tabelle enthält keine Fragen.");

  return { questions, errors };
}
