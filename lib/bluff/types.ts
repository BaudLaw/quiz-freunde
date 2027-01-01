// Datentypen fuer den Spielmodus "Bluff Quiz".

export type BluffPhase =
  | "lobby"
  | "answer_input"
  | "voting"
  | "votes_reveal"
  | "answer_reveal"
  | "round_complete"
  | "game_finished";

export type BluffQuestion = {
  id: string;
  question: string;
  answer: string;
  category: string;
  difficulty: number;
  explanation: string;
  source: string;
  mediaUrl: string;
};

export type BluffSettings = {
  timerEnd?: number;
  timerLeft?: number;
  // Steuerung fuer Audio/Video am Display.
  mediaPlaying?: boolean;
  mediaRestart?: number;
};

export type BluffGame = {
  id: string;
  code: string;
  phase: BluffPhase;
  round: number;
  questions: BluffQuestion[];
  settings: BluffSettings;
  version: number;
};

export type BluffPlayer = { id: string; name: string; removed: boolean };

export type BluffAnswer = {
  id: string;
  round: number;
  // null = die richtige Antwort.
  player_id: string | null;
  text: string;
  position: number | null;
  revealed_at: string | null;
};

export type BluffVote = { round: number; player_id: string; answer_id: string };

export type BluffData = {
  game: BluffGame;
  players: BluffPlayer[];
  answers: BluffAnswer[];
  votes: BluffVote[];
};
