import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { ombreuxChevalier } from "./ombreux-chevalier.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { compileGrandArchiveAbilities } from "../../../../scripts/compile-card-abilities.ts";

/** @covers crv1etn4g3-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const count of [0, 1, 2])
      for (const same of [false, true])
        it(`${actor}: class match=${bonus}, omens=${count}, rebanish returned=${same}`, () => {
          const setup = entryConditionResponse("armoire-omens", {
            kind: "add-counter",
            counter: "omen",
            amount: 1,
            subject: {
              kind: "each",
              collection: {
                zones: ["banishment"],
                player: "each-player",
                filter: { kind: "element", oneOf: ["FIRE"] },
              },
            },
          });
          const owner = {
            champion: enableAllTestElements(
              createClassBonusTestChampion(ombreuxChevalier, bonus, "activation-discount"),
            ),
            zones: {
              hand: [
                setup,
                woodlandSquirrels,
                ombreuxChevalier,
                giantTortoise,
                giantTortoise,
                giantTortoise,
              ],
              banishment: [...Array.from({ length: count }, () => fireball), woodlandSquirrels],
            },
          };
          const foe = {
            champion: enableAllTestElements(
              createClassBonusTestChampion(ombreuxChevalier, false, "activation-discount"),
            ),
            zones: { banishment: [fireball], hand: [woodlandSquirrels] },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(ombreuxChevalier).objectId;
          const hand = p.card(woodlandSquirrels, { zone: "hand" }).objectId;
          const nonomen = p.card(woodlandSquirrels, { zone: "banishment" }).objectId;
          const omens = p.cards(fireball).map((c) => c.objectId);
          p.activate(setup);
          passEffectsStack(game);
          p.activate(ombreuxChevalier, {
            reservePayment: p
              .cards(giantTortoise)
              .map((c) => ({ kind: "card", cardId: c.objectId })),
          });
          passEffectsStack(game);
          const restore = () => {
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                serializeGrandArchiveMatchSnapshot(game.state),
              ),
            );
          };
          restore();
          if (count > 0) {
            expect(game.state.decision?.kind).toBe("resolve-effect-choice");
            for (const invalid of [
              [],
              [nonomen],
              [source],
              [hand],
              [q.card(fireball).objectId],
              [omens[0]!, omens[0]!],
            ]) {
              const choosing = structuredClone(game.state);
              expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
              expect(game.state).toEqual(choosing);
            }
            answerDecision(game, "resolve-effect-choice", [omens[0]!]);
            expect(game.state.decision?.kind).toBe("resolve-effect-choice");
            expect(game.state.objects[omens[0]!]?.zone).toBe("hand");
            expect(game.state.objects[omens[0]!]?.counters.omen ?? 0).toBe(0);
            restore();
            for (const invalid of [
              [],
              [source],
              [q.card(woodlandSquirrels).objectId],
              [hand, omens[0]!],
            ]) {
              const choosing = structuredClone(game.state);
              expect(() => answerDecision(game, "resolve-effect-choice", invalid)).toThrow();
              expect(game.state).toEqual(choosing);
            }
            const newOmen = same ? omens[0]! : hand;
            answerDecision(game, "resolve-effect-choice", [newOmen]);
            passEffectsStack(game);
            expect(game.state.objects[newOmen]?.zone).toBe("banishment");
            expect(game.state.objects[newOmen]?.counters.omen).toBe(1);
            expect(game.state.objects[same ? hand : omens[0]!]?.zone).toBe("hand");
            if (count === 2) {
              expect(game.state.objects[omens[1]!]?.zone).toBe("banishment");
              expect(game.state.objects[omens[1]!]?.counters.omen).toBe(1);
            }
          } else {
            expect(game.state.zones[p.id].hand).toEqual([hand]);
          }
          expect(game.state.objects[source]?.zone).toBe("field");
          expect(game.state.objects[source]?.counters.omen ?? 0).toBe(0);
          expect(game.state.objects[q.card(fireball).objectId]?.counters.omen).toBe(1);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });

it("keeps Ombreux Chevalier compiler output reproducible", () => {
  const face = requireSingleFace(ombreuxChevalier);
  const compiled = compileGrandArchiveAbilities({
    canonicalId: ombreuxChevalier.canonicalId,
    name: face.name,
    rulesText: face.rulesText,
    types: face.typeLine.types,
  });
  expect(compiled.unparsedParagraphs).toBe(0);
  expect(compiled.abilities).toEqual(face.abilities);
});
