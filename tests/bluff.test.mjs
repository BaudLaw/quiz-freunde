import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

// Importe ohne Dateiendung (wie im Next-Projekt) aufloesen.
register(
  "data:text/javascript," +
    encodeURIComponent(
      'export async function resolve(s,c,n){try{return await n(s,c)}catch(e){if(s.startsWith("."))return n(s+".ts",c);throw e}}'
    )
);
const { scores, roundDone, everyoneAnswered, ranking } = await import("../lib/bluff/engine.ts");
const { buildView } = await import("../lib/bluff/view.ts");

const answer = (id, player_id, revealed = false) => ({
  id,
  round: 0,
  player_id,
  text: id,
  position: 0,
  revealed_at: revealed ? "x" : null,
});
const vote = (player_id, answer_id) => ({ round: 0, player_id, answer_id });
const data = (phase, revealed = []) => ({
  game: {
    code: "ABC234",
    phase,
    round: 0,
    version: 1,
    settings: {},
    questions: [{ question: "F?", answer: "GEHEIM", explanation: "ERKL", source: "Q", category: "", mediaUrl: "" }],
  },
  players: ["a", "b", "c", "d"].map((id) => ({ id, name: id.toUpperCase(), removed: false })),
  answers: [null, "a", "b", "c", "d"].map((p) => answer(p ? `x${p}` : "wahr", p, revealed.includes(p ? `x${p}` : "wahr"))),
  votes: [vote("a", "wahr"), vote("b", "xa"), vote("c", "xa"), vote("d", "xa")],
});

test("Beispiel aus der Vorgabe: 100 + 3 x 50", () => {
  const d = data("round_complete", ["wahr", "xa"]);
  assert.equal(scores(d.answers, d.votes).get("a"), 250);
});

test("Ohne Aufloesung keine Punkte, richtige Antwort als Bluff gibt nichts extra", () => {
  const d = data("votes_reveal");
  assert.equal(scores(d.answers, d.votes).size, 0);
});

test("Runde fertig: richtige Antwort und Bluffs mit Stimmen", () => {
  assert.equal(roundDone(data("answer_reveal", ["xa"])), false);
  assert.equal(roundDone(data("answer_reveal", ["wahr"])), false);
  assert.equal(roundDone(data("answer_reveal", ["xa", "wahr"])), true);
});

test("Alle muessen antworten, Entfernte zaehlen nicht", () => {
  const d = data("answer_input");
  d.answers = d.answers.filter((a) => a.player_id && a.player_id !== "d");
  assert.equal(everyoneAnswered(d), false);
  d.players[3].removed = true;
  assert.equal(everyoneAnswered(d), true);
});

test("Nichts Geheimes an Display oder Handy", () => {
  for (const audience of [{ kind: "display" }, { kind: "player", id: "b" }]) {
    for (const phase of ["answer_input", "voting", "votes_reveal"]) {
      const view = buildView(data(phase), audience);
      const text = JSON.stringify(view);
      assert.ok(!text.includes("GEHEIM") && !text.includes("ERKL"), `${audience.kind} ${phase}`);
      for (const a of view.answers) {
        assert.equal(a.truth, undefined);
        assert.equal(a.author, undefined);
        if (phase !== "votes_reveal" || audience.kind === "player") assert.equal(a.voters, undefined);
      }
      if (phase === "answer_input") assert.equal(view.answers.length, 0);
    }
  }
  const mine = buildView(data("voting"), { kind: "player", id: "b" }).answers;
  assert.deepEqual(mine.filter((a) => a.own).map((a) => a.id), ["xb"]);
  const one = buildView(data("answer_reveal", ["xa"]), { kind: "display" });
  assert.equal(one.answers.find((a) => a.id === "xa").author, "A");
  assert.equal(one.answers.find((a) => a.id === "wahr").truth, undefined);
});

test("Rangliste mit geteiltem Platz", () => {
  assert.deepEqual(
    ranking([{ score: 100 }, { score: 250 }, { score: 100 }]).map((p) => p.place),
    [1, 2, 2]
  );
});
