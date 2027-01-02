import TileFace from "@/components/tv/TileFace";
import { MODES, TILES } from "@/lib/tv/modes";

// Alle Spielmodi auf einen Blick, ohne Scrollen. Ohne onSelect nur zum Zeigen.
export default function ModeGrid({
  onSelect,
}: {
  onSelect?: (mode: (typeof MODES)[number]) => void;
}) {
  return (
    <div className="grid w-[min(92vw,56vh)] grid-cols-2 gap-[clamp(0.5rem,1.9vw,2.4rem)] landscape:w-[min(85vw,132vh)] landscape:grid-cols-3">
      {TILES.map((tile) => {
        const mode = MODES.find((entry) => entry.id === tile.id);
        const image = <TileFace tile={tile} />;

        if (mode && onSelect) {
          return (
            <button key={tile.id} type="button" aria-label={tile.name} onClick={() => onSelect(mode)} className="mode-tile mode-tile-active">
              {image}
            </button>
          );
        }

        // Noch nicht spielbar oder nur zum Zeigen.
        return (
          <div key={tile.id} data-tile={tile.id} role="img" aria-label={tile.name} className="mode-tile">
            {image}
          </div>
        );
      })}
    </div>
  );
}
