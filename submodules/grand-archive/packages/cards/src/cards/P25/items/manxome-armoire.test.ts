import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { manxomeArmoire } from "./manxome-armoire.ts";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";

/** @covers fm894uc4ij-a1 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const count of [0, 1, 2])
      for (const same of [false, true])
        it(`${actor}: Ciel=${bonus}, omens=${count}, rebanish returned=${same}`, () => {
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
            champion: lineageTestChampion(bonus ? "Ciel" : "Other", 0),
            zones: {
              field: [manxomeArmoire],
              hand: [setup, woodlandSquirrels],
              banishment: [...Array.from({ length: count }, () => fireball), woodlandSquirrels],
            },
          };
          const foe = {
            champion: lineageTestChampion("Opponent", 0),
            zones: { banishment: [fireball], hand: [woodlandSquirrels] },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1");
          const source = p.card(manxomeArmoire).objectId;
          const hand = p.card(woodlandSquirrels, { zone: "hand" }).objectId;
          const nonomen = p.card(woodlandSquirrels, { zone: "banishment" }).objectId;
          const omens = p.cards(fireball).map((c) => c.objectId);
          p.activate(setup);
          passEffectsStack(game);
          const before = structuredClone(game.state);
          if (!bonus) {
            expect(() => p.activateAbility(manxomeArmoire, "fm894uc4ij-a1")).toThrow();
            expect(game.state).toEqual(before);
            return;
          }
          p.activateAbility(manxomeArmoire, "fm894uc4ij-a1");
          expect(game.state.objects[source]?.zone).toBe("banishment");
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
            passEffectsStack(game);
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
          expect(game.state.objects[source]?.counters.omen ?? 0).toBe(0);
          expect(game.state.objects[q.card(fireball).objectId]?.counters.omen).toBe(1);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });

import { compileGrandArchiveAbilities } from "../../../../scripts/compile-card-abilities.ts";
import { requireSingleFace } from "../../../testing/class-bonus-test-champion.ts";
it("keeps Manxome Armoire compiler output reproducible", () => {
  const face = requireSingleFace(manxomeArmoire);
  const compiled = compileGrandArchiveAbilities({
    canonicalId: manxomeArmoire.canonicalId,
    name: face.name,
    rulesText: face.rulesText,
    types: face.typeLine.types,
  });
  expect(compiled.unparsedParagraphs).toBe(0);
  expect(compiled.abilities).toEqual(face.abilities);
});
