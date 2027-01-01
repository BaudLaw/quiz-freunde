"use client";

import { useCallback, useEffect, useState } from "react";
import AdminButton from "@/components/AdminButton";
import AdminCard from "@/components/AdminCard";
import AdminLayout from "@/components/AdminLayout";
import SetEditor, { emptyDraft, toDraft, type SetDraft } from "@/components/higherLower/SetEditor";
import SetImport from "@/components/higherLower/SetImport";
import { api } from "@/lib/higherLower/api";
import { DIFFICULTIES } from "@/lib/higherLower/sets";
import type { HlSet } from "@/lib/higherLower/types";

export default function HigherLowerSetsPage() {
  return (
    <AdminLayout
      title="Higher or Lower – Sets"
      subtitle="Ranking-Sets mit je 11 Antworten erstellen und verwalten."
      headerAction={
        <AdminButton href="/higher-lower/host" variant="primary">
          Spiel hosten
        </AdminButton>
      }
    >
      <Sets />
    </AdminLayout>
  );
}

// Eigene Komponente, damit erst nach der Anmeldung geladen wird.
function Sets() {
  const [sets, setSets] = useState<HlSet[] | null>(null);
  const [draft, setDraft] = useState<SetDraft | null>(null);
  const [filter, setFilter] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await api<HlSet[]>("/api/admin/higher-lower/sets");
    if (data) setSets(data);
    setMessage(error);
  }, []);

  useEffect(() => {
    Promise.resolve().then(load);
  }, [load]);

  const categories = [...new Set((sets || []).map((set) => set.category).filter(Boolean))].sort();

  async function duplicate(set: HlSet) {
    const { error } = await api("/api/admin/higher-lower/sets", {
      ...set,
      id: "",
      title: `${set.title} (Kopie)`,
    });
    if (error) setMessage(error);
    else load();
  }

  async function remove(set: HlSet) {
    if (!window.confirm(`Set "${set.title}" wirklich löschen?`)) return;
    const { error } = await api(`/api/admin/higher-lower/sets?id=${set.id}`, undefined, "DELETE");
    if (error) setMessage(error);
    else load();
  }

  if (draft) {
    return (
      <SetEditor
        initial={draft}
        categories={categories}
        onCancel={() => setDraft(null)}
        onSaved={() => {
          setDraft(null);
          load();
        }}
      />
    );
  }

  const visible = (sets || []).filter((set) => !filter || set.category === filter);

  return (
    <>
      <AdminCard title="Ranking-Sets">
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <AdminButton variant="primary" onClick={() => setDraft(emptyDraft())}>
            Neues Set
          </AdminButton>
          {categories.length > 0 && (
            <select
              aria-label="Kategorie filtern"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
              style={{ background: "#0b1220", borderRadius: 10, padding: "0 10px" }}
            >
              <option value="">Alle Kategorien</option>
              {categories.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          )}
        </div>
        {message && <p style={{ margin: 0, color: "#fca5a5" }}>{message}</p>}
        {!sets && !message && <p>Lädt …</p>}
        {sets && visible.length === 0 && <p>Noch keine Sets.</p>}
        {visible.map((set) => (
          <div
            key={set.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 12,
              flexWrap: "wrap",
              alignItems: "center",
              borderTop: "1px solid rgba(148, 163, 184, 0.2)",
              paddingTop: 12,
            }}
          >
            <div>
              <strong>{set.title}</strong>
              <div style={{ color: "#94a3b8", fontSize: 13 }}>
                {[set.category, DIFFICULTIES[set.difficulty - 1], set.unit].filter(Boolean).join(" · ")}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <AdminButton onClick={() => setDraft(toDraft(set))}>Bearbeiten</AdminButton>
              <AdminButton onClick={() => duplicate(set)}>Duplizieren</AdminButton>
              <AdminButton variant="danger" onClick={() => remove(set)}>
                Löschen
              </AdminButton>
            </div>
          </div>
        ))}
      </AdminCard>
      <SetImport onDone={load} />
    </>
  );
}
