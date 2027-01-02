// Eigene Toene von Quiz Casino. Zum Austauschen eine Datei in public/sounds/
// legen und hier den Pfad aendern.
export const CASINO_SOUNDS = {
  deal: "/sounds/casino_deal.mp3",
  chip: "/sounds/casino_chip.mp3",
  check: "/sounds/casino_check.mp3",
  allin: "/sounds/casino_allin.mp3",
  card: "/sounds/casino_card.mp3",
  win: "/sounds/casino_win.mp3",
  join: "/sounds/buzz.mp3",
  end: "/sounds/winner_fanfare.mp3",
};

// Welches Ereignis welchen Ton ausloest.
export const EVENT_SOUNDS: Record<string, keyof typeof CASINO_SOUNDS> = {
  join: "join",
  deal: "deal",
  guess: "card",
  bet: "chip",
  call: "chip",
  raise: "chip",
  allin: "allin",
  check: "check",
  fold: "card",
  hint: "card",
  reveal: "card",
  payout: "win",
  finished: "end",
};
