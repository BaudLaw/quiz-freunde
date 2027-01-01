import type { ReactNode } from "react";
import AdminAuthGate from "@/components/AdminAuthGate";
import AdminFeedbackLayer from "@/components/AdminFeedbackLayer";
import HostShell from "@/components/HostShell";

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
    <HostShell>
      <AdminFeedbackLayer />
      <div className="mx-auto grid max-w-[1600px] gap-3 p-3 lg:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <h1 className="text-xl font-black">{title}</h1>
            {subtitle && <p className="text-sm text-slate-400">{subtitle}</p>}
          </div>
          {headerAction}
        </div>
        <section className="grid gap-3">
          <AdminAuthGate>{children}</AdminAuthGate>
        </section>
      </div>
    </HostShell>
  );
}
