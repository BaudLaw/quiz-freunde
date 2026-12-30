import JSZip from "jszip";
import { MAX_MEDIA_BYTES, MAX_MEDIA_LABEL } from "@/lib/mediaLimit";
import { isMarked } from "@/lib/buzzAll";

// Liest eine Fragentabelle (.xlsx oder .csv) und prueft sie gegen die Medien.

export type MediaField =
  | "image"
  | "audio"
  | "solution_image"
  | "solution_audio";

export type PackageRow = {
  line: number;
  category: string;
  difficulty: number;
  question: string;
  solution: string;
  accepted: string[];
  buzzAll: boolean;
  options: string;
  media: Partial<Record<MediaField, string>>;
};


const columns: Record<string, string> = {
  kategorie: "category",
  stufe: "difficulty",
  frage: "question",
  "lösung": "solution",
  "auch richtig": "accepted",
  "alle buzzern": "buzz_all",
  "antwortmöglichkeiten": "options",
  bild: "image",
  audio: "audio",
  "lösungsbild": "solution_image",
  "lösungsaudio": "solution_audio",
};

const mimeTypes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  mp4: "video/mp4",
  webm: "video/webm",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  ogg: "audio/ogg",
};

export function mimeType(fileName: string) {
  return mimeTypes[fileName.split(".").pop()?.toLowerCase() || ""] || "";
}

export function fileKey(fileName: string) {
  return (fileName.split(/[\\/]/).pop() || "").trim().normalize("NFC").toLowerCase();
}

export function parseCsvText(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, "");
  const header = clean.split(/\r?\n/, 1)[0] || "";
  // Excel in der Schweiz trennt mit Strichpunkt, Google Tabellen mit Komma.
  const separator =
    header.split(";").length > header.split(",").length ? ";" : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;

  for (let i = 0; i < clean.length; i++) {
    const char = clean[i];

    if (quoted) {
      if (char === '"' && clean[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') {
        quoted = false;
      } else {
        cell += char;
      }
    } else if (char === '"' && cell === "") {
      quoted = true;
    } else if (char === separator) {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") {
      cell += char;
    }
  }

  row.push(cell);
  rows.push(row);

  return rows;
}

function decodeXml(value: string) {
  return value
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&");
}

function textOf(xml: string) {
  // Lautschrift-Angaben (rPh) gehoeren nicht zum Zellinhalt.
  const withoutPhonetic = xml.replace(/<rPh[\s>][\s\S]*?<\/rPh>/g, "");
  return Array.from(
    withoutPhonetic.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g),
    (match) => decodeXml(match[1])
  ).join("");
}

// Liest das erste Tabellenblatt einer .xlsx-Datei.
export async function parseXlsx(data: ArrayBuffer): Promise<string[][]> {
  const zip = await JSZip.loadAsync(data);
  const read = async (path: string) => (await zip.file(path)?.async("text")) || "";

  const shared = Array.from(
    (await read("xl/sharedStrings.xml")).matchAll(/<si>([\s\S]*?)<\/si>/g),
    (match) => textOf(match[1])
  );

  const workbook = await read("xl/workbook.xml");
  const relations = await read("xl/_rels/workbook.xml.rels");
  const sheetId = workbook.match(/<sheet\s[^>]*r:id="([^"]+)"/)?.[1];
  const relation = Array.from(relations.matchAll(/<Relationship\s[^>]*>/g), (m) => m[0])
    .find((tag) => tag.includes(`Id="${sheetId}"`));
  const target = relation?.match(/Target="([^"]+)"/)?.[1] || "worksheets/sheet1.xml";
  const sheet = await read(
    target.startsWith("/") ? target.slice(1) : `xl/${target}`
  );

  if (!sheet) {
    throw new Error("Die Excel-Datei enthält kein lesbares Tabellenblatt.");
  }

  const rows: string[][] = [];

  for (const rowMatch of sheet.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const number = Number(rowMatch[1].match(/\br="(\d+)"/)?.[1] || rows.length + 1);
    const row: string[] = [];

    for (const cell of (rowMatch[2] || "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attributes = cell[1];
      const body = cell[2] || "";
      const letters = attributes.match(/\br="([A-Z]+)\d+"/)?.[1];
      const column = letters
        ? [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1
        : row.length;
      const type = attributes.match(/\bt="([^"]+)"/)?.[1];
      const value = body.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "";

      row[column] =
        type === "s"
          ? shared[Number(value)] || ""
          : type === "inlineStr"
            ? textOf(body)
            : decodeXml(value);
    }

    rows[number - 1] = row;
  }

  return Array.from(rows, (row) => Array.from(row || [], (cell) => cell || ""));
}

export function readRows(table: string[][], mediaSizes: Map<string, number>) {
  const errors: string[] = [];
  const rows: PackageRow[] = [];
  const header = (table[0] || []).map(
    (name) => columns[name.trim().normalize("NFC").toLowerCase()] || ""
  );

  for (const required of ["category", "difficulty", "question", "solution"]) {
    if (!header.includes(required)) {
      const name = Object.keys(columns).find((key) => columns[key] === required);
      errors.push(`Spalte "${name}" fehlt in der ersten Zeile.`);
    }
  }

  if (errors.length > 0) return { rows, errors };

  table.slice(1).forEach((cells, index) => {
    const line = index + 2;
    const get = (name: string) =>
      header.includes(name) ? (cells[header.indexOf(name)] || "").trim() : "";

    if (cells.every((cell) => !cell.trim())) return;

    const row: PackageRow = {
      line,
      category: get("category"),
      difficulty: Number(get("difficulty")),
      question: get("question"),
      solution: get("solution"),
      accepted: get("accepted").split("|").map((part) => part.trim()).filter(Boolean),
      buzzAll: isMarked(get("buzz_all")),
      options: get("options"),
      media: {},
    };
    const problems: string[] = [];

    if (!row.category) problems.push("Kategorie fehlt");
    if (![1, 2, 3, 4, 5].includes(row.difficulty)) problems.push("Stufe muss 1 bis 5 sein");
    if (!row.question) problems.push("Frage fehlt");
    if (!row.solution) problems.push("Lösung fehlt");
    if (get("buzz_all") && !row.buzzAll) problems.push('Bei "Alle buzzern" nur x oder leer');

    for (const field of ["image", "audio", "solution_image", "solution_audio"] as const) {
      const file = get(field);
      if (!file) continue;

      const size = mediaSizes.get(fileKey(file));
      const wanted = field.endsWith("audio") ? "audio/" : "image/";

      if (size === undefined) problems.push(`Datei "${file}" fehlt im ZIP`);
      else if (
        !mimeType(file).startsWith(wanted) &&
        !(field === "image" && mimeType(file).startsWith("video/"))
      ) problems.push(`"${file}" hat das falsche Dateiformat`);
      else if (size > MAX_MEDIA_BYTES) problems.push(`"${file}" ist grösser als ${MAX_MEDIA_LABEL}`);
      else row.media[field] = fileKey(file);
    }

    if (problems.length > 0) errors.push(`Zeile ${line}: ${problems.join(", ")}.`);
    else rows.push(row);
  });

  // Ein x in einer Zeile gilt fuer die ganze Kategorie.
  const marked = new Set(rows.filter((row) => row.buzzAll).map((row) => row.category));
  for (const row of rows) row.buzzAll = marked.has(row.category);

  if (rows.length === 0 && errors.length === 0) {
    errors.push("Die Tabelle enthält keine Fragen.");
  }

  return { rows, errors };
}
