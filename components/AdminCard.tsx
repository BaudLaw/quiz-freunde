import type { ReactNode } from "react";

type AdminCardProps = {
  title?: string;
  description?: string;
  children?: ReactNode;
};

export default function AdminCard({
  title,
  description,
  children,
}: AdminCardProps) {
  return (
    <div
      style={{
        display: "grid",
        gap: 12,
        alignContent: "start",
        padding: 16,
        borderRadius: 12,
        border: "1px solid #263244",
        background: "#101827",
      }}
    >
      {title || description ? (
        <div style={{ display: "grid", gap: 6 }}>
          {title ? (
            <h2
              style={{
                margin: 0,
                color: "#ffffff",
                fontSize: 17,
                lineHeight: 1.2,
              }}
            >
              {title}
            </h2>
          ) : null}

          {description ? (
            <p
              style={{
                margin: 0,
                color: "#cbd5e1",
                fontSize: 14,
                lineHeight: 1.5,
              }}
            >
              {description}
            </p>
          ) : null}
        </div>
      ) : null}

      {children}
    </div>
  );
}