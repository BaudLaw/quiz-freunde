// Datentypen fuer den Spielmodus "Higher or Lower".

export type HlItem = { id: string; name: string; value: number; image: string };

export type HlSetMeta = {
  title: string;
  category: string;
  difficulty: number;
  description: string;
  unit: string;
  source: string;
  dataDate: string;
};

export type HlSet = HlSetMeta & { id: string; items: HlItem[] };

export type HlPlayer = {
  id: string;
  name: string;
  lives: number;
  points: number;
  // Richtige Einordnungen: gesamt und in der laufenden Kategorie.
  correct: number;
  categoryCorrect: number;
  // Summe der Leben, die am Ende jeder Kategorie uebrig waren.
  livesTotal: number;
  // Runde, in der das letzte Leben verloren ging.
  outRound: number | null;
};

export type HlEvent = {
  seq: number;
  type: "none" | "category" | "correct" | "wrong" | "finished";
  itemId?: string;
  playerId?: string;
};

export type HlResult = { playerId: string; place: number; points: number };

export type HlState = {
  settings: { lives: number; timerSeconds: number };
  players: HlPlayer[];
  sets: HlSet[];
  setIndex: number;
  // Eingeordnete Antworten von links (tief) nach rechts (hoch).
  placed: string[];
  // Anzeigereihenfolge der uebrigen Antworten.
  open: string[];
  // noLives: alle raus, der Host entscheidet. categoryDone: Werte noch verdeckt.
  phase: "playing" | "noLives" | "categoryDone" | "revealed" | "finished";
  // Index des Spielers am Zug, wer die Runde beginnt und die Rundennummer.
  turn: number;
  start: number;
  round: number;
  suddenDeath: boolean;
  results: HlResult[];
  timerEnd: number;
  timerLeft: number;
  event: HlEvent;
};
