"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import AdminLogoutButton from "@/components/AdminLogoutButton";
import Settings from "@/components/tv/Settings";
import { openTv } from "@/lib/tv/client";
import { MODES } from "@/lib/tv/modes";

const pill =
  "inline-flex min-h-[38px] cursor-pointer items-center rounded-full border px-4 text-sm font-bold";
const idle = `${pill} border-slate-400/35 bg-slate-900/70 text-sky-100 hover:border-cyan-300`;
const active = `${pill} border-cyan-300 bg-cyan-500 text-black`;

// Kopfzeile aller Host-Seiten: Modi, Fernseher, Zahnrad und Logout.
export default function HostHeader({ sub = true }: { sub?: boolean }) {
  const path = usePathname();
  const current = MODES.find((mode) => mode.pages.some((page) => page.href === path));

  return (
    <div className="grid gap-2 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Spielmodi" className="flex flex-wrap items-center gap-2">
          <Link href="/#modi" aria-label="Zur Modusauswahl" className="mr-1">
            <img src="/logo.png" alt="" className="h-10" />
          </Link>
          {MODES.map((mode) => (
            <Link key={mode.id} href={mode.host} className={mode === current ? active : idle}>
              {mode.name}
            </Link>
          ))}
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={openTv} className={idle}>
            Display öffnen
          </button>
          <Settings />
          <AdminLogoutButton />
        </div>
      </div>
      {sub && current && (
        <nav aria-label={current.name} className="flex flex-wrap gap-4 text-sm font-bold">
          {current.pages.map((page) => (
            <Link
              key={page.href}
              href={page.href}
              className={page.href === path ? "text-cyan-300 underline underline-offset-8" : "text-slate-300 hover:text-white"}
            >
              {page.label}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
