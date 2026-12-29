"use client";

import { useState } from "react";
import JSZip from "jszip";
import { BUZZ_ALL_TAG } from "@/lib/buzzAll";
import { uploadPoolMedia, type PoolMediaUploadType } from "@/lib/adminStorage";
import {
  fileKey,
  mimeType,
  parseCsvText,
  parseXlsx,
  readRows,
  type MediaField,
  type PackageRow,
} from "@/lib/poolPackage";
import {
  createPoolQuestion,
  getPoolQuestions,
  updatePoolQuestion,
} from "@/lib/pools";
import type { PoolQuestion } from "@/lib/poolTypes";

const uploadTypes: Record<MediaField, PoolMediaUploadType> = {
  image: "pool-image",
  audio: "pool-audio",
  solution_image: "pool-solution-image",
  solution_audio: "pool-solution-audio",
};

const rowKey = (category: string, question: string, solution: string, files: string) =>
  [category, question, solution, files].join("\u0000").toLowerCase();

export default function PoolPackageImport({
  poolId,
  onImported,
}: {
  poolId: string;
  onImported: () => void;
}) {
  const [tableFile, setTableFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [errors, setErrors] = useState<string[]>([]);

  async function readPackage() {
    const files = new Map<string, JSZip.JSZipObject>();
    const sizes = new Map<string, number>();
    const duplicates: string[] = [];

    if (zipFile) {
      const zip = await JSZip.loadAsync(zipFile);

      for (const entry of Object.values(zip.files)) {
        const key = fileKey(entry.name);
        if (entry.dir || entry.name.startsWith("__MACOSX") || !mimeType(key)) continue;
        if (files.has(key)) duplicates.push(`Dateiname "${key}" kommt im ZIP mehrfach vor.`);
        files.set(key, entry);
        sizes.set(key, (await entry.async("uint8array")).byteLength);
      }
    }

    const table = tableFile!.name.toLowerCase().endsWith(".xlsx")
      ? await parseXlsx(await tableFile!.arrayBuffer())
      : parseCsvText(await tableFile!.text());
    const result = readRows(table, sizes);

    return { files, rows: result.rows, errors: [...duplicates, ...result.errors] };
  }

  async function importRows(rows: PackageRow[], files: Map<string, JSZip.JSZipObject>) {
    const existing = await getPoolQuestions(poolId);
    if (existing.error) throw new Error(existing.error.message);

    // Bereits importierte Fragen ueberspringen, damit man gefahrlos wiederholen kann.
    // Gleiche Frage mit anderer Loesung (z.B. "Wie heisst dieser Song?") ist neu.
    const known = new Map(
      (existing.data as PoolQuestion[]).map((q) => [
        rowKey(q.category, q.question, q.solution || "", q.source || ""),
        q,
      ])
    );
    const uploaded = new Map<string, string>();
    const failed: string[] = [];
    let created = 0;
    let skipped = 0;

    for (const [index, row] of rows.entries()) {
      setStatus(`Importiere Frage ${index + 1} von ${rows.length} …`);

      const mediaNames = Object.values(row.media).join(",");
      const source = mediaNames ? `Paket: ${mediaNames}` : "Paket";
      const key = rowKey(row.category, row.question, row.solution, source);

      if (known.has(key)) {
        // Ein nachtraeglich geaendertes x wird uebernommen.
        const old = known.get(key);
        const tags = old?.tags || [];
        const optionsChanged =
          !!row.options && row.options !== (old?.answer_options || "");
        if (
          old &&
          (tags.includes(BUZZ_ALL_TAG) !== row.buzzAll || optionsChanged)
        ) {
          const { error } = await updatePoolQuestion(old.id, {
            ...(optionsChanged ? { answer_options: row.options } : {}),
            tags: row.buzzAll
              ? [...tags, BUZZ_ALL_TAG]
              : tags.filter((tag) => tag !== BUZZ_ALL_TAG),
          });
          if (error) failed.push(`Zeile ${row.line}: ${error.message}`);
        }
        skipped++;
        continue;
      }

      try {
        const urls: Partial<Record<MediaField, string>> = {};

        for (const [field, name] of Object.entries(row.media) as [MediaField, string][]) {
          const cacheKey = `${uploadTypes[field]}/${name}`;

          if (!uploaded.has(cacheKey)) {
            const bytes = await files.get(name)!.async("blob");
            const file = new File([bytes], name, { type: mimeType(name) });
            const { data, error } = await uploadPoolMedia(file, uploadTypes[field]);
            if (error || !data) throw new Error(error?.message || "Upload fehlgeschlagen");
            uploaded.set(cacheKey, data.publicUrl);
          }

          urls[field] = uploaded.get(cacheKey);
        }

        const { error } = await createPoolQuestion({
          pool_id: poolId,
          category: row.category,
          difficulty: row.difficulty as PoolQuestion["difficulty"],
          question: row.question,
          solution: row.solution,
          accepted_answers: row.accepted,
          answer_options: row.options,
          image_url: urls.image || "",
          audio_url: urls.audio || "",
          solution_image_url: urls.solution_image || "",
          solution_audio_url: urls.solution_audio || "",
          source,
          tags: row.buzzAll ? [BUZZ_ALL_TAG] : [],
          is_active: true,
        });
        if (error) throw new Error(error.message);

        created++;
      } catch (error) {
        failed.push(`Zeile ${row.line}: ${error instanceof Error ? error.message : "Fehler"}`);
      }
    }

    setErrors(failed);
    setStatus(
      `${created} Fragen importiert, ${skipped} waren schon vorhanden, ${failed.length} fehlgeschlagen.`
    );
    onImported();
  }

  async function run(doImport: boolean) {
    if (!tableFile) {
      setStatus("Bitte zuerst die Tabelle auswählen.");
      return;
    }

    setBusy(true);
    setErrors([]);
    setStatus("Prüfe Dateien …");

    try {
      const result = await readPackage();

      if (result.errors.length > 0) {
        setErrors(result.errors);
        setStatus("Bitte zuerst diese Fehler beheben. Es wurde nichts importiert.");
      } else if (doImport) {
        await importRows(result.rows, result.files);
      } else {
        setStatus(`Alles in Ordnung: ${result.rows.length} Fragen sind bereit.`);
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Die Datei konnte nicht gelesen werden.");
    } finally {
      setBusy(false);
    }
  }

  const buttonClass = "rounded-xl px-5 py-3 font-bold disabled:opacity-50";

  return (
    <div className="quiz-panel mb-6 max-w-[700px] space-y-4 rounded-2xl p-5">
      <h3 className="text-xl font-bold">Tabelle mit Bildern und Musik importieren</h3>
      <p className="text-sm text-slate-400">
        Importiert in den ausgewählten Pool.{" "}
        <a className="text-cyan-300 underline" href="/fragen_vorlage.xlsx" download>
          Excel-Vorlage herunterladen
        </a>
      </p>

      <label className="block text-sm">
        1. Tabelle (.xlsx oder .csv)
        <input
          type="file"
          accept=".xlsx,.csv"
          disabled={busy}
          className="mt-1 block text-white"
          onChange={(e) => setTableFile(e.target.files?.[0] ?? null)}
        />
      </label>

      <label className="block text-sm">
        2. Bilder und Musik als ZIP (nur falls nötig)
        <input
          type="file"
          accept=".zip"
          disabled={busy}
          className="mt-1 block text-white"
          onChange={(e) => setZipFile(e.target.files?.[0] ?? null)}
        />
      </label>

      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={busy} onClick={() => run(false)} className={`${buttonClass} bg-slate-700 text-white`}>
          Nur prüfen
        </button>
        <button type="button" disabled={busy} onClick={() => run(true)} className={`${buttonClass} bg-cyan-500 text-black`}>
          Importieren
        </button>
      </div>

      {status && <p className="font-bold" aria-live="polite">{status}</p>}

      {errors.length > 0 && (
        <ul className="max-h-60 list-disc overflow-y-auto pl-5 text-sm text-yellow-300">
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
