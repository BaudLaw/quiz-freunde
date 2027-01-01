// Ranking-Sets aus einer Tabelle lesen: eine Zeile pro Antwort.
import { fileKey } from "@/lib/poolPackage";
import { prepareSet } from "./sets";

export type ImportSet = {
  title: string;
  category: string;
  difficulty: number;
  description: string;
  unit: string;
  source: string;
  dataDate: string;
  items: { name: string; value: string; image: string }[];
};

const columns: Record<string, string> = {
  titel: "title",
  kategorie: "category",
  schwierigkeit: "difficulty",
  beschreibung: "description",
  masseinheit: "unit",
  quelle: "source",
  stichtag: "dataDate",
  name: "name",
  wert: "value",
  bild: "image",
};

const levels: Record<string, number> = { leicht: 1, mittel: 2, schwer: 3, "1": 1, "2": 2, "3": 3 };

// images: Dateinamen aus dem ZIP (leer bei reinem CSV oder Excel).
export function readSets(table: string[][], images: Set<string>) {
  const errors: string[] = [];
  const header = (table[0] || []).map(
    (name) => columns[name.trim().normalize("NFC").toLowerCase()] || ""
  );

  for (const required of ["title", "name", "value"]) {
    if (!header.includes(required)) {
      const name = Object.keys(columns).find((key) => columns[key] === required)!;
      errors.push(`Spalte "${name}" fehlt in der ersten Zeile.`);
    }
  }
  if (errors.length) return { sets: [] as ImportSet[], errors };

  const sets = new Map<string, ImportSet>();

  for (const cells of table.slice(1)) {
    if (cells.every((cell) => !cell.trim())) continue;
    const get = (name: string) =>
      header.includes(name) ? (cells[header.indexOf(name)] || "").trim() : "";
    const title = get("title");

    if (!title) {
      errors.push(`"${get("name") || "Eine Zeile"}": Titel fehlt.`);
      continue;
    }

    const set = sets.get(title) ?? {
      title,
      category: "",
      difficulty: 0,
      description: "",
      unit: "",
      source: "",
      dataDate: "",
      items: [],
    };
    sets.set(title, set);

    // Angaben zum Set genuegen in einer der Zeilen.
    for (const key of ["category", "description", "unit", "source", "dataDate"] as const) {
      set[key] ||= get(key);
    }
    set.difficulty ||= levels[get("difficulty").toLowerCase()] || 0;

    const image = get("image");
    const link = /^https?:\/\//.test(image);
    if (image && !link && !images.has(fileKey(image))) {
      errors.push(`${title}: Bild "${image}" fehlt im ZIP.`);
    }
    set.items.push({ name: get("name"), value: get("value"), image: link ? image : image && fileKey(image) });
  }

  for (const set of sets.values()) {
    // Dateinamen werden erst beim Hochladen zu Adressen.
    const check = prepareSet({ ...set, items: set.items.map((item) => ({ ...item, image: "" })) });
    errors.push(...check.errors.map((error) => `${set.title}: ${error}`));
  }

  if (!sets.size && !errors.length) errors.push("Die Tabelle enthält keine Antworten.");

  return { sets: [...sets.values()], errors };
}
