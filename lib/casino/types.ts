export type CasinoQuestion = {
  id: string;
  question: string;
  answer: string;
  unit: string;
  hint1: string;
  hint2: string;
  category: string;
  difficulty: number;
  source: string;
  imageUrl: string;
};

export type CasinoSettings = {
  startChips: number;
  smallBlind: number;
  // Blinds verdoppeln sich alle n Fragen; 0 = nie.
  blindEvery: number;
  // 0 = ohne Timer. Laeuft er ab, passiert nichts.
  timerSeconds: number;
};

export type Seat = { id: string; name: string; chips: number; out: boolean };

export type ActionType = "fold" | "check" | "call" | "bet" | "raise" | "allin";

export type Pot = { amount: number; eligible: string[] };
export type PotResult = Pot & { winners: string[]; shares: Record<string, number> };
export type Payout = { pots: PotResult[]; refunds: Record<string, number> };

export type Hand = {
  dealer: string;
  sb: string;
  bb: string;
  bigBlind: number;
  // Einsaetze der ganzen Hand und der laufenden Setzrunde.
  committed: Record<string, number>;
  street: Record<string, number>;
  // Setzrunde 1 bis 3; 0 = noch keine.
  round: number;
  hints: number;
  currentBet: number;
  // Letzte volle Erhoehung; bestimmt das Mindest-Raise.
  lastRaise: number;
  // Einsatzstand beim letzten Zug eines Spielers in dieser Runde.
  acted: Record<string, number>;
  actor: string;
  // Zaehlt jeden Zug; doppelte Klicks passen nicht mehr.
  turn: number;
  folded: string[];
  guesses: Record<string, string>;
  last: Record<string, string>;
  revealed: string[];
  solution: boolean;
  payout: Payout | null;
};

// lobby: Beitritt. guess: Schaetzen. betting: Setzrunde (actor leer =
// abgeschlossen). hint: Hinweis gezeigt. showdown: Karten aufdecken.
// payout: Pot berechnet. hand_complete: ausbezahlt.
export type Phase =
  | "lobby"
  | "guess"
  | "betting"
  | "hint"
  | "showdown"
  | "payout"
  | "hand_complete"
  | "finished";

export type CasinoEvent = {
  seq: number;
  type: string;
  playerId?: string;
};

export type CasinoState = {
  phase: Phase;
  settings: CasinoSettings;
  questions: CasinoQuestion[];
  players: Seat[];
  // Nummer der Frage, ab 0.
  index: number;
  hand: Hand | null;
  paused: boolean;
  timerEnd: number;
  events: CasinoEvent[];
  seq: number;
};
