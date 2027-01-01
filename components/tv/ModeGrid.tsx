import { MODES, TILES } from "@/lib/tv/modes";

// Alle Spielmodi auf einen Blick, ohne Scrollen. Ohne onSelect nur zum Zeigen.
export default function ModeGrid({
  onSelect,
}: {
  onSelect?: (mode: (typeof MODES)[number]) => void;
}) {
  return (
    <div className="grid w-[min(92vw,56vh)] grid-cols-2 gap-[clamp(0.5rem,1.9vw,2.4rem)] landscape:w-[min(85vw,146vh)] landscape:grid-cols-3">
      {TILES.map((tile) => {
        const mode = MODES.find((entry) => entry.id === tile.id);
        const style = { "--tile-glow": tile.glow } as React.CSSProperties;
        const image = (
          <img src={`/tiles/${tile.id}.webp`} alt={tile.name} className="h-full w-full object-contain" />
        );

        if (mode && onSelect) {
          return (
            <button key={tile.id} type="button" style={style} onClick={() => onSelect(mode)} className="mode-tile mode-tile-active">
              {image}
            </button>
          );
        }

        return (
          <div key={tile.id} data-tile={tile.id} style={style} className="mode-tile relative">
            {image}
            {/* Nur beim Host: diese Modi gibt es noch nicht. */}
            {!mode && onSelect && (
              <span className="absolute right-[6%] top-[7%] rounded-full bg-black/75 px-3 py-1 text-[clamp(0.55rem,0.8vw,0.9rem)] font-black uppercase tracking-widest text-white">
                Kommt bald
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
