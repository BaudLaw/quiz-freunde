import { MODES, TILE_COUNT } from "@/lib/tv/modes";

const tile =
  "flex min-h-0 items-center justify-center rounded-3xl border-2 p-4 text-center font-black leading-tight text-[clamp(1.1rem,3.2vw,3rem)]";

// Alle Spielmodi auf einen Blick, ohne Scrollen. Ohne onSelect nur zum Zeigen.
export default function ModeGrid({
  onSelect,
}: {
  onSelect?: (mode: (typeof MODES)[number]) => void;
}) {
  return (
    <div className="grid min-h-0 w-full flex-1 grid-cols-2 grid-rows-3 gap-3 landscape:grid-cols-3 landscape:grid-rows-2 sm:gap-5">
      {Array.from({ length: TILE_COUNT }, (_, index) => {
        const mode = MODES[index];

        if (!mode) {
          return (
            <div key={index} className={`${tile} flex-col border-dashed border-slate-700 text-slate-600`}>
              <span>Modus {index + 1}</span>
              <span className="text-sm font-bold uppercase tracking-widest">Kommt bald</span>
            </div>
          );
        }

        const style = `${tile} quiz-panel quiz-glow border-cyan-400/60 text-cyan-300`;

        return onSelect ? (
          <button
            key={mode.id}
            type="button"
            onClick={() => onSelect(mode)}
            className={`${style} cursor-pointer transition-transform hover:scale-[1.03] hover:border-cyan-300`}
          >
            {mode.name}
          </button>
        ) : (
          <div key={mode.id} data-tile={mode.id} className={style}>
            {mode.name}
          </div>
        );
      })}
    </div>
  );
}
