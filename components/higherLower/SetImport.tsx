"use client";

import JSZip from "jszip";
import { useState } from "react";
import AdminButton from "@/components/AdminButton";
import AdminCard from "@/components/AdminCard";
import { uploadAdminMedia } from "@/lib/adminStorage";
import { api } from "@/lib/higherLower/api";
import { shrinkImage } from "@/lib/higherLower/images";
import { readSets, type ImportSet } from "@/lib/higherLower/import";
import { fileKey, mimeType, parseCsvText, parseXlsx } from "@/lib/poolPackage";

type Loaded = { sets: ImportSet[]; errors: string[]; images: Map<string, JSZip.JSZipObject> };

// Excel speichert CSV oft nicht als UTF-8.
function decodeText(data: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1252").decode(data);
  }
}

async function readFile(file: File): Promise<Loaded> {
  let name = file.name;
  let data = await file.arrayBuffer();
  const images = new Map<string, JSZip.JSZipObject>();

  if (/\.zip$/i.test(name)) {
    const zip = await JSZip.loadAsync(data);
    const files = Object.values(zip.files).filter(
      (entry) => !entry.dir && !entry.name.includes("__MACOSX") && !fileKey(entry.name).startsWith(".")
    );
    const tables = files.filter((entry) => /\.(csv|xlsx)$/i.test(entry.name));
    if (tables.length !== 1) throw new Error("Im ZIP muss genau eine Tabelle (.csv oder .xlsx) liegen.");
    for (const entry of files) {
      if (mimeType(entry.name).startsWith("image/")) images.set(fileKey(entry.name), entry);
    }
    name = tables[0].name;
    data = await tables[0].async("arraybuffer");
  }

  const table = /\.xlsx$/i.test(name) ? await parseXlsx(data) : parseCsvText(decodeText(data));
  return { ...readSets(table, new Set(images.keys())), images };
}

export default function SetImport({ onDone }: { onDone: () => void }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function choose(file: File) {
    setLoaded(null);
    setMessage("");
    try {
      setLoaded(await readFile(file));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Datei konnte nicht gelesen werden.");
    }
  }

  async function run() {
    if (!loaded) return;
    setBusy(true);
    const uploaded = new Map<string, string>();
    let done = 0;

    try {
      for (const set of loaded.sets) {
        const items = [];
        for (const item of set.items) {
          let image = item.image;
          const entry = loaded.images.get(image);

          if (entry) {
            // Gleiche Bilder nur einmal hochladen.
            if (!uploaded.has(image)) {
              setMessage(`Bild ${image} wird hochgeladen …`);
              const blob = new Blob([await entry.async("arraybuffer")], { type: mimeType(image) });
              const { data, error } = await uploadAdminMedia(await shrinkImage(blob, image), "hl-image");
              if (error || !data) throw new Error(error?.message);
              uploaded.set(image, data.publicUrl);
            }
            image = uploaded.get(image)!;
          }
          items.push({ ...item, image });
        }

        const { error } = await api("/api/admin/higher-lower/sets", { ...set, items });
        if (error) throw new Error(`${set.title}: ${error}`);
        done++;
      }
      setMessage(`${done} Set(s) importiert.`);
    } catch (error) {
      // Bereits gespeicherte Sets bleiben; nur der Rest fehlt.
      setMessage(
        `Abgebrochen nach ${done} Set(s): ${error instanceof Error ? error.message : "Fehler"}`
      );
    }

    setLoaded(null);
    setBusy(false);
    onDone();
  }

  return (
    <AdminCard
      title="Import"
      description="CSV, Excel oder ZIP (Tabelle und Bilder). Eine Zeile pro Antwort, 11 Zeilen mit gleichem Titel ergeben ein Set."
    >
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <input
          type="file"
          aria-label="Importdatei"
          accept=".csv,.xlsx,.zip"
          disabled={busy}
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) choose(file);
            event.target.value = "";
          }}
        />
        <a href="/higher_lower_vorlage.csv" download style={{ color: "#38bdf8", fontWeight: 700 }}>
          Vorlage herunterladen
        </a>
      </div>

      {loaded && loaded.errors.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18, color: "#fca5a5", fontSize: 14 }}>
          {loaded.errors.slice(0, 20).map((error, index) => (
            <li key={index}>{error}</li>
          ))}
        </ul>
      )}
      {loaded && loaded.errors.length === 0 && (
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <span>
            {loaded.sets.length} Set(s): {loaded.sets.map((set) => set.title).join(", ")}
          </span>
          <AdminButton variant="primary" onClick={run} disabled={busy}>
            Importieren
          </AdminButton>
        </div>
      )}
      {message && <p style={{ margin: 0 }}>{message}</p>}
    </AdminCard>
  );
}
