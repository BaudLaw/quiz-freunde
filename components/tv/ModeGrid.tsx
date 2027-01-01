import { MODES, TILE_COUNT } from "@/lib/tv/modes";

const tile =
  "flex min-h-0 items-center justify-center rounded-[clamp(0.8rem,1.6vw,1.8rem)] border-2 p-3 text-center font-black leading-tight text-[clamp(1.05rem,2.3vw,2.75rem)] backdrop-blur-sm";

// Alle Spielmodi auf einen Blick, ohne Scrollen. Ohne onSelect nur zum Zeigen.
export default function ModeGrid({
  onSelect,
}: {
  onSelect?: (mode: (typeof MODES)[number]) => void;
}) {
  return (
    <div className="grid h-[66%] w-[92%] grid-cols-2 grid-rows-3 gap-[clamp(0.6rem,1.8vw,2rem)] landscape:h-[50vh] landscape:w-[min(72%,78rem)] landscape:grid-cols-3 landscape:grid-rows-2">
      {Array.from({ length: TILE_COUNT }, (_, index) => {
        const mode = MODES[index];

        if (!mode) {
          return (
            <div key={index} className={`${tile} flex-col border-dashed border-slate-400/60 bg-[#04101f]/75 text-slate-300`}>
              <span>Modus {index + 1}</span>
              <span className="text-[0.4em] font-bold uppercase tracking-[0.3em] text-slate-400">Kommt bald</span>
            </div>
          );
        }

        const style = `${tile} quiz-glow border-cyan-300 bg-[#061427]/85 text-white`;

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
