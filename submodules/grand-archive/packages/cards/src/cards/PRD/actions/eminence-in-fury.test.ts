import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  removeAllies,
  transferObjects,
  entryConditionResponse,
} from "../../../testing/entry-condition-response.ts";
import {
  answerDecision,
  currentDecision,
  advanceToMain,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { pureCytosynth } from "../allies/pure-cytosynth.ts";
import { aeneanWard } from "./aenean-ward.ts";
import { eminenceInFury } from "./eminence-in-fury.ts";
import { it, expect } from "vitest";

/** @covers suk5c6SJls-a1 */
/** @covers suk5c6SJls-a2 */
for (const branch of [
  "dead",
  "decline",
  "unavailable",
  "other lineage",
  "opposing",
  "banished",
  "ordinary",
  "earlier",
  "still alive",
])
  it(`requires our Elysian's death and separates the optional payment from the level-up, ${branch}`, () => {
    const opposing = branch === "opposing",
      sweep = removeAllies(
        opposing ? "opponent" : "controller",
        branch === "banished" ? "banish-object" : "destroy",
      );
    const name = branch === "other lineage" ? "Other" : "Dante",
      next = lineageTestChampion(name, 1);
    const { game, p, object, pay, stat } = cardScenario(eminenceInFury, {
      name,
      reserve: 3,
      zones: {
        hand: [sweep, eminenceInFury, aeneanWard],
        field: opposing ? [] : [branch === "ordinary" ? giantTortoise : pureCytosynth],
        "material-deck": branch === "unavailable" ? [] : [next],
        "main-deck": copies(8),
      },
      opponent: { field: opposing ? [pureCytosynth] : [], "main-deck": copies(8) },
    });
    const hero = p.zone("field")[0]!;
    if (branch !== "still alive") {
      p.activate(sweep);
      passEffectsStack(game);
    }
    if (branch === "earlier") advanceToMain(game, p.id, game.state.turn.number);
    if (!["dead", "decline", "unavailable", "other lineage"].includes(branch)) {
      const before = game.state;
      expect(() => p.activate(eminenceInFury, { reservePayment: pay(2) })).toThrow();
      expect(game.state).toEqual(before);
      return;
    }
    p.activate(aeneanWard, { targets: { "target-1": [hero.objectId] }, reservePayment: pay(1) });
    passEffectsStack(game);
    p.activate(eminenceInFury, { reservePayment: pay(2) });
    passEffectsStack(game);
    const memory = p.zone("memory");
    expect(memory).toHaveLength(3);
    if (name === "Dante") answerDecision(game, "resolve-optional-effect", branch !== "decline");
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    const paid = branch === "dead" || branch === "unavailable";
    expect(stat(hero, "level")).toBe(branch === "dead" ? 1 : 0);
    expect(memory.filter((c) => object(c).zone === "banishment")).toHaveLength(paid ? 1 : 0);
    expect(p.zone("memory")).toHaveLength(paid ? 2 : 3);
    expect(object(hero).damage).toBe(paid ? 4 : 0);
    if (paid)
      expect(game.state.eventHistory.find((e) => e.type === "damage-marked")).toMatchObject({
        preventable: false,
        sourceId: p.card(eminenceInFury).objectId,
      });
  });

for (const borrowed of [true, false])
  it(`uses the dying ally's last controller regardless of ownership, borrowed=${borrowed}`, () => {
    const transfer = transferObjects("ALLY", borrowed ? "controller" : "opponent");
    const sweep = removeAllies(borrowed ? "controller" : "opponent");
    const { p, q, game, activateFor, object, pay } = cardScenario(eminenceInFury, {
      name: "Dante",
      reserve: 3,
      zones: { hand: [eminenceInFury, transfer, sweep], field: borrowed ? [] : [pureCytosynth] },
      opponent: { field: borrowed ? [pureCytosynth] : [] },
    });
    const ally = (borrowed ? q : p).card(pureCytosynth);
    p.activate(transfer);
    passEffectsStack(game);
    expect(object(ally).controllerId).toBe((borrowed ? p : q).id);
    p.activate(sweep);
    passEffectsStack(game);
    expect(object(ally).zone).toBe("graveyard");
    if (!borrowed) {
      expect(() => p.activate(eminenceInFury, { reservePayment: pay(2) })).toThrow();
      return;
    }
    activateFor(eminenceInFury, 2);
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", false);
    passEffectsStack(game);
    expect(object(p.card(eminenceInFury)).zone).toBe("graveyard");
  });
it("does not grant a level or deal damage when a response empties memory", () => {
  const sweep = removeAllies();
  const clear = entryConditionResponse("empty-reserve", {
    kind: "banish-object",
    subject: { kind: "each", collection: { zones: ["memory"], player: "controller" } },
  });
  const next = lineageTestChampion("Dante", 1);
  const { p, game, activateFor, object, stat } = cardScenario(eminenceInFury, {
    name: "Dante",
    reserve: 3,
    zones: {
      hand: [eminenceInFury, sweep, clear],
      field: [pureCytosynth],
      "material-deck": [next],
    },
  });
  const hero = p.zone("field")[0]!;
  p.activate(sweep);
  passEffectsStack(game);
  activateFor(eminenceInFury, 2);
  p.activate(clear);
  passEffectsStack(game);
  expect(p.zone("memory")).toHaveLength(0);
  if (currentDecision(game)) answerDecision(game, "resolve-optional-effect", true);
  passEffectsStack(game);
  expect(stat(hero, "level")).toBe(0);
  expect(object(hero).damage).toBe(0);
  expect(object(p.card(eminenceInFury)).zone).toBe("graveyard");
});
