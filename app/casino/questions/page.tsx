"use client";

import AdminButton from "@/components/AdminButton";
import AdminLayout from "@/components/AdminLayout";
import Questions from "@/components/casino/Questions";

export default function CasinoQuestionsPage() {
  return (
    <AdminLayout
      title="Quiz Casino – Fragen"
      subtitle="Schätzfragen mit Zahl als Antwort und zwei Hinweisen."
      headerAction={
        <AdminButton href="/casino/host" variant="primary">
          Spiel hosten
        </AdminButton>
      }
    >
      <Questions />
    </AdminLayout>
  );
}
