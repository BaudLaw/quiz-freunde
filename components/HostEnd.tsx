import Link from "next/link";
import type { ReactNode } from "react";

// Spielende beim Host: kleine Rangliste und die Wege weiter. Die grosse
// Siegerehrung laeuft nur auf dem Display.
export default function HostEnd({
  rows,
  onNewGame,
  children,
  unit = "P",
}: {
  rows: { id: string; name: string; place: number; points?: number; score?: number | string }[];
  onNewGame: () => void;
  children?: ReactNode;
  unit?: string;
}) {
  return (
    <div className="mx-auto grid max-w-sm gap-3 p-4">
      <h1 className="text-center text-xl font-black">Spiel beendet</h1>
      <ol className="grid gap-1 rounded-xl border border-slate-700 p-3 text-sm">
        {rows.map((row) => (
          <li key={row.id} className="flex justify-between gap-3">
            <span>
              {row.place}. {row.name}
              {row.place === 1 && " 🏆"}
            </span>
            <strong>{row.points ?? row.score} {unit}</strong>
          </li>
        ))}
      </ol>
      <button type="button" onClick={onNewGame} className="cursor-pointer rounded-xl bg-cyan-500 px-4 py-3 font-black text-black">
        Neues Spiel hosten
      </button>
      <Link href="/#modi" className="rounded-xl border border-cyan-400/60 px-4 py-3 text-center font-bold">
        Alle Spielmodi
      </Link>
      <div className="flex flex-wrap justify-center gap-2 text-sm">{children}</div>
    </div>
  );
}
