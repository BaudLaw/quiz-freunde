// Bei verkleinertem Bild liegen "fixed"-Elemente im skalierten Rahmen. Damit
// eine Karte genau auf ihrem Feld startet, wird die Lage zurueckgerechnet.
export function rectInFrame(element: Element) {
  const rect = element.getBoundingClientRect();
  const frame = element.closest<HTMLElement>("[data-tv-frame]");
  if (!frame) return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  const box = frame.getBoundingClientRect();
  const scale = box.width / frame.offsetWidth || 1;
  return {
    left: (rect.left - box.left) / scale,
    top: (rect.top - box.top) / scale,
    width: rect.width / scale,
    height: rect.height / scale,
  };
}
