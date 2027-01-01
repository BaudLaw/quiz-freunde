"use client";

import { useState, type CSSProperties } from "react";
import AdminButton from "@/components/AdminButton";
import AdminCard from "@/components/AdminCard";
import { uploadAdminMedia } from "@/lib/adminStorage";
import { api } from "@/lib/higherLower/api";
import { formatValue, ITEMS_PER_SET, parseValue } from "@/lib/higherLower/engine";
import { shrinkImage } from "@/lib/higherLower/images";
import { DIFFICULTIES, prepareSet } from "@/lib/higherLower/sets";
import type { HlSet } from "@/lib/higherLower/types";

export type SetDraft = Omit<HlSet, "items"> & {
  items: { name: string; value: string; image: string }[];
};

export function emptyDraft(): SetDraft {
  return {
    id: "",
    title: "",
    category: "",
    difficulty: 2,
    description: "",
    unit: "",
    source: "",
    dataDate: "",
    items: Array.from({ length: ITEMS_PER_SET }, () => ({ name: "", value: "", image: "" })),
  };
}

export const toDraft = (set: HlSet): SetDraft => ({
  ...set,
  items: set.items.map((item) => ({ ...item, value: String(item.value) })),
});

export const inputStyle: CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 10,
  border: "1px solid rgba(148, 163, 184, 0.35)",
  background: "#0b1220",
  color: "#f8fafc",
};

export default function SetEditor({
  initial,
  categories,
  onSaved,
  onCancel,
}: {
  initial: SetDraft;
  categories: string[];
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(initial);
  const [busy, setBusy] = useState(0);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const { errors } = prepareSet(draft);

  const ranking = draft.items
    .map((item) => ({ ...item, number: parseValue(item.value) }))
    .filter((item) => item.name.trim() && item.number !== null)
    .sort((a, b) => a.number! - b.number!);

  const setItem = (index: number, change: Partial<SetDraft["items"][number]>) =>
    setDraft((current) => ({
      ...current,
      items: current.items.map((item, i) => (i === index ? { ...item, ...change } : item)),
    }));

  async function upload(index: number, file: File) {
    setBusy((count) => count + 1);
    setMessage("");
    try {
      const small = await shrinkImage(file, file.name);
      const { data, error } = await uploadAdminMedia(small, "hl-image");
      if (error || !data) throw new Error(error?.message);
      setItem(index, { image: data.publicUrl });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Bild konnte nicht hochgeladen werden.");
    }
    setBusy((count) => count - 1);
  }

  async function save() {
    setSaving(true);
    const { error } = await api("/api/admin/higher-lower/sets", draft);
    setSaving(false);
    if (error) setMessage(error);
    else onSaved();
  }

  const field = (label: string, key: "title" | "category" | "unit" | "source" | "description", extra?: object) => (
    <label style={{ display: "grid", gap: 4, fontSize: 13, color: "#cbd5e1" }}>
      {label}
      <input
        style={inputStyle}
        value={draft[key]}
        onChange={(event) => setDraft({ ...draft, [key]: event.target.value })}
        {...extra}
      />
    </label>
  );

  return (
    <AdminCard title={draft.id ? "Set bearbeiten" : "Neues Ranking-Set"}>
      <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
        {field("Titel", "title", { placeholder: "z. B. Höhe von Gebäuden" })}
        {field("Kategorie", "category", { list: "hl-categories" })}
        <label style={{ display: "grid", gap: 4, fontSize: 13, color: "#cbd5e1" }}>
          Schwierigkeit
          <select
            style={inputStyle}
            value={draft.difficulty}
            onChange={(event) => setDraft({ ...draft, difficulty: Number(event.target.value) })}
          >
            {DIFFICULTIES.map((name, index) => (
              <option key={name} value={index + 1}>
                {name}
              </option>
            ))}
          </select>
        </label>
        {field("Masseinheit", "unit", { placeholder: "z. B. m, Mio. €, Jahr" })}
        {field("Beschreibung (optional)", "description")}
        {field("Datenquelle (optional)", "source")}
        <label style={{ display: "grid", gap: 4, fontSize: 13, color: "#cbd5e1" }}>
          Stichtag (optional)
          <input
            type="date"
            style={inputStyle}
            value={draft.dataDate}
            onChange={(event) => setDraft({ ...draft, dataDate: event.target.value })}
          />
        </label>
      </div>
      <datalist id="hl-categories">
        {categories.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>

      <div style={{ display: "grid", gap: 8 }}>
        {draft.items.map((item, index) => (
          <div
            key={index}
            style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}
          >
            <span style={{ width: 22, color: "#94a3b8" }}>{index + 1}</span>
            <input
              aria-label={`Name ${index + 1}`}
              placeholder="Name"
              style={{ ...inputStyle, flex: "2 1 200px", width: "auto" }}
              value={item.name}
              onChange={(event) => setItem(index, { name: event.target.value })}
            />
            <input
              aria-label={`Wert ${index + 1}`}
              placeholder="Wert"
              inputMode="decimal"
              style={{ ...inputStyle, flex: "1 1 120px", width: "auto" }}
              value={item.value}
              onChange={(event) => setItem(index, { value: event.target.value })}
            />
            {item.image ? (
              <img src={item.image} alt="" style={{ width: 48, height: 48, objectFit: "contain" }} />
            ) : (
              <span style={{ width: 48, textAlign: "center", color: "#475569" }}>–</span>
            )}
            <label style={{ cursor: "pointer", color: "#38bdf8", fontWeight: 700, fontSize: 14 }}>
              Bild wählen
              <input
                type="file"
                accept="image/*"
                aria-label={`Bild ${index + 1}`}
                style={{ display: "none" }}
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) upload(index, file);
                  event.target.value = "";
                }}
              />
            </label>
            {item.image && (
              <AdminButton variant="ghost" onClick={() => setItem(index, { image: "" })}>
                Entfernen
              </AdminButton>
            )}
          </div>
        ))}
      </div>

      {ranking.length > 0 && (
        <div>
          <h3 style={{ margin: "0 0 6px" }}>Vorschau Rangliste (tief → hoch)</h3>
          <ol style={{ margin: 0, paddingLeft: 22, listStyle: "decimal", color: "#cbd5e1" }}>
            {ranking.map((item, index) => {
              const start = ranking.length === ITEMS_PER_SET && index === 5;
              return (
                <li key={index} style={{ color: start ? "#facc15" : undefined }}>
                  {item.name} – {formatValue(item.number!, draft.unit)}
                  {start ? " (Startkarte)" : ""}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {errors.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18, color: "#fca5a5", fontSize: 14 }}>
          {errors.map((error) => (
            <li key={error}>{error}</li>
          ))}
        </ul>
      )}
      {message && <p style={{ margin: 0, color: "#fca5a5" }}>{message}</p>}

      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <AdminButton variant="primary" onClick={save} disabled={errors.length > 0 || busy > 0 || saving}>
          {busy > 0 ? "Bild wird hochgeladen …" : saving ? "Speichert …" : "Set speichern"}
        </AdminButton>
        <AdminButton onClick={onCancel}>Abbrechen</AdminButton>
      </div>
    </AdminCard>
  );
}
