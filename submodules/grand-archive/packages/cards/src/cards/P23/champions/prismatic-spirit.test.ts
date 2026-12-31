import { deriveGrandArchiveCharacteristics } from "@tcg/grand-archive-engine/runtime";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  answerDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { resumeScenario, scenarioHandles } from "../../../testing/card-scenario.ts";
import { deliveryDroid } from "../../PRD/allies/delivery-droid.ts";
import { prismaticSpirit } from "./prismatic-spirit.ts";
import { it, expect } from "vitest";

/** @covers W3m0tnw4sr-a1 */
for (const chosen of [
  ["FIRE", "WATER"],
  ["WATER", "WIND"],
  ["WIND", "FIRE"],
])
  it(`draws six before choosing distinct basic elements and keeps both after leveling, ${chosen}`, () => {
    const next = lineageTestChampion("Rai", 1),
      other = lineageTestChampion("Other", 0);
    const game = GrandArchiveTestEngine.start(
      [prismaticSpirit, next, other, deliveryDroid],
      {
        mode: "standard",
        randomSeed: 91,
        firstPlayerId: "player-one",
        players: [
          {
            id: "player-one",
            name: "One",
            startingChampionDefinitionId: prismaticSpirit.canonicalId,
            materialDeck: [prismaticSpirit, next].map((c) => ({
              definitionId: c.canonicalId,
              count: 1,
            })),
            mainDeck: [{ definitionId: deliveryDroid.canonicalId, count: 12 }],
          },
          {
            id: "player-two",
            name: "Two",
            startingChampionDefinitionId: other.canonicalId,
            materialDeck: [{ definitionId: other.canonicalId, count: 1 }],
            mainDeck: [{ definitionId: deliveryDroid.canonicalId, count: 12 }],
          },
        ],
      },
      { validateDeckConstruction: false },
    );
    const { p, q } = scenarioHandles(game);
    p.execute({ move: "complete-pregame-actions" });
    q.execute({ move: "complete-pregame-actions" });
    expect(p.zone("hand")).toHaveLength(6);
    expect(
      p
        .legalCommands()
        .flatMap(({ command: c }) => (c.move === "answer-decision" ? [c.answer] : [])),
    ).toEqual(
      expect.arrayContaining([
        ["FIRE", "WATER"],
        ["FIRE", "WIND"],
        ["WATER", "WIND"],
      ]),
    );
    for (const invalid of [
      ["FIRE", "NORM"],
      ["ARCANE", "FIRE"],
      ["FIRE", "FIRE"],
      ["WIND"],
      ["FIRE", "WIND", "WATER"],
    ])
      expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
    const restored = resumeScenario(game);
    answerDecision(restored.game, "resolve-effect-choice", chosen);
    passEffectsStack(restored.game);
    const hero = restored.p.card(prismaticSpirit);
    const elements = () =>
      deriveGrandArchiveCharacteristics(restored.object(hero), {
        program: restored.game.program,
        state: restored.game.state,
        controllerId: p.id,
        bindings: {},
      }).elements;
    expect(new Set(elements())).toEqual(new Set(["NORM", ...chosen]));
    advanceToMain(restored.game, p.id);
    restored.p.activate(restored.p.zone("hand")[0]!, {
      reservePayment: [{ kind: "card", cardId: restored.p.zone("hand")[1]!.objectId }],
    });
    passEffectsStack(restored.game);
    advanceToPhase(restored.game, p.id, "materialize");
    restored.p.materialize(next);
    passEffectsStack(restored.game);
    expect(restored.object(hero).activeDefinitionId).toBe(next.canonicalId);
    expect(new Set(elements())).toEqual(new Set(["NORM", ...chosen]));
  });
