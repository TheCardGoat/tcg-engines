import { describe, expect, it } from "vitest";
import { standBeforeTheQueen } from "./stand-before-the-queen.ts";
import { proveUnitDamagePrevention } from "../../../testing/unit-damage-prevention.ts";
import {
  GrandArchiveTestEngine,
  grandArchiveObjectActiveKeywords,
} from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import { fracturedMemories } from "../masteries/fractured-memories.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { advanceToMain, answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
/** @covers v9SJgS6z40-a1 */
describe("Stand Before the Queen prevention", () => {
  proveUnitDamagePrevention({ card: standBeforeTheQueen, cost: 2, capacity: 2 });
});

/** @covers v9SJgS6z40-a2 */
describe("Stand Before the Queen — prevention provenance", () => {
  for (const actor of ["p1", "p2"])
    for (const sheen of [7, 8])
      for (const scenario of ["queen", "other-unit", "same-unit"] as const)
        for (const paid of [false, true])
          it(`${actor}: sheen=${sheen}, prevention=${scenario}, paid=${paid}`, () => {
            const other = actor === "p1" ? "p2" : "p1";
            const unrelated = scenario !== "queen";
            const setup = entryConditionResponse(`queen-setup-${sheen}`, {
              kind: "sequence",
              effects: [
                { kind: "gain-mastery", player: "controller", mastery: "Fractured Memories" },
                {
                  kind: "add-counter",
                  subject: { kind: "mastery", player: "controller", name: "Fractured Memories" },
                  counter: { named: "sheen" },
                  amount: sheen,
                },
                {
                  kind: "replacement",
                  event: {
                    name: "damage-dealt",
                    recipient: {
                      kind: "event-object",
                      controller: "controller",
                      filter: {
                        kind: "type",
                        oneOf: [scenario === "same-unit" ? "ALLY" : "CHAMPION"],
                      },
                    },
                  },
                  operation: { kind: "prevent" },
                  capacity: { amount: 2, scope: "replacement-instance" },
                  duration: { kind: "this-turn" },
                },
              ],
            });
            const damage = entryConditionResponse(`queen-hit-${unrelated}`, {
              kind: "deal-damage",
              source: { kind: "source" },
              recipient:
                scenario === "other-unit"
                  ? { kind: "champion", player: "controller" }
                  : {
                      kind: "each",
                      collection: {
                        zones: ["field"],
                        player: "controller",
                        filter: { kind: "type", oneOf: ["ALLY"] },
                      },
                    },
              amount: 1,
            });
            const champion = enableAllTestElements(
              createClassBonusTestChampion(standBeforeTheQueen, false, "activation-discount"),
            );
            let game = GrandArchiveTestEngine.startFixture({
              definitions: [fracturedMemories],
              playerOne: {
                id: actor,
                champion,
                zones: {
                  field: [giantTortoise],
                  hand: [
                    setup,
                    standBeforeTheQueen,
                    damage,
                    damage,
                    woodlandSquirrels,
                    woodlandSquirrels,
                  ],
                  "main-deck": [woodlandSquirrels, woodlandSquirrels],
                },
              },
              playerTwo: {
                id: other,
                champion,
                zones: {
                  hand: [woodlandSquirrels, woodlandSquirrels],
                  "main-deck": [woodlandSquirrels, woodlandSquirrels],
                },
              },
            });
            const ally = game.player(actor).card(giantTortoise).objectId;
            const hero = game.player(actor).card(champion).objectId;
            const stealth = (id: typeof ally) =>
              grandArchiveObjectActiveKeywords(
                game.program,
                game.state,
                game.state.objects[id]!,
              ).some((keyword) => keyword.name === "stealth");
            game.player(actor).activate(setup);
            passEffectsStack(game);
            game.player(actor).activate(standBeforeTheQueen, {
              reservePayment: game
                .player(actor)
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((ref) => ({ kind: "card", cardId: ref.objectId })),
              targets: { "target-1": [ally] },
            });
            passEffectsStack(game);
            expect(game.state.delayedTriggers).toHaveLength(sheen >= 8 ? 1 : 0);
            game = GrandArchiveTestEngine.fromState(
              game.program,
              restoreGrandArchiveMatchSnapshot(
                game.program,
                JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
              ),
            );
            const settle = () => {
              passEffectsStack(game);
              if (game.state.decision?.kind === "choose-replacement") {
                const replacement = game.state.replacementEffects.find(
                  (instance) =>
                    instance.sourceId ===
                    game.player(actor).card(setup, { zone: "graveyard" }).objectId,
                );
                if (!replacement) throw new Error("Missing unrelated prevention");
                answerDecision(game, "choose-replacement", `instance:${replacement.id}`);
                passEffectsStack(game);
              }
            };
            game.player(actor).activate(game.player(actor).cards(damage, { zone: "hand" })[0]!);
            settle();
            expect(game.markedDamage(scenario === "other-unit" ? hero : ally)).toBe(0);
            if (sheen >= 8 && !unrelated) {
              expect(game.state.decision).toMatchObject({
                kind: "resolve-effect-payment",
                playerId: other,
              });
              game = GrandArchiveTestEngine.fromState(
                game.program,
                restoreGrandArchiveMatchSnapshot(
                  game.program,
                  JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
                ),
              );
              const payment = game
                .player(other)
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((ref) => ({ kind: "card" as const, cardId: ref.objectId }));
              const before = game.state;
              expect(() =>
                answerDecision(game, "resolve-effect-payment", {
                  reservePayment: payment.slice(0, 1),
                }),
              ).toThrow();
              expect(game.state).toEqual(before);
              answerDecision(
                game,
                "resolve-effect-payment",
                paid ? { reservePayment: payment } : false,
              );
              passEffectsStack(game);
            } else expect(game.state.decision).toBeNull();
            expect(stealth(ally)).toBe(sheen >= 8 && !unrelated && !paid);
            expect(game.player(other).zone("memory")).toHaveLength(
              sheen >= 8 && !unrelated && paid ? 2 : 0,
            );
            expect(stealth(hero)).toBe(false);
            expect(game.state.delayedTriggers).toHaveLength(sheen >= 8 && unrelated ? 1 : 0);
            game.player(actor).activate(game.player(actor).cards(damage, { zone: "hand" })[0]!);
            settle();
            expect(game.state.decision).toBeNull();
            advanceToMain(game, other);
            expect(stealth(ally)).toBe(false);
            expect(game.state.delayedTriggers).toHaveLength(0);
          });
});

/** @covers v9SJgS6z40-a3 */
proveClassBonusFloatingMemory({ card: standBeforeTheQueen });
