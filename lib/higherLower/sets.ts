// Ein Ranking-Set pruefen und fuer die Datenbank aufbereiten.
import { ITEMS_PER_SET, parseValue, validateSet } from "./engine";
import type { HlItem, HlSet } from "./types";

export type HlSetRow = {
  id: string;
  title: string;
  category: string;
  difficulty: number;
  description: string;
  unit: string;
  source: string;
  data_date: string | null;
  items: HlItem[];
};

export const DIFFICULTIES = ["Leicht", "Mittel", "Schwer"];

export function fromRow({ data_date, ...row }: HlSetRow): HlSet {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    difficulty: row.difficulty,
    description: row.description,
    unit: row.unit,
    source: row.source,
    items: row.items,
    dataDate: data_date || "",
  };
}

// Nimmt 2026-01-31, 31.01.2026 und die Datumszahl aus Excel.
export function parseDate(input: string) {
  const text = input.trim();
  let iso = text;
  const swiss = text.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/);

  if (swiss) iso = `${swiss[3]}-${swiss[2].padStart(2, "0")}-${swiss[1].padStart(2, "0")}`;
  else if (/^\d{5}$/.test(text)) {
    iso = new Date(Date.UTC(1899, 11, 30) + Number(text) * 86400000).toISOString().slice(0, 10);
  }

  const date = new Date(`${iso}T00:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(iso)
    ? iso
    : "";
}

export function prepareSet(input: unknown) {
  const data = (input || {}) as Record<string, unknown>;
  const text = (value: unknown, max = 200) =>
    typeof value === "string" ? value.trim().slice(0, max) : "";
  const raw = Array.isArray(data.items) ? (data.items as Record<string, unknown>[]) : [];
  const items = raw.slice(0, ITEMS_PER_SET + 1).map((item) => ({
    name: text(item?.name, 80),
    value: item?.value,
    image: text(item?.image, 1000),
  }));
  const title = text(data.title, 100);
  const errors = validateSet(title, items);
  const dataDate = text(data.dataDate);

  if (dataDate && !parseDate(dataDate)) errors.push("Stichtag ist kein gültiges Datum.");
  if (items.some((item) => item.image && !/^https?:\/\//.test(item.image))) {
    errors.push("Ein Bild hat keine gültige Adresse.");
  }

  if (errors.length > 0) return { errors, row: null };

  return {
    errors,
    row: {
      title,
      category: text(data.category, 60),
      difficulty: [1, 2, 3].includes(Number(data.difficulty)) ? Number(data.difficulty) : 2,
      description: text(data.description, 300),
      unit: text(data.unit, 30),
      source: text(data.source, 200),
      data_date: parseDate(dataDate) || null,
      items: items.map((item, index) => ({
        id: `i${index + 1}`,
        name: item.name,
        value: parseValue(item.value)!,
        image: item.image,
      })),
    },
  };
}
