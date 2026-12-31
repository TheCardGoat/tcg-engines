import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { describe, expect, it } from "vitest";
import { alkahest } from "./alkahest.ts";
import { draughtOfStamina } from "../../PRD/items/draught-of-stamina.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";

/** @covers xfpk9xycwz-a1 */
describe("Alkahest — controlled Potion choice on own recollection", () => {
  for (const count of [0, 1, 2])
    for (const matching of [false, true]) {
      it(`Potions=${count}, class=${matching}`, () => {
        const champion = createClassBonusTestChampion(alkahest, matching, "activation-discount");
        const game = GrandArchiveTestEngine.startFixture({
          playerOne: {
            champion,
            zones: {
              field: [
                alkahest,
                woodlandSquirrels,
                ...Array.from({ length: count }, () => draughtOfStamina),
              ],
              "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
            },
          },
          playerTwo: {
            champion,
            zones: {
              field: [draughtOfStamina],
              "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
            },
          },
        });
        const p = game.player("player-one"),
          q = game.player("player-two"),
          potions = p.cards(draughtOfStamina);
        for (let turn = 1; turn <= 2; turn++) {
          advanceToRecollection(game, q.id);
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
          advanceToRecollection(game, p.id);
          expect(game.state.stack).toHaveLength(1);
          passEffectsStack(game);
          if (count) {
            const before = game.state;
            for (const ids of [
              [],
              [q.card(draughtOfStamina).objectId],
              [p.card(alkahest).objectId],
              [p.card(woodlandSquirrels, { zone: "field" }).objectId],
            ]) {
              expect(() => answerDecision(game, "resolve-effect-choice", ids)).toThrow();
              expect(game.state).toEqual(before);
            }
            answerDecision(game, "resolve-effect-choice", [potions[0]!.objectId]);
            passEffectsStack(game);
          }
          for (const [i, potion] of potions.entries())
            expect(game.state.objects[potion.objectId]!.counters["named:age"] ?? 0).toBe(
              i === 0 ? turn : 0,
            );
          expect(
            game.state.objects[q.card(draughtOfStamina).objectId]!.counters["named:age"] ?? 0,
          ).toBe(0);
          expect(game.state.decision).toBeNull();
        }
      });
    }
});

import type { GrandArchiveAbilityDefinition, GrandArchiveCard } from "@tcg/grand-archive-types";
import {
  grantTestChampionLevel,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";

function costFixture(
  kind: "item" | "weapon",
  cost: "memory" | "reserve",
  amount: number,
): GrandArchiveCard<GrandArchiveAbilityDefinition, "card"> {
  const base = kind === "item" ? draughtOfStamina : trainingSword;
  const id = `alkahest-${kind}-${cost}-${amount}`;
  return {
    ...base,
    canonicalId: id,
    slug: id,
    layout: {
      kind: "single-faced",
      face: {
        ...requireSingleFace(base),
        id: `${id}:face:default`,
        catalogId: id,
        cost: { kind: cost, amount },
        rulesText: "",
        abilities: [],
      },
    },
  };
}

/** @covers xfpk9xycwz-a2 */
for (const actor of ["p1", "p2"])
  for (const level of [3, 4])
    for (const owner of ["own", "opponent"])
      for (const kind of ["item", "weapon"] as const)
        for (const [cost, amount, legal] of [
          ["memory", 0, true],
          ["memory", 1, false],
          ["reserve", 4, true],
          ["reserve", 5, false],
        ] as const)
          it(`${actor}, level ${level}, ${owner} ${kind} ${cost} ${amount}`, () => {
            const champion = grantTestChampionLevel(
              createClassBonusTestChampion(alkahest, false, "activation-discount"),
              level,
            );
            const targetCard = costFixture(kind, cost, amount);
            const own = {
              champion,
              zones: {
                field: [alkahest, ...(owner === "own" ? [targetCard] : []), woodlandSquirrels],
              },
            };
            const foe = { champion, zones: { field: owner === "opponent" ? [targetCard] : [] } };
            const game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? own : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? own : foe) },
            });
            const p = game.player(actor),
              q = game.player(actor === "p1" ? "p2" : "p1");
            const source = p.card(alkahest),
              target = (owner === "own" ? p : q).card(targetCard);
            const before = structuredClone(game.state);
            expect(() =>
              p.activateAbility(source, "xfpk9xycwz-a2", {
                targets: { "target-1": [p.card(woodlandSquirrels).objectId] },
              }),
            ).toThrow();
            if (level < 4 || !legal) {
              expect(() =>
                p.activateAbility(source, "xfpk9xycwz-a2", {
                  targets: { "target-1": [target.objectId] },
                }),
              ).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            expect(game.state).toEqual(before);
            p.activateAbility(source, "xfpk9xycwz-a2", {
              targets: { "target-1": [target.objectId] },
            });
            expect(game.state.objects[source.objectId]!.zone).toBe("banishment");
            expect(game.state.objects[target.objectId]!.zone).toBe("field");
            passEffectsStack(game);
            expect(game.state.objects[target.objectId]!.zone).not.toBe("field");
          });
