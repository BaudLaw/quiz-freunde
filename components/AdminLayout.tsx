import type { ReactNode } from "react";
import AdminAuthGate from "@/components/AdminAuthGate";
import AdminFeedbackLayer from "@/components/AdminFeedbackLayer";
import HostHeader from "@/components/HostHeader";

type AdminLayoutProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  headerAction?: ReactNode;
};

export default function AdminLayout({
  title,
  subtitle,
  children,
  headerAction,
}: AdminLayoutProps) {
  return (
    <main
      style={{
        minHeight: "100vh",
        padding: 24,
        background:
          "radial-gradient(circle at top, #0f2a44 0, #07111f 38%, #030712 100%)",
        color: "#f8fafc",
      }}
    >
      <AdminFeedbackLayer />
      <div
        style={{
          maxWidth: 1200,
          margin: "0 auto",
          display: "grid",
          gap: 24,
        }}
      >
        <HostHeader />
        <header
          style={{
            display: "grid",
            gap: 16,
            padding: 24,
            border: "1px solid rgba(148, 163, 184, 0.25)",
            borderRadius: 18,
            background: "rgba(15, 23, 42, 0.82)",
            boxShadow: "0 24px 80px rgba(0, 0, 0, 0.35)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: 16,
              alignItems: "flex-start",
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "grid", gap: 6 }}>
              <p
                style={{
                  margin: 0,
                  color: "#38bdf8",
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: 1.4,
                  textTransform: "uppercase",
                }}
              >
                Baudiful Quizzez
              </p>

              <h1
                style={{
                  margin: 0,
                  fontSize: 34,
                  lineHeight: 1.1,
                  color: "#ffffff",
                }}
              >
                {title}
              </h1>

              {subtitle ? (
                <p
                  style={{
                    margin: 0,
                    maxWidth: 780,
                    color: "#cbd5e1",
                    fontSize: 16,
                    lineHeight: 1.5,
                  }}
                >
                  {subtitle}
                </p>
              ) : null}
            </div>
            {headerAction}
          </div>
        </header>

        <section
          style={{
            display: "grid",
            gap: 20,
          }}
        >
        <AdminAuthGate>{children}</AdminAuthGate>
        </section>
      </div>
    </main>
  );
}
