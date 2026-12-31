import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";
import { spiritBladeRetribution } from "./spirit-blade-retribution.ts";
import { ralliedAdvance } from "../../DOA/attacks/rallied-advance.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { scepterOfFascination } from "../../P25/items/scepter-of-fascination.ts";
import { createLineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack, answerDecision, advanceToMain } from "../../../testing/decisions.ts";

/** @covers HtExn3OxIN-a3 */
describe("Spirit Blade: Retribution — all printed banishment types", () => {
  for (const matching of [false, true])
    for (const entry of [
      { name: "empty", cards: [], power: 0 },
      { name: "ally", cards: [giantTortoise], power: 1 },
      { name: "attack", cards: [ralliedAdvance], power: 1 },
      { name: "weapon", cards: [trainingSword], power: 1 },
      {
        name: "two banished copies and four other power sources",
        cards: [
          spiritBladeRetribution,
          spiritBladeRetribution,
          giantTortoise,
          giantTortoise,
          ralliedAdvance,
          trainingSword,
        ],
        power: 10,
      },
      {
        name: "all",
        cards: [giantTortoise, ralliedAdvance, trainingSword, scepterOfFascination],
        power: 3,
      },
    ]) {
      it(`Lorraine=${matching}, banishment=${entry.name}`, () => {
        const champion = enableAllTestElements(
          createLineageTestChampion(spiritBladeRetribution, matching ? "Lorraine" : "Other"),
        );
        const excluded = [giantTortoise, ralliedAdvance, trainingSword];
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              banishment: entry.cards,
              graveyard: excluded,
              hand: [
                spiritBladeRetribution,
                ...Array.from({ length: 10 }, () => woodlandSquirrels),
              ],
              "main-deck": [woodlandSquirrels],
            },
          },
          playerTwo: {
            champion,
            zones: { banishment: excluded, "main-deck": [woodlandSquirrels] },
          },
        });
        const p = game.player("player-one"),
          q = game.player("player-two"),
          hero = p.card(champion),
          foe = q.card(champion);
        p.activate(spiritBladeRetribution, {
          attackAttackerId: hero.objectId,
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
        passEffectsStack(game);
        const decision = game.state.decision;
        if (decision?.kind !== "declare-resolved-attack")
          throw new Error("Expected attack declaration");
        p.executeLegal(
          (candidate) =>
            candidate.command.move === "answer-decision" &&
            typeof candidate.command.answer === "object" &&
            candidate.command.answer !== null &&
            "cleavePlayerId" in candidate.command.answer &&
            candidate.command.answer.cleavePlayerId === q.id,
          "Declare Retribution's cleave",
        );
        game.resolveCombatWithoutRetaliation();
        expect(game.state.objects[foe.objectId]!.damage).toBe(3 + (matching ? entry.power : 0));
        expect(p.cards(spiritBladeRetribution, { zone: "graveyard" })).toHaveLength(1);
      });
    }
});

/** @covers HtExn3OxIN-a1 */
for (const fromGraveyard of [true, false])
  it(`remembers the paid activation across turns and discounts a later copy, from graveyard=${fromGraveyard}`, () => {
    const { game, p, q, activateFor, object } = cardScenario(spiritBladeRetribution, {
      reserve: 11,
      zones: {
        hand: [spiritBladeRetribution, spiritBladeRetribution],
        graveyard: [spiritBladeRetribution],
        "main-deck": copies(3),
      },
      opponent: { "main-deck": copies(2) },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!,
      graveyard = p.card(spiritBladeRetribution, { zone: "graveyard" }),
      [first, second] = p.cards(spiritBladeRetribution, { zone: "hand" });
    const options = { attackAttackerId: hero.objectId };
    expect(() => p.activate(graveyard, options)).toThrow();
    const finish = () => {
      passEffectsStack(game);
      answerDecision(game, "declare-resolved-attack", {
        attackerId: hero.objectId,
        targetIds: [],
        cleavePlayerId: q.id,
      });
      game.resolveCombatWithoutRetaliation();
    };
    activateFor(first!, 10, options);
    finish();
    expect(object(foe).damage).toBe(3);
    advanceToMain(game, p.id, game.state.turn.number);
    const next = fromGraveyard ? graveyard : second!;
    activateFor(next, 0, options);
    finish();
    expect(object(next).zone).toBe("graveyard");
    expect(object(foe).damage).toBe(6);
  });
