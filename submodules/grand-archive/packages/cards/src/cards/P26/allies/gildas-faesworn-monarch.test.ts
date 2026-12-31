import { describe } from "vitest";

import { proveKeywordGroup } from "../../../testing/keyword-group.ts";
import { gildasFaeswornMonarch } from "./gildas-faesworn-monarch.ts";

/** @covers g99PIuhU0O-a1 */
describe("Gildas, Faesworn Monarch — printed keywords", () => {
  proveKeywordGroup({
    card: gildasFaeswornMonarch,
    keywords: [
      {
        name: "stealth",
      },
      {
        name: "vigor",
      },
    ],
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import { enableAllTestElements } from "../../../testing/class-bonus-test-champion.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { sparkFairy } from "../../DOA/allies/spark-fairy.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";

/** @covers g99PIuhU0O-a2 */
for (const actor of ["p1", "p2"])
  for (const bonus of [false, true])
    for (const fairy of ["none", "own", "opponent", "graveyard"])
      it(`${actor}: Mordred=${bonus}, other Fairy=${fairy}`, () => {
        const champion = lineageTestChampion(bonus ? "Mordred" : "Other", 0);
        const owner = {
          champion,
          zones: {
            field: [gildasFaeswornMonarch, ...(fairy === "own" ? [sparkFairy] : [])],
            graveyard: fairy === "graveyard" ? [sparkFairy] : [],
            hand: [woodlandSquirrels, woodlandSquirrels],
          },
        };
        const foe = {
          champion: lineageTestChampion("Opponent", 0),
          zones: { field: fairy === "opponent" ? [sparkFairy] : [] },
        };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          source = p.card(gildasFaeswornMonarch).objectId;
        const payment = p
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
        const activate = (amount: number) =>
          p.activateAbility(gildasFaeswornMonarch, "g99PIuhU0O-a2", {
            targets: { "target-unit": [p.card(champion).objectId] },
            reservePayment: payment.slice(0, amount),
          });
        const before = structuredClone(game.state);
        if (!bonus) {
          expect(() => activate(fairy === "own" ? 0 : 2)).toThrow();
          expect(game.state).toEqual(before);
          return;
        }
        if (fairy !== "own") {
          expect(() => activate(1)).toThrow();
          expect(game.state).toEqual(before);
        }
        activate(fairy === "own" ? 0 : 2);
        expect(game.state.objects[source]?.states.has("rested")).toBe(true);
        expect(game.state.zones[p.id].memory).toHaveLength(fairy === "own" ? 0 : 2);
        passEffectsStack(game);
        const after = structuredClone(game.state);
        expect(() => activate(0)).toThrow();
        expect(game.state).toEqual(after);
      });

for (const actor of ["p1", "p2"])
  for (const own of [false, true])
    for (const ally of [false, true])
      for (const expire of [false, true])
        it(`${actor}: protects own=${own}, ally=${ally}, expire=${expire}`, () => {
          const champion = enableAllTestElements(lineageTestChampion("Mordred", 0));
          const owner = {
            champion,
            zones: {
              field: [gildasFaeswornMonarch, giantTortoise, trainingSword],
              hand: [
                ...Array.from({ length: 6 }, () => fireball),
                ...Array.from({ length: 26 }, () => woodlandSquirrels),
              ],
              "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
            },
          };
          const foe = {
            champion,
            zones: {
              field: [giantTortoise],
              "main-deck": Array.from({ length: 6 }, () => woodlandSquirrels),
            },
          };
          let game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const other = actor === "p1" ? "p2" : "p1";
          const target = game
            .player(own ? actor : other)
            .card(ally ? giantTortoise : champion).objectId;
          const pay = (n: number) =>
            game
              .player(actor)
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          const before = structuredClone(game.state);
          expect(() =>
            game.player(actor).activateAbility(gildasFaeswornMonarch, "g99PIuhU0O-a2", {
              targets: { "target-unit": [game.player(actor).card(trainingSword).objectId] },
              reservePayment: pay(2),
            }),
          ).toThrow();
          expect(game.state).toEqual(before);
          game.player(actor).activateAbility(gildasFaeswornMonarch, "g99PIuhU0O-a2", {
            targets: { "target-unit": [target] },
            reservePayment: pay(2),
          });
          passEffectsStack(game);
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              serializeGrandArchiveMatchSnapshot(game.state),
            ),
          );
          if (expire) advanceToMain(game, actor, game.state.turn.number);
          let combatDamage = 0;
          for (let hit = 1; hit <= (expire ? 1 : 6); hit++) {
            if (!own && !expire && hit === 3) {
              game
                .player(actor)
                .declareAttack(
                  game.player(actor).card(giantTortoise),
                  game.player(other).card(ally ? giantTortoise : champion),
                );
              game.resolveCombatWithoutRetaliation();
              combatDamage = 1;
              expect(game.markedDamage(target)).toBe(0);
            }
            game.player(actor).activate(game.player(actor).cards(fireball, { zone: "hand" })[0]!, {
              targets: { "target-1": [target] },
              reservePayment: pay(4),
            });
            passEffectsStack(game);
            expect(game.markedDamage(target)).toBe(
              expire ? 1 : Math.max(0, hit + combatDamage - 4),
            );
            if (hit === 2)
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  serializeGrandArchiveMatchSnapshot(game.state),
                ),
              );
          }
          expect(game.state.stack).toHaveLength(0);
          expect(game.state.decision).toBeNull();
        });
