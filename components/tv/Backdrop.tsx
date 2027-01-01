// Hintergrund der Modusauswahl: das Logo gross ueber die ganze Seite (nie
// verzerrt) mit zwei leuchtenden Boegen. Folgt der Farbe aus dem Zahnrad.
export default function Backdrop() {
  return (
    <div aria-hidden data-testid="backdrop" className="backdrop pointer-events-none absolute inset-0 overflow-hidden">
      <div className="backdrop-ring" />
      <div className="backdrop-logo" />
    </div>
  );
}
