import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register(
  "data:text/javascript," +
    encodeURIComponent(
      'export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith("."))return n(s+".ts",c);throw e}}'
    )
);
const { publicView } = await import("../lib/higherLower/view.ts");
import {
  applyAction,
  createGame,
  finalRanking,
  formatValue,
  parseValue,
  validateSet,
} from "../lib/higherLower/engine.ts";

const makeSet = (id) => ({
  id,
  title: id,
  category: "",
  difficulty: 2,
  description: "",
  unit: "",
  source: "",
  dataDate: "",
  items: Array.from({ length: 11 }, (_, i) => ({
    id: `i${(i + 1) * 10}`,
    name: `n${i}`,
    value: (i + 1) * 10,
    image: "",
  })),
});

const game = (names = ["Anna", "Ben"], extra = {}) =>
  createGame(names, [makeSet("a"), makeSet("b")], { lives: 2, timerSeconds: 0, ...extra }, 1000);

const reveal = (s) => applyAction(s, { type: "reveal" }, 0);

// Richtige bzw. falsche Position einer offenen Antwort.
const value = (s, id) => s.sets[s.setIndex].items.find((i) => i.id === id).value;
const right = (s, id) => s.placed.filter((p) => value(s, p) < value(s, id)).length;
const play = (s, ok) => {
  const id = s.open[0];
  const pos = ok ? right(s, id) : right(s, id) === 0 ? 1 : 0;
  return applyAction(s, { type: "place", itemId: id, position: pos }, 2000);
};

test("Median liegt zu Beginn, zehn Antworten offen", () => {
  const s = game();
  assert.deepEqual(s.placed, ["i60"]);
  assert.equal(s.open.length, 10);
});

test("Dynamisches Einfuegen: 100 rechts von 60, dann 80 dazwischen", () => {
  let s = game();
  s = applyAction(s, { type: "place", itemId: "i100", position: 1 }, 0);
  s = applyAction(s, { type: "place", itemId: "i80", position: 1 }, 0);
  assert.deepEqual(s.placed, ["i60", "i80", "i100"]);
  s = applyAction(s, { type: "place", itemId: "i70", position: 3 }, 0);
  assert.equal(s.event.type, "wrong");
  assert.deepEqual(s.placed, ["i60", "i80", "i100"]);
  assert.ok(s.open.includes("i70"));
});

test("Runde wird zu Ende gespielt, dann gewinnt der Ueberlebende", () => {
  let s = game();
  s = play(s, false); // Anna 1
  s = play(s, false); // Ben 1
  s = play(s, false); // Anna raus
  assert.equal(s.phase, "playing");
  assert.equal(s.turn, 1);
  s = play(s, true); // Ben ueberlebt die Runde
  assert.equal(s.phase, "categoryDone");
  assert.deepEqual(s.players.map((p) => p.points), [0, 0]);
  assert.throws(() => applyAction(s, { type: "next" }, 0));
  s = reveal(s);
  assert.deepEqual(s.results.map((r) => [r.playerId, r.points]), [["p2", 3], ["p1", 2]]);
});

test("Beide in derselben Runde raus: Host waehlt Stechen oder Aufloesen", () => {
  let s = game();
  for (let i = 0; i < 4; i++) s = play(s, false);
  assert.equal(s.phase, "noLives");
  assert.equal(reveal(s).phase, "revealed");
  s = applyAction(s, { type: "suddenDeath" }, 0);
  assert.equal(s.phase, "playing");
  assert.deepEqual(s.players.map((p) => p.lives), [1, 1]);
  assert.equal(s.suddenDeath, true);
  s = play(s, false);
  s = play(s, true);
  assert.equal(reveal(s).results[0].playerId, "p2");
});

test("Letzter Spieler der Runde fliegt raus: sofort fertig", () => {
  let s = game();
  s = play(s, true);
  s = play(s, false);
  s = play(s, true);
  s = play(s, false);
  assert.equal(s.phase, "categoryDone");
  assert.equal(reveal(s).results[0].playerId, "p1");
});

test("Alle Karten gelegt: Herzen, dann Treffer, Gleichstand teilt Punkte", () => {
  let s = game(["A", "B", "C"]);
  while (s.phase === "playing") s = play(s, true);
  s = reveal(s);
  // 10 Karten, A 4 Treffer, B und C je 3
  assert.deepEqual(s.results.map((r) => [r.place, r.points]), [[1, 3], [2, 2], [2, 2]]);
});

test("Naechste Kategorie: Leben zurueck, Start rotiert, Punkte bleiben", () => {
  let s = game();
  while (s.phase === "playing") s = play(s, s.turn === 0);
  s = applyAction(reveal(s), { type: "next" }, 0);
  assert.equal(s.setIndex, 1);
  assert.equal(s.turn, 1);
  assert.deepEqual(s.players.map((p) => p.lives), [2, 2]);
  assert.equal(s.players[0].points, 3);
  s = applyAction(s, { type: "end" }, 0);
  assert.equal(finalRanking(s.players)[0].name, "Anna");
});

test("Leben manuell, Ueberspringen, ungueltige Zuege", () => {
  let s = game(["A", "B", "C"]);
  s = applyAction(s, { type: "lives", playerId: "p1", delta: -1 }, 0);
  s = applyAction(s, { type: "lives", playerId: "p1", delta: -1 }, 0);
  assert.equal(s.turn, 1);
  s = applyAction(s, { type: "skip" }, 0);
  assert.equal(s.turn, 2);
  s = applyAction(s, { type: "skip" }, 0);
  assert.equal(s.turn, 1);
  assert.throws(() => applyAction(s, { type: "place", itemId: "i60", position: 0 }, 0));
  assert.throws(() => applyAction(s, { type: "place", itemId: s.open[0], position: 5 }, 0));
  assert.throws(() => applyAction(s, { type: "next" }, 0));
});

test("Timer pausieren und fortsetzen", () => {
  let s = game(["A", "B"], { timerSeconds: 30 });
  assert.equal(s.timerEnd, 31000);
  s = applyAction(s, { type: "timer", command: "pause" }, 11000);
  assert.equal(s.timerLeft, 20000);
  s = applyAction(s, { type: "timer", command: "start" }, 50000);
  assert.equal(s.timerEnd, 70000);
});

test("Zahlen und Pruefung", () => {
  assert.equal(parseValue("1'000'000"), 1000000);
  assert.equal(parseValue("1.000.000"), 1000000);
  assert.equal(parseValue("1,5"), 1.5);
  assert.equal(parseValue("1.234,5"), 1234.5);
  assert.equal(parseValue("abc"), null);
  assert.equal(formatValue(1999, "Jahr"), "1999");
  const items = makeSet("x").items;
  assert.deepEqual(validateSet("T", items), []);
  items[1].value = 10;
  assert.equal(validateSet("T", items).length, 1);
  assert.equal(validateSet("T", items.slice(1)).length, 1);
});

test("Werte bleiben bis zur Aufloesung verdeckt", async () => {
  let s = game();
  s = applyAction(s, { type: "place", itemId: "i100", position: 1 }, 0);
  const hidden = publicView("X", 1, s);
  assert.deepEqual(hidden.placed.map((c) => c.value), [60, undefined]);
  assert.ok(hidden.open.every((c) => c.value === undefined));
  while (s.phase === "playing") s = play(s, false);
  const shown = publicView("X", 2, reveal(s));
  assert.equal(shown.open.length, 0);
  assert.deepEqual(shown.placed.map((c) => c.value), [10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110]);
  assert.equal(shown.placed.filter((c) => c.missed).length, 9);
});
