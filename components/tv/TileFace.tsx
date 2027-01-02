import type { TILES } from "@/lib/tv/modes";

// Titel und Rahmen stecken bereits in der Grafik.
export default function TileFace({ tile }: { tile: (typeof TILES)[number] }) {
  return (
    <span className="tile-face">
      <img src={`/tiles/${tile.id}.webp`} alt="" />
    </span>
  );
}
