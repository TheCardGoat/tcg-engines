import { removeAllies, entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { flowerbud } from "../tokens/flowerbud.ts";
import {
  answerDecision,
  passEffectsStack,
  currentDecision,
  advanceToMain,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { proveChampionLineage, lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { diaoChanIdyllCorsage } from "./diao-chan-idyll-corsage.ts";

/** @covers d7l6i5thdy-a1 */
describe("Diao Chan, Idyll Corsage — Lineage restriction", () => {
  proveChampionLineage({
    card: diaoChanIdyllCorsage,
    lineageName: "Diao Chan",
    level: 3,
    memoryCost: 3,
  });
});

/** @covers d7l6i5thdy-a2 */
for (const amount of [0, 1, 3])
  it(`places wither on any chosen non-champions on either side, count=${amount}`, () => {
    const { game, p, q, object, stat } = cardScenario(diaoChanIdyllCorsage, {
      phase: "materialize",
      name: "Diao Chan",
      lineage: [lineageTestChampion("Diao Chan", 1), lineageTestChampion("Diao Chan", 2)],
      zones: {
        "material-deck": [diaoChanIdyllCorsage],
        memory: copies(3),
        field: [giantTortoise, trainingSword],
        "main-deck": copies(5),
        hand: copies(3),
      },
      opponent: { field: [giantTortoise], "main-deck": copies(5) },
    });
    const chosen = [q.card(giantTortoise), p.card(giantTortoise), p.card(trainingSword)];
    p.materialize(diaoChanIdyllCorsage);
    passEffectsStack(game);
    for (const invalid of [
      [p.zone("field")[0]!.objectId],
      [q.zone("field")[0]!.objectId],
      [chosen[0]!.objectId, chosen[0]!.objectId],
    ])
      expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
    answerDecision(
      game,
      "resolve-effect-choice",
      chosen.slice(0, amount).map((c) => c.objectId),
    );
    passEffectsStack(game);
    chosen.forEach((card, i) => expect(object(card).counters.wither ?? 0).toBe(i < amount ? 1 : 0));
    expect(stat(chosen[0]!, "life")).toBe(6);
    for (const player of [p, q]) {
      advanceToMain(game, player.id);
      passEffectsStack(game);
      const withered = chosen
        .slice(0, amount)
        .filter((card) => object(card).controllerId === player.id);
      for (let n = 0; n < withered.length; n++) {
        expect(game.state.decision?.playerId).toBe(player.id);
        answerDecision(game, "resolve-effect-payment", {
          reservePayment: [{ kind: "card", cardId: player.zone("hand")[0]!.objectId }],
        });
        passEffectsStack(game);
      }
      if (withered.length) {
        answerDecision(game, "resolve-counter-allocation", {
          allocations: withered.map(({ objectId }) => ({ objectId, amount: 1 })),
        });
        passEffectsStack(game);
      }
    }
    for (const card of chosen) {
      expect(object(card).zone).toBe("field");
      expect(object(card).counters.wither ?? 0).toBe(0);
    }
  });

/** @covers d7l6i5thdy-a3 */
for (const branch of ["accept", "decline", "friendly", "direct banish"])
  it(`gives the opposing controller a Flowerbud only after banishing a destroyed non-token, ${branch}`, () => {
    const kill = removeAllies(
        branch === "friendly" ? "controller" : "opponent",
        branch === "direct banish" ? "banish-object" : "destroy",
      ),
      again = entryConditionResponse("destroy-flowers", {
        kind: "destroy",
        subject: {
          kind: "each",
          collection: { zones: ["field"], filter: { kind: "subtype", oneOf: ["FLOWERBUD"] } },
        },
      });
    const { game, p, q, object } = cardScenario(diaoChanIdyllCorsage, {
      name: "Diao Chan",
      lineage: [
        lineageTestChampion("Diao Chan", 1),
        lineageTestChampion("Diao Chan", 2),
        diaoChanIdyllCorsage,
      ],
      zones: { hand: [kill, again], field: [giantTortoise] },
      opponent: { field: [giantTortoise] },
      definitions: [flowerbud],
    });
    const victim = (branch === "friendly" ? p : q).card(giantTortoise);
    p.activate(p.cards(kill, { zone: "hand" })[0]!);
    passEffectsStack(game);
    if (branch === "accept" || branch === "decline")
      answerDecision(game, "resolve-optional-effect", branch === "accept");
    passEffectsStack(game);
    expect(object(victim).zone).toBe(
      branch === "accept" || branch === "direct banish" ? "banishment" : "graveyard",
    );
    expect(p.cards(flowerbud, { zone: "field" })).toHaveLength(0);
    expect(q.cards(flowerbud, { zone: "field" })).toHaveLength(branch === "accept" ? 1 : 0);
    if (branch === "accept") {
      expect(object(q.card(flowerbud)).isToken).toBe(true);
      p.activate(again);
      passEffectsStack(game);
      expect(q.cards(flowerbud, { zone: "field" })).toHaveLength(0);
    }
    expect(currentDecision(game)).toBeUndefined();
  });
