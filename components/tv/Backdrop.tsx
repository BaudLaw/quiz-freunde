// Hintergrund der Modusauswahl: Dunkelblau mit zwei leuchtenden Boegen.
// Folgt der Farbe aus dem Zahnrad.
export default function Backdrop() {
  return (
    <div aria-hidden data-testid="backdrop" className="backdrop pointer-events-none absolute inset-0 overflow-hidden">
      <div className="backdrop-arc backdrop-arc-top" />
      <div className="backdrop-arc backdrop-arc-bottom" />
    </div>
  );
}
