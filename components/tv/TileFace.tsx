import type { TILES } from "@/lib/tv/modes";

// Bild, leuchtender Rahmen und Name einer Kachel.
export default function TileFace({ tile }: { tile: (typeof TILES)[number] }) {
  return (
    <span className="tile-face">
      <img src={`/tiles/${tile.id}.webp`} alt="" style={{ objectPosition: `50% ${tile.focus}%` }} />
      <span className="tile-name">{tile.name}</span>
      <span aria-hidden className="tile-line" />
    </span>
  );
}
