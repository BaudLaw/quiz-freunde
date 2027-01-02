"use client";

import JSZip from "jszip";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import AdminButton from "@/components/AdminButton";
import AdminCard from "@/components/AdminCard";
import { uploadAdminMedia } from "@/lib/adminStorage";
import { readQuestions, type ImportQuestion } from "@/lib/casino/questions";
import type { CasinoQuestion } from "@/lib/casino/types";
import { api } from "@/lib/client/api";
import { shrinkImage } from "@/lib/client/images";
import { fileKey, mimeType, parseCsvText, parseXlsx } from "@/lib/poolPackage";

type Pool = { id: string; name: string; count: number };
type Loaded = { questions: ImportQuestion[]; errors: string[]; files: Map<string, JSZip.JSZipObject> };

const input: CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(148, 163, 184, 0.35)",
  background: "#0b1220",
  color: "#f8fafc",
};

const empty: CasinoQuestion = {
  id: "",
  question: "",
  answer: "",
  unit: "",
  hint1: "",
  hint2: "",
  category: "",
  difficulty: 3,
  source: "",
  imageUrl: "",
};

// Bilder werden verkleinert, Ton und Video unveraendert hochgeladen.
async function upload(file: Blob, name: string) {
  const type = mimeType(name) || file.type;
  const ready =
    type.startsWith("image/") && type !== "image/gif"
      ? await shrinkImage(file, name)
      : new File([file], name, { type });
  const { data, error } = await uploadAdminMedia(ready, "casino-media");
  if (error || !data) throw new Error(error?.message || "Upload fehlgeschlagen.");
  return data.publicUrl;
}

// Excel speichert CSV oft nicht als UTF-8.
function decode(data: ArrayBuffer) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1252").decode(data);
  }
}

async function readFile(file: File): Promise<Loaded> {
  let name = file.name;
  let data = await file.arrayBuffer();
  const files = new Map<string, JSZip.JSZipObject>();

  if (/\.zip$/i.test(name)) {
    const zip = await JSZip.loadAsync(data);
    const entries = Object.values(zip.files).filter(
      (entry) => !entry.dir && !entry.name.includes("__MACOSX") && !fileKey(entry.name).startsWith(".")
    );
    const tables = entries.filter((entry) => /\.(csv|xlsx)$/i.test(entry.name));
    if (tables.length !== 1) throw new Error("Im ZIP muss genau eine Tabelle (.csv oder .xlsx) liegen.");
    for (const entry of entries) {
      if (mimeType(entry.name)) files.set(fileKey(entry.name), entry);
    }
    name = tables[0].name;
    data = await tables[0].async("arraybuffer");
  }

  const table = /\.xlsx$/i.test(name) ? await parseXlsx(data) : parseCsvText(decode(data));
  return { ...readQuestions(table, new Set(files.keys()), fileKey), files };
}

export default function Questions() {
  const [pools, setPools] = useState<Pool[]>([]);
  const [pool, setPool] = useState("");
  const [questions, setQuestions] = useState<CasinoQuestion[]>([]);
  const [draft, setDraft] = useState<CasinoQuestion | null>(null);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const loadPools = useCallback(async () => {
    const { data, error } = await api<Pool[]>("/api/admin/casino/pools");
    if (data) {
      setPools(data);
      setPool((current) => (data.some((p) => p.id === current) ? current : data[0]?.id || ""));
    } else setMessage(error);
  }, []);

  const loadQuestions = useCallback(async (id: string) => {
    if (!id) return setQuestions([]);
    const { data, error } = await api<CasinoQuestion[]>(`/api/admin/casino/questions?pool=${id}`);
    if (data) setQuestions(data);
    else setMessage(error);
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadPools);
  }, [loadPools]);

  useEffect(() => {
    Promise.resolve().then(() => loadQuestions(pool));
  }, [pool, loadQuestions]);

  const reload = () => Promise.all([loadPools(), loadQuestions(pool)]);

  // Fuehrt eine Aenderung aus und zeigt einen Fehler an.
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Fehler");
    }
    setBusy(false);
  }

  async function send(url: string, body?: unknown, method?: string) {
    const { data, error } = await api<unknown>(url, body, method);
    if (error) throw new Error(error);
    return data;
  }

  const savePool = (id: string) =>
    run(async () => {
      const name = window.prompt("Name des Fragenpools", pools.find((p) => p.id === id)?.name || "");
      if (!name?.trim()) return;
      const saved = (await send("/api/admin/casino/pools", { id: id || undefined, name })) as { id: string };
      await loadPools();
      setPool(saved.id);
    });

  const removePool = () =>
    run(async () => {
      const current = pools.find((p) => p.id === pool);
      if (!current) return;
      if (!window.confirm(`Pool "${current.name}" mit ${current.count} Fragen wirklich löschen?`)) return;
      await send(`/api/admin/casino/pools?id=${pool}`, undefined, "DELETE");
      await loadPools();
    });

  const save = () =>
    run(async () => {
      await send("/api/admin/casino/questions", { ...draft, id: draft!.id || undefined, poolId: pool });
      setDraft(null);
      await reload();
    });

  const duplicate = (question: CasinoQuestion) =>
    run(async () => {
      await send("/api/admin/casino/questions", { ...question, id: undefined, poolId: pool });
      await reload();
    });

  const remove = (question: CasinoQuestion) =>
    run(async () => {
      if (!window.confirm(`Frage "${question.question}" wirklich löschen?`)) return;
      await send(`/api/admin/casino/questions?id=${question.id}`, undefined, "DELETE");
      await reload();
    });

  const importAll = () =>
    run(async () => {
      if (!loaded) return;
      const uploaded = new Map<string, string>();
      const list = [];
      for (const question of loaded.questions) {
        const name = String(question.imageUrl);
        const entry = loaded.files.get(name);
        if (entry && !uploaded.has(name)) {
          setMessage(`${name} wird hochgeladen …`);
          uploaded.set(name, await upload(new Blob([await entry.async("arraybuffer")]), name));
        }
        list.push({ ...question, imageUrl: uploaded.get(name) ?? name });
      }
      // Erst wenn alle Dateien oben sind, werden die Fragen gespeichert.
      await send("/api/admin/casino/questions", { poolId: pool, questions: list });
      setLoaded(null);
      setMessage(`${list.length} Fragen importiert.`);
      await reload();
    });

  const text = (label: string, key: "question" | "answer" | "unit" | "hint1" | "hint2" | "category" | "source", max: number) => (
    <label style={{ display: "grid", gap: 4 }}>
      {label}
      <input
        style={input}
        maxLength={max}
        value={draft![key]}
        onChange={(event) => setDraft({ ...draft!, [key]: event.target.value })}
      />
    </label>
  );

  return (
    <>
      <AdminCard title="Fragenpool">
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <select
            aria-label="Fragenpool"
            style={{ ...input, width: "auto" }}
            value={pool}
            onChange={(event) => {
              setPool(event.target.value);
              setDraft(null);
              setLoaded(null);
            }}
          >
            {pools.length === 0 && <option value="">Noch kein Pool</option>}
            {pools.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.count})
              </option>
            ))}
          </select>
          <AdminButton variant="primary" onClick={() => savePool("")} disabled={busy}>
            Neuer Pool
          </AdminButton>
          <AdminButton onClick={() => savePool(pool)} disabled={busy || !pool}>
            Umbenennen
          </AdminButton>
          <AdminButton variant="danger" onClick={removePool} disabled={busy || !pool}>
            Pool löschen
          </AdminButton>
        </div>
        {message && <p style={{ margin: 0 }}>{message}</p>}
      </AdminCard>

      {pool && draft && (
        <AdminCard title={draft.id ? "Frage bearbeiten" : "Neue Frage"}>
          {text("Frage", "question", 300)}
          {text("Antwort (nur die Zahl, z. B. 390'000 oder 1,5)", "answer", 24)}
          {text("Einheit (optional, z. B. Meter)", "unit", 20)}
          {text("Hinweis 1", "hint1", 200)}
          {text("Hinweis 2", "hint2", 200)}
          {text("Kategorie (optional)", "category", 60)}
          <label style={{ display: "grid", gap: 4 }}>
            Schwierigkeit (1 leicht bis 5 schwer)
            <select
              style={input}
              value={draft.difficulty}
              onChange={(event) => setDraft({ ...draft, difficulty: Number(event.target.value) })}
            >
              {[1, 2, 3, 4, 5].map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </label>
          {text("Quelle oder Stand (optional)", "source", 200)}
          <label style={{ display: "grid", gap: 4 }}>
            Bild (optional)
            <input
              type="file"
              accept="image/*"
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                run(async () => {
                  const url = await upload(file, file.name);
                  setDraft((current) => current && { ...current, imageUrl: url });
                });
              }}
            />
          </label>
          {draft.imageUrl && (
            <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
              <img src={draft.imageUrl} alt="" style={{ height: 80 }} />
              <AdminButton variant="ghost" onClick={() => setDraft({ ...draft, imageUrl: "" })}>
                Entfernen
              </AdminButton>
            </div>
          )}
          <div style={{ display: "flex", gap: 10 }}>
            <AdminButton variant="primary" onClick={save} disabled={busy || !draft.question.trim() || !draft.answer.trim() || !draft.hint1.trim() || !draft.hint2.trim()}>
              Frage speichern
            </AdminButton>
            <AdminButton onClick={() => setDraft(null)}>Abbrechen</AdminButton>
          </div>
        </AdminCard>
      )}

      {pool && !draft && (
        <>
          <AdminCard title={`Fragen (${questions.length})`}>
            <AdminButton variant="primary" onClick={() => setDraft(empty)}>
              Neue Frage
            </AdminButton>
            {questions.map((question) => (
              <div
                key={question.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                  borderTop: "1px solid rgba(148, 163, 184, 0.2)",
                  paddingTop: 12,
                }}
              >
                <div style={{ flex: "1 1 300px" }}>
                  <strong>{question.question}</strong>
                  <div style={{ color: "#94a3b8", fontSize: 13 }}>
                    {[`${question.answer} ${question.unit}`, question.category, `Stufe ${question.difficulty}`, question.imageUrl && "mit Bild"]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <AdminButton onClick={() => setDraft(question)}>Bearbeiten</AdminButton>
                  <AdminButton onClick={() => duplicate(question)} disabled={busy}>
                    Duplizieren
                  </AdminButton>
                  <AdminButton variant="danger" onClick={() => remove(question)} disabled={busy}>
                    Löschen
                  </AdminButton>
                </div>
              </div>
            ))}
          </AdminCard>

          <AdminCard
            title="Import"
            description="CSV, Excel oder ZIP (Tabelle und Dateien). Die Fragen kommen in den gewählten Pool."
          >
            <input
              type="file"
              aria-label="Importdatei"
              accept=".csv,.xlsx,.zip"
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                setLoaded(null);
                if (file) run(async () => setLoaded(await readFile(file)));
              }}
            />
            <a href="/casino_vorlage.csv" download style={{ color: "#38bdf8", fontWeight: 700 }}>
              Vorlage herunterladen
            </a>
            {loaded?.errors.slice(0, 20).map((error, index) => (
              <p key={index} style={{ margin: 0, color: "#fca5a5" }}>
                {error}
              </p>
            ))}
            {loaded && loaded.errors.length === 0 && (
              <AdminButton variant="primary" onClick={importAll} disabled={busy}>
                {loaded.questions.length} Fragen importieren
              </AdminButton>
            )}
          </AdminCard>
        </>
      )}
    </>
  );
}
