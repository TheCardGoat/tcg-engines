import { describe } from "vitest";
import { fatestoneOfHeaven } from "./fatestone-of-heaven.ts";
import { proveEntryCostDestruction } from "../../../testing/entry-cost-destruction.ts";
/** @covers al6pqkmgmz-a1 */
describe("Fatestone of Heaven — entry destruction", () =>
  proveEntryCostDestruction(fatestoneOfHeaven, 3, 5, 1));

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { lineageTestChampion } from "../../../testing/champion-lineage.ts";
import {
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import {
  advanceToMain,
  advanceCombatToTrigger,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { lustrousSlime } from "../../P24/allies/lustrous-slime.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { umbilicalRitual } from "../../PRD/actions/umbilical-ritual.ts";
import { enragedBoars } from "../../DOA/allies/enraged-boars.ts";
const bounceDrake = entryConditionResponse("bounce-drake", {
  kind: "move",
  subject: {
    kind: "each",
    collection: {
      zones: ["field"],
      player: "controller",
      filter: { kind: "type", oneOf: ["ALLY"] },
    },
  },
  destination: { zone: "hand" },
});
/** @covers xkthg3cwx5-a3 */
describe("Heavenly Drake — transformed death recovery", () => {
  for (const actor of ["p1", "p2"])
    for (const damage of [0, 2, 5])
      for (const mode of ["sacrifice", "combat", "bounce"])
        it(`${actor}: damage=${damage}, ${mode}`, () => {
          const other = actor === "p1" ? "p2" : "p1";
          const champion = grantTestChampionLevel(
            enableAllTestElements(lineageTestChampion("Guo Jia", 0)),
            5,
          );
          const injury = entryConditionResponse(`drake-injury-${damage}`, {
            kind: "sequence",
            effects: [
              {
                kind: "deal-damage",
                source: { kind: "source" },
                recipient: { kind: "champion", player: "controller" },
                amount: damage,
              },
              {
                kind: "deal-damage",
                source: { kind: "source" },
                recipient: { kind: "champion", player: "opponent" },
                amount: damage,
              },
            ],
          });
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion,
              zones: {
                field: [fatestoneOfHeaven],
                hand: [
                  lustrousSlime,
                  lustrousSlime,
                  lustrousSlime,
                  injury,
                  umbilicalRitual,
                  bounceDrake,
                ],
                "main-deck": [woodlandSquirrels, woodlandSquirrels],
              },
            },
            playerTwo: {
              id: other,
              champion,
              zones: { field: [enragedBoars], "main-deck": [woodlandSquirrels, woodlandSquirrels] },
            },
          });
          const p = game.player(actor),
            source = p.card(fatestoneOfHeaven).objectId,
            hero = p.card(champion).objectId,
            foe = game.player(other).card(champion).objectId;
          p.activate(injury);
          passEffectsStack(game);
          p.activateAbility(fatestoneOfHeaven, "al6pqkmgmz-a2", {
            reservePayment: p
              .cards(lustrousSlime, { zone: "hand" })
              .map((ref) => ({ kind: "card", cardId: ref.objectId })),
          });
          passEffectsStack(game);
          expect(game.state.objects[source]!.face).toBe("transformed");
          expect(game.state.objects[hero]!.damage).toBe(damage);
          if (mode === "sacrifice") p.activate(umbilicalRitual, { costSelections: [[source]] });
          else if (mode === "bounce") p.activate(bounceDrake);
          else {
            advanceToMain(game, other);
            game.player(other).declareAttack(enragedBoars, p.card(fatestoneOfHeaven));
            advanceCombatToTrigger(game, "xkthg3cwx5-a3");
          }
          if (mode !== "bounce") {
            expect(game.state.objects[source]!.zone).toBe("graveyard");
            expect(game.state.objects[source]!.face).toBe("default");
            expect(game.state.objects[hero]!.damage).toBe(damage);
            expect(
              game.state.stack.some(
                (item) => item.kind === "triggered-ability" && item.ability.id === "xkthg3cwx5-a3",
              ),
            ).toBe(true);
          }
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          if (mode === "sacrifice")
            for (let step = 0; step < 2; step++) {
              const wait = game.waitState();
              if (wait.kind !== "opportunity") throw new Error(`Unexpected ${wait.kind}`);
              game.player(wait.playerId).pass();
            }
          else passEffectsStack(game);
          expect(game.state.objects[hero]!.damage).toBe(
            mode === "bounce" ? damage : Math.max(0, damage - 3),
          );
          expect(game.state.objects[foe]!.damage).toBe(damage);
          expect(game.state.objects[source]!.zone).toBe(mode === "bounce" ? "hand" : "graveyard");
          expect(game.state.objects[source]!.face).toBe("default");
        });
});

/** @covers al6pqkmgmz-a2 */
describe("Fatestone of Heaven — conditional transformation activation", () => {
  for (const actor of ["p1", "p2"])
    for (const bonus of [false, true])
      for (const existingLuxem of [0, 2, 3])
        for (const paidLuxem of [0, 1, 3])
          it(`${actor}: bonus=${bonus}, existing Luxem=${existingLuxem}, paid Luxem=${paidLuxem}`, () => {
            const champion = lineageTestChampion(bonus ? "Guo Jia" : "Other", 0);
            const response = entryConditionResponse("fatestone-speed", {
              kind: "draw",
              player: "controller",
              amount: 0,
            });
            const owner = {
              champion,
              zones: {
                field: [fatestoneOfHeaven],
                hand: [
                  response,
                  ...Array.from({ length: paidLuxem }, () => lustrousSlime),
                  ...Array.from({ length: 3 - paidLuxem }, () => woodlandSquirrels),
                ],
                memory: [
                  woodlandSquirrels,
                  ...Array.from({ length: existingLuxem }, () => lustrousSlime),
                ],
                graveyard: [lustrousSlime],
              },
            };
            const foe = {
              champion: lineageTestChampion("Opponent", 0),
              zones: { memory: [lustrousSlime, lustrousSlime, lustrousSlime] },
            };
            let game = GrandArchiveTestEngine.startFixture({
              firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
              playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
              playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
            });
            const p = game.player(actor);
            const source = p.card(fatestoneOfHeaven).objectId;
            const payment = [
              ...p.cards(lustrousSlime, { zone: "hand" }),
              ...p.cards(woodlandSquirrels, { zone: "hand" }),
            ].map((c) => ({ kind: "card" as const, cardId: c.objectId }));
            p.activate(response);
            const responding = structuredClone(game.state);
            expect(() =>
              p.activateAbility(fatestoneOfHeaven, "al6pqkmgmz-a2", { reservePayment: payment }),
            ).toThrow();
            expect(game.state).toEqual(responding);
            passEffectsStack(game);
            const before = structuredClone(game.state);
            expect(() =>
              p.activateAbility(fatestoneOfHeaven, "al6pqkmgmz-a2", {
                reservePayment: payment.slice(0, 2),
              }),
            ).toThrow();
            expect(game.state).toEqual(before);
            if (!bonus) {
              expect(() =>
                p.activateAbility(fatestoneOfHeaven, "al6pqkmgmz-a2", { reservePayment: payment }),
              ).toThrow();
              expect(game.state).toEqual(before);
              return;
            }
            p.activateAbility(fatestoneOfHeaven, "al6pqkmgmz-a2", { reservePayment: payment });
            const memory = [...game.state.zones[p.id].memory];
            expect(memory).toHaveLength(existingLuxem + 4);
            expect(game.state.objects[source]?.face).toBe("default");
            const history = game.state.eventHistory.length;
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                serializeGrandArchiveMatchSnapshot(game.state),
              ),
            );
            passEffectsStack(game);
            expect(game.state.objects[source]?.face).toBe(
              existingLuxem + paidLuxem >= 3 ? "transformed" : "default",
            );
            expect(game.state.objects[source]?.zone).toBe("field");
            expect(game.state.zones[p.id].memory).toEqual(memory);
            const revealed = game.state.eventHistory
              .slice(history)
              .filter((e) => e.type === "card-revealed")
              .map((e) => e.objectId);
            expect(revealed.toSorted()).toEqual(memory.toSorted());
            expect(game.state.stack).toHaveLength(0);
            expect(game.state.decision).toBeNull();
          });

  for (const actor of ["p1", "p2"])
    it(`${actor}: failed transformation still consumes the once-per-turn allowance, renewed next turn`, () => {
      const owner = {
        champion: lineageTestChampion("Guo Jia", 0),
        zones: {
          field: [fatestoneOfHeaven],
          hand: Array.from({ length: 6 }, () => woodlandSquirrels),
          "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels),
        },
      };
      const foe = {
        champion: lineageTestChampion("Opponent", 0),
        zones: { "main-deck": Array.from({ length: 8 }, () => woodlandSquirrels) },
      };
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
        playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
        playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
      });
      const activate = () =>
        game.player(actor).activateAbility(fatestoneOfHeaven, "al6pqkmgmz-a2", {
          reservePayment: game
            .player(actor)
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(0, 3)
            .map((c) => ({ kind: "card", cardId: c.objectId })),
        });
      activate();
      passEffectsStack(game);
      game = GrandArchiveTestEngine.fromState(
        game.program,
        restoreGrandArchiveMatchSnapshot(
          game.program,
          serializeGrandArchiveMatchSnapshot(game.state),
        ),
      );
      const before = structuredClone(game.state);
      expect(activate).toThrow();
      expect(game.state).toEqual(before);
      advanceToMain(game, actor === "p1" ? "p2" : "p1");
      const offTurn = structuredClone(game.state);
      expect(activate).toThrow();
      expect(game.state).toEqual(offTurn);
      advanceToMain(game, actor, game.state.turn.number);
      activate();
      passEffectsStack(game);
      expect(game.state.stack).toHaveLength(0);
    });
});
