// Alle Spielmodi an einem Ort: Kacheln, Navigation und Spielregeln.
import type { TvMode } from "./state";

export const MODES: {
  id: Exclude<TvMode, "">;
  name: string;
  host: string;
  pages: { href: string; label: string }[];
  rules: string[];
}[] = [
  {
    id: "jeopardy",
    name: "Jeopardy",
    host: "/host",
    pages: [
      { href: "/host", label: "Spiel hosten" },
      { href: "/pools", label: "Fragenpools" },
      { href: "/generator", label: "Generator" },
      { href: "/quiz-sets", label: "Quiz-Sets" },
    ],
    rules: [
      "Wer am Zug ist, wählt ein Feld und antwortet zuerst.",
      "Die anderen können im Hintergrund schon buzzern. Bei falscher Antwort ist die schnellste Person dran.",
      "Richtig gibt die Punkte des Felds, falsch zieht sie ab.",
      "Fünf versteckte Jackpotfelder geben 200 Punkte extra.",
    ],
  },
  {
    id: "higher-lower",
    name: "Higher or Lower",
    host: "/higher-lower/host",
    pages: [
      { href: "/higher-lower/host", label: "Spiel hosten" },
      { href: "/higher-lower/sets", label: "Ranking-Sets" },
    ],
    rules: [
      "Reihum eine Karte nennen und sagen, wo sie auf den Zeitstrahl gehört: links tiefer, rechts höher.",
      "Falsch eingeordnet kostet ein Herz. Ohne Herzen bist du in dieser Kategorie raus.",
      "Punkte pro Kategorie: 3 für Platz 1, 2 für Platz 2, 1 für Platz 3.",
      "Die Werte werden erst bei der Auflösung gezeigt.",
    ],
  },
  {
    id: "bluff",
    name: "Bluff Quiz",
    host: "/bluff/host",
    pages: [
      { href: "/bluff/host", label: "Spiel hosten" },
      { href: "/bluff/questions", label: "Fragen" },
    ],
    rules: [
      "Alle erfinden auf dem Handy eine falsche, aber glaubwürdige Antwort.",
      "Danach wählt jede Person die Antwort, die sie für richtig hält. Die eigene ist gesperrt.",
      "Richtig gewählt: 100 Punkte.",
      "Für jede getäuschte Person: 50 Punkte.",
    ],
  },
];

// Alle sechs Kacheln in Anzeige-Reihenfolge; ohne "mode" noch nicht spielbar.
// focus: welcher Teil des quadratischen Bilds sichtbar bleibt (0 oben, 100 unten).
// zoom: dasselbe fuer das Bild ueber den ganzen Fernseher.
export const TILES: { id: string; name: string; glow: string; focus: number; zoom: number }[] = [
  { id: "jeopardy", name: "Jeopardy", glow: "#22b7ff", focus: 100, zoom: 60 },
  { id: "higher-lower", name: "Higher or Lower", glow: "#2fe27a", focus: 45, zoom: 42 },
  { id: "bluff", name: "Bluff Quiz", glow: "#b060ff", focus: 55, zoom: 55 },
  { id: "quiz-casino", name: "Quiz Casino", glow: "#ffc928", focus: 40, zoom: 35 },
  { id: "impostor", name: "Impostor", glow: "#ff3b3b", focus: 40, zoom: 30 },
  { id: "guess-the-price", name: "Guess the Price", glow: "#ff8a1f", focus: 55, zoom: 60 },
];
