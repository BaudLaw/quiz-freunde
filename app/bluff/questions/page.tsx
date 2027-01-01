"use client";

import AdminButton from "@/components/AdminButton";
import AdminLayout from "@/components/AdminLayout";
import Questions from "@/components/bluff/Questions";

export default function BluffQuestionsPage() {
  return (
    <AdminLayout
      title="Bluff Quiz – Fragen"
      subtitle="Fragenpools und Fragen verwalten. Falsche Antworten braucht es keine."
      headerAction={
        <AdminButton href="/bluff/host" variant="primary">
          Spiel hosten
        </AdminButton>
      }
    >
      <Questions />
    </AdminLayout>
  );
}
