// Alle Spielmodi an einem Ort: Kacheln, Navigation und Spielregeln.
import type { TvMode } from "./state";

export type Mode = {
  id: Exclude<TvMode, "">;
  name: string;
  host: string;
  pages: { href: string; label: string }[];
  rules: string[];
};

export const MODES: Mode[] = [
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

// Noch in Erprobung: ueber /casino/host spielbar, aber ohne Kachel und ohne
// Eintrag in der Moduswahl. Zum Freischalten in MODES verschieben.
export const CASINO: Mode = {
  id: "quiz-casino",
  name: "Quiz Casino",
  host: "/casino/host",
  pages: [
    { href: "/casino/host", label: "Spiel hosten" },
    { href: "/casino/questions", label: "Fragen" },
  ],
  rules: [
    "Alle schätzen geheim eine Zahl. Diese Schätzung ist deine Pokerhand.",
    "Gesetzt wird in drei Runden: check, call, raise, fold oder All-in.",
    "Nach der ersten und zweiten Setzrunde gibt es je einen Hinweis.",
    "Beim Showdown gewinnt die beste Schätzung den Pot. Am Ende zählt der grösste Stapel.",
  ],
};

export const ALL_MODES: Mode[] = [...MODES, CASINO];

// Alle sechs Kacheln in Anzeige-Reihenfolge; ohne "mode" noch nicht spielbar.
export const TILES: { id: string; name: string }[] = [
  { id: "jeopardy", name: "Jeopardy" },
  { id: "higher-lower", name: "Higher or Lower" },
  { id: "bluff", name: "Bluff Quiz" },
  { id: "quiz-casino", name: "Quiz Casino" },
  { id: "impostor", name: "Impostor" },
  { id: "guess-the-price", name: "Guess the Price" },
];
