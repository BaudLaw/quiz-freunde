import assert from "node:assert/strict";
import { test } from "node:test";
import { register } from "node:module";

// Erlaubt Importe ohne ".ts" wie in der App.
register(
  "data:text/javascript," +
    encodeURIComponent(
      "export async function resolve(s, c, next) { try { return await next(s, c); } catch (e) { if (s.startsWith('.')) return next(s + '.ts', c); throw e; } }"
    )
);
const E = await import("../lib/casino/engine.ts");
const V = await import("../lib/casino/view.ts");
const N = await import("../lib/casino/numbers.ts");

const question = (answer = "100") => ({ question: "?", answer, unit: "", hint1: "a", hint2: "b" });
const NAMES = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"];

// Dealer ist der erste Sitz.
function game(chips, settings = {}, answer = "100", count = 3) {
  let s = E.createState(
    { startChips: 1000, smallBlind: 10, blindEvery: 0, timerSeconds: 0, ...settings },
    Array.from({ length: count }, () => question(answer))
  );
  for (const name of NAMES.slice(0, chips.length)) s = E.addPlayer(s, name, name);
  s.players.forEach((p, i) => (p.chips = chips[i]));
  return E.startGame(s, 0);
}
const guess = (s, values) =>
  Object.entries(values).reduce((acc, [id, v]) => E.submitGuess(acc, id, String(v)), s);
const play = (s, moves) => moves.reduce((acc, [id, type, to]) => E.act(acc, id, type, to), s);
const total = (s) =>
  s.players.reduce((sum, p) => sum + p.chips, 0) +
  (s.hand && !["hand_complete", "finished"].includes(s.phase) ? E.potTotal(s.hand) : 0);
const chips = (s) => Object.fromEntries(s.players.map((p) => [p.id, p.chips]));

test("Zahlen: Schweizer Schreibweise, Komma und exakte Abstaende", () => {
  assert.equal(N.parseNumber("405'000"), "405000");
  assert.equal(N.parseNumber(" 1,50 "), "1.5");
  assert.equal(N.parseNumber("-0"), "0");
  assert.equal(N.parseNumber("abc"), null);
  assert.equal(N.parseNumber("1e5"), null);
  // Mit Fliesskomma waeren 0.1 und 0.3 von 0.2 nicht gleich weit entfernt.
  assert.equal(N.distance("0.1", "0.2"), N.distance("0.3", "0.2"));
  assert.equal(N.formatNumber("405000.5"), "405’000.5");
});

test("Blinds und Reihenfolge: zu dritt und zu zweit", () => {
  let s = game([1000, 1000, 1000]);
  assert.deepEqual([s.hand.dealer, s.hand.sb, s.hand.bb], ["A", "B", "C"]);
  s = E.startBetting(guess(s, { A: 1, B: 2, C: 3 }));
  assert.equal(s.hand.actor, "A");

  let two = game([1000, 1000]);
  assert.deepEqual([two.hand.sb, two.hand.bb], ["A", "B"]);
  two = E.startBetting(guess(two, { A: 1, B: 2 }));
  assert.equal(two.hand.actor, "A");
  two = play(two, [["A", "call"], ["B", "check"]]);
  two = E.startBetting(E.showHint(two));
  assert.equal(two.hand.actor, "B", "nach dem Flop zuerst der Big Blind");
});

test("Big Blind darf nach reinen Calls erhoehen", () => {
  let s = E.startBetting(guess(game([1000, 1000, 1000]), { A: 1, B: 2, C: 3 }));
  s = play(s, [["A", "call"], ["B", "call"]]);
  assert.equal(s.hand.actor, "C");
  assert.deepEqual(E.legalActions(s, "C").actions, ["check", "raise", "allin"]);
  s = E.act(s, "C", "raise", 60);
  assert.equal(s.hand.actor, "A");
  s = play(s, [["A", "call"], ["B", "fold"]]);
  assert.equal(s.hand.actor, "");
  assert.equal(E.legalActions(s, ""), null, "Runde zu: niemand am Zug");
  assert.equal(E.potTotal(s.hand), 140);
});

test("Raise-Kette: Mindest-Raise folgt der letzten vollen Erhoehung", () => {
  let s = E.startBetting(guess(game([1000, 1000, 1000]), { A: 1, B: 2, C: 3 }));
  assert.equal(E.legalActions(s, "A").min, 40);
  s = E.act(s, "A", "raise", 100);
  assert.equal(E.legalActions(s, "B").min, 180);
  assert.throws(() => E.act(s, "B", "raise", 150), /Mindestens 180/);
  s = E.act(s, "B", "raise", 300);
  assert.equal(E.legalActions(s, "C").min, 500);
});

test("Kleines All-in oeffnet das Raise-Recht nicht, kumuliert schon", () => {
  let s = E.startBetting(guess(game([1000, 130, 1000]), { A: 1, B: 2, C: 3 }));
  s = E.act(s, "A", "raise", 100);
  s = E.act(s, "B", "allin"); // auf 130: nur 30 mehr, voll waeren 80
  s = E.act(s, "C", "call");
  assert.equal(s.hand.actor, "A");
  assert.deepEqual(E.legalActions(s, "A").actions, ["fold", "call"]);

  // Zwei kleine All-ins, zusammen eine volle Erhoehung.
  let k = E.startBetting(guess(game([1000, 150, 190, 1000]), { A: 1, B: 2, C: 3, D: 4 }));
  k = play(k, [["D", "raise", 100], ["A", "call"], ["B", "allin"], ["C", "allin"]]);
  assert.equal(k.hand.actor, "D");
  assert.ok(E.legalActions(k, "D").actions.includes("raise"));
  assert.equal(E.legalActions(k, "D").min, 270);
});

test("Side Pot nach dem Beispiel: A gewinnt den Main Pot, B den Rest", () => {
  let s = E.startBetting(guess(game([100, 300, 300]), { A: 100, B: 120, C: 200 }));
  s = play(s, [["A", "allin"], ["B", "allin"], ["C", "call"]]);
  assert.equal(s.hand.actor, "");
  s = E.startBetting(E.showHint(s));
  assert.equal(s.hand.actor, "", "alle all-in: nichts mehr zu setzen");
  s = E.startBetting(E.showHint(s));
  s = E.startShowdown(s);
  s = E.reveal(E.reveal(E.reveal(s)));
  s = E.showSolution(s);
  assert.deepEqual(
    s.hand.payout.pots.map((p) => [p.amount, p.eligible, p.winners]),
    [[300, ["A", "B", "C"], ["A"]], [400, ["B", "C"], ["B"]]]
  );
  s = E.payOut(s);
  assert.deepEqual(chips(s), { A: 300, B: 400, C: 0 });
  assert.equal(s.players[2].out, true);
  assert.throws(() => E.payOut(s), /nichts auszuzahlen/);
});

test("Gleich gute Schaetzungen teilen, Restchip links vom Dealer", () => {
  const { pots, refunds } = E.buildPots({ A: 25, B: 25, C: 25 }, []);
  assert.deepEqual([pots[0].amount, refunds], [75, {}]);

  let s = E.startBetting(guess(game([1000, 1000, 1000], { smallBlind: 7 }), { A: 0, B: 90, C: 110 }));
  s = play(s, [["A", "call"], ["B", "fold"], ["C", "check"]]);
  s = E.startBetting(E.showHint(s));
  s = play(s, [["C", "check"], ["A", "check"]]);
  s = E.startBetting(E.showHint(s));
  s = play(s, [["C", "check"], ["A", "check"]]);
  s = E.showSolution(E.reveal(E.reveal(E.startShowdown(s))));
  assert.deepEqual(s.hand.payout.pots[0].shares, { C: 35 });

  const t = structuredClone(s);
  t.hand.guesses = { A: "90", C: "110" };
  t.phase = "showdown";
  t.hand.committed = { A: 14, B: 7, C: 14 };
  const split = E.showSolution(t).hand.payout.pots[0];
  assert.deepEqual(split.winners, ["C", "A"]);
  assert.deepEqual(split.shares, { C: 18, A: 17 });
});

test("Alle anderen folden: sofort entschieden, Ueberschuss zurueck", () => {
  let s = E.startBetting(guess(game([1000, 1000, 1000]), { A: 1, B: 2, C: 3 }));
  s = play(s, [["A", "raise", 200], ["B", "fold"], ["C", "fold"]]);
  assert.equal(s.phase, "payout");
  assert.deepEqual(s.hand.payout.refunds, { A: 180 });
  s = E.payOut(s);
  assert.deepEqual(chips(s), { A: 1030, B: 990, C: 980 });
});

test("Zu kleiner Blind ist All-in und schaetzt trotzdem mit", () => {
  let s = game([1000, 5, 1000]);
  assert.equal(s.players[1].chips, 0);
  assert.throws(() => E.startBetting(s), /geschätzt/);
  s = E.startBetting(guess(s, { A: 1, B: 100, C: 3 }));
  assert.equal(s.hand.actor, "A");
  assert.equal(E.legalActions(s, "A").toCall, 20);
});

test("Dealer wandert ueber Ausgeschiedene, Blinds verdoppeln sich", () => {
  assert.deepEqual(E.blindsFor({ smallBlind: 10, blindEvery: 3 }, 6), { small: 40, big: 80 });
  let s = game([1000, 1000, 1000]);
  s = play(E.startBetting(guess(s, { A: 1, B: 2, C: 3 })), [["A", "fold"], ["B", "fold"]]);
  s = E.nextHand(E.payOut(s));
  assert.deepEqual([s.hand.dealer, s.hand.sb, s.hand.bb], ["B", "C", "A"]);
});

test("Host: aussetzen, fuer jemanden handeln, abbrechen", () => {
  let s = guess(game([1000, 1000, 1000]), { A: 1, B: 2 });
  s = E.sitOut(s, "C");
  s = E.startBetting(s);
  s = E.forceAction(s);
  assert.deepEqual(s.hand.folded, ["C", "A"]);
  const ended = E.finishGame(E.startBetting(guess(game([1000, 1000]), { A: 1, B: 2 })));
  assert.deepEqual(chips(ended), { A: 1000, B: 1000 });
});

test("Zufallsspiele mit 2 bis 10 Spielern: Chips bleiben erhalten, nichts haengt", () => {
  let seed = 7;
  const random = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;

  for (let round = 0; round < 600; round++) {
    const count = 2 + (round % 9);
    const stacks = Array.from({ length: count }, () => (random(3) ? 1000 : 5 + random(300)));
    const sum = stacks.reduce((a, b) => a + b, 0);
    let s = game(stacks, { blindEvery: 2 }, "50", 6);
    let steps = 0;

    while (s.phase !== "finished") {
      assert.ok(++steps < 2000, `Spiel ${round} haengt in ${s.phase}`);
      if (s.phase === "guess") {
        for (const p of E.missingGuesses(s)) s = E.submitGuess(s, p.id, String(random(101)));
        s = E.startBetting(s);
      } else if (s.phase === "betting" && s.hand.actor) {
        const id = s.hand.actor;
        const legal = E.legalActions(s, id);
        assert.ok(legal.actions.length, "keine Aktion moeglich");
        const type = legal.actions[random(legal.actions.length)];
        const to = type === "bet" || type === "raise" ? legal.min + random(legal.max - legal.min + 1) : undefined;
        s = E.act(s, id, type, to);
      } else if (s.phase === "betting") {
        s = s.hand.round < 3 ? E.showHint(s) : E.startShowdown(s);
      } else if (s.phase === "hint") s = E.startBetting(s);
      else if (s.phase === "showdown") {
        while (s.hand.revealed.length < E.revealOrder(s).length) s = E.reveal(s);
        s = E.showSolution(s);
      } else if (s.phase === "payout") {
        const paid = s.hand.payout.pots.reduce((a, p) => a + p.amount, 0);
        const back = Object.values(s.hand.payout.refunds).reduce((a, b) => a + b, 0);
        assert.equal(paid + back, E.potTotal(s.hand));
        s = E.payOut(s);
      } else if (s.phase === "hand_complete") s = E.nextHand(s);
      assert.equal(total(s), sum, `Chips in Spiel ${round}, ${s.phase}`);
      for (const viewer of [{ kind: "host" }, { kind: "display" }, { kind: "player", id: "A" }]) {
        const view = V.buildView("ABCDEF", steps, s, viewer);
        if (viewer.kind !== "host" && !s.hand?.solution) {
          assert.equal(view.answer, null, "Loesung zu frueh sichtbar");
          assert.ok(view.players.every((p) => p.guess === null), "fremde Schaetzung sichtbar");
        }
      }
      assert.ok(s.players.every((p) => Number.isInteger(p.chips) && p.chips >= 0));
    }
  }
});
