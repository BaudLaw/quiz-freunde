"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import HostHeader from "@/components/HostHeader";
import ModeIcon from "@/components/ui/ModeIcon";
import { ALL_MODES, MODES } from "@/lib/tv/modes";

const KEY = "bq_sidebar";

// Rahmen des Regiepults: Kopfzeile, einklappbare Seitenleiste, Arbeitsbereich.
// compact: waehrend eines Spiels ist die Leiste zuerst eingeklappt.
export default function HostShell({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  const path = usePathname();
  const current = ALL_MODES.find((mode) => mode.pages.some((page) => page.href === path));
  // Ein Modus in Erprobung erscheint nur auf seinen eigenen Seiten.
  const listed = current && !MODES.includes(current) ? [...MODES, current] : MODES;
  const [collapsed, setCollapsed] = useState(compact);

  useEffect(() => {
    if (compact) return;
    const saved = localStorage.getItem(KEY);
    if (saved) queueMicrotask(() => setCollapsed(saved === "1"));
  }, [compact]);

  function toggle() {
    setCollapsed(!collapsed);
    if (!compact) localStorage.setItem(KEY, collapsed ? "0" : "1");
  }

  const hidden = collapsed ? "md:hidden" : "";
  const item = `flex items-center gap-3 whitespace-nowrap rounded-lg border-l-2 px-3 py-2 text-sm font-bold ${collapsed ? "md:justify-center md:px-0" : ""}`;

  return (
    <div className="bq flex min-h-dvh flex-col bg-slate-950" data-accent={current?.id}>
      <HostHeader mode={current?.name} />
      <div className="flex min-w-0 flex-1 flex-col md:flex-row">
        <aside
          className={`flex shrink-0 gap-2 overflow-x-auto border-b border-slate-700 bg-slate-900/60 p-2 md:sticky md:top-14 md:h-[calc(100dvh-3.5rem)] md:flex-col md:gap-1 md:overflow-y-auto md:border-b-0 md:border-r ${collapsed ? "md:w-16" : "md:w-56"}`}
        >
          <button
            type="button"
            onClick={toggle}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Seitenleiste ausklappen" : "Seitenleiste einklappen"}
            className="hidden cursor-pointer self-end rounded-lg px-2 py-1 text-slate-400 hover:text-white md:block"
          >
            {collapsed ? "»" : "«"}
          </button>

          <p className={`hidden px-3 text-[0.65rem] font-black uppercase tracking-widest text-slate-400 md:block ${hidden}`}>
            Spielmodi
          </p>
          <nav aria-label="Spielmodi" className="flex gap-1 md:flex-col">
            {listed.map((mode) => (
              // data-accent faerbt jeden Eintrag in seiner eigenen Farbe.
              <Link
                key={mode.id}
                href={mode.host}
                data-accent={mode.id}
                title={mode.name}
                aria-label={mode.name}
                aria-current={mode === current ? "true" : undefined}
                className={`${item} ${mode === current ? "border-cyan-400 bg-cyan-950 text-white" : "border-transparent text-slate-300 hover:bg-slate-800"}`}
              >
                <span className="text-cyan-400">
                  <ModeIcon id={mode.id} />
                </span>
                <span className={hidden}>{mode.name}</span>
              </Link>
            ))}
          </nav>

          {current && (
            <>
              <p className={`mt-3 hidden px-3 text-[0.65rem] font-black uppercase tracking-widest text-slate-400 md:block ${hidden}`}>
                Verwaltung
              </p>
              <nav aria-label={current.name} className={`flex gap-1 md:flex-col ${hidden}`}>
                {current.pages.map((page) => (
                  <Link
                    key={page.href}
                    href={page.href}
                    aria-current={page.href === path ? "page" : undefined}
                    className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm ${page.href === path ? "bg-slate-800 font-bold text-cyan-300" : "text-slate-300 hover:bg-slate-800"}`}
                  >
                    {page.label}
                  </Link>
                ))}
              </nav>
            </>
          )}
        </aside>
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}
