// Fragen pruefen, umwandeln und aus Tabellen lesen.
import type { BluffQuestion } from "./types";
import { fileKey } from "@/lib/poolPackage";

export type QuestionRow = {
  id: string;
  pool_id: string;
  question: string;
  answer: string;
  category: string;
  difficulty: number;
  explanation: string;
  source: string;
  media_url: string;
};

export const DIFFICULTIES = ["Leicht", "Mittel", "Schwer"];

export const fromRow = (row: QuestionRow): BluffQuestion => ({
  id: row.id,
  question: row.question,
  answer: row.answer,
  category: row.category,
  difficulty: row.difficulty,
  explanation: row.explanation,
  source: row.source,
  mediaUrl: row.media_url,
});

export function mediaKind(url: string) {
  const extension = url.split("?")[0].split(".").pop()?.toLowerCase() || "";
  if (["mp4", "webm"].includes(extension)) return "video";
  if (["mp3", "m4a", "wav", "ogg"].includes(extension)) return "audio";
  return url ? "image" : "";
}

export function prepareQuestion(input: unknown) {
  const data = (input || {}) as Record<string, unknown>;
  const text = (value: unknown, max: number) =>
    typeof value === "string" ? value.trim().slice(0, max) : "";
  const row = {
    question: text(data.question, 300),
    answer: text(data.answer, 80),
    category: text(data.category, 60),
    difficulty: [1, 2, 3].includes(Number(data.difficulty)) ? Number(data.difficulty) : 2,
    explanation: text(data.explanation, 400),
    source: text(data.source, 200),
    media_url: text(data.mediaUrl, 1000),
  };
  const errors: string[] = [];

  if (!row.question) errors.push("Frage fehlt.");
  if (!row.answer) errors.push("Richtige Antwort fehlt.");
  if (String(data.answer ?? "").trim().length > 80) errors.push("Antwort ist länger als 80 Zeichen.");
  if (row.media_url && !/^https?:\/\//.test(row.media_url)) errors.push("Medium hat keine gültige Adresse.");

  return { row, errors };
}

const columns: Record<string, string> = {
  frage: "question",
  antwort: "answer",
  kategorie: "category",
  schwierigkeit: "difficulty",
  "erklärung": "explanation",
  quelle: "source",
  bild: "mediaUrl",
  medium: "mediaUrl",
};

const levels: Record<string, number> = { leicht: 1, mittel: 2, schwer: 3, "1": 1, "2": 2, "3": 3 };

export type ImportQuestion = Record<string, string | number>;

// files: Dateinamen aus dem ZIP (leer bei reinem CSV oder Excel).
export function readQuestions(table: string[][], files: Set<string>) {
  const errors: string[] = [];
  const questions: ImportQuestion[] = [];
  const header = (table[0] || []).map((name) => columns[name.trim().normalize("NFC").toLowerCase()] || "");

  if (!header.includes("question") || !header.includes("answer")) {
    return { questions, errors: ['Die erste Zeile braucht die Spalten "Frage" und "Antwort".'] };
  }

  table.slice(1).forEach((cells, index) => {
    if (cells.every((cell) => !cell.trim())) return;
    const get = (name: string) => (header.includes(name) ? (cells[header.indexOf(name)] || "").trim() : "");
    const media = get("mediaUrl");
    const link = /^https?:\/\//.test(media);
    const question: ImportQuestion = {
      question: get("question"),
      answer: get("answer"),
      category: get("category"),
      difficulty: levels[get("difficulty").toLowerCase()] || 2,
      explanation: get("explanation"),
      source: get("source"),
      mediaUrl: link ? media : media && fileKey(media),
    };
    const problems = prepareQuestion({ ...question, mediaUrl: "" }).errors;
    if (media && !link && !files.has(fileKey(media))) problems.push(`Datei "${media}" fehlt im ZIP.`);

    if (problems.length) errors.push(`Zeile ${index + 2}: ${problems.join(" ")}`);
    else questions.push(question);
  });

  if (!questions.length && !errors.length) errors.push("Die Tabelle enthält keine Fragen.");

  return { questions, errors };
}
