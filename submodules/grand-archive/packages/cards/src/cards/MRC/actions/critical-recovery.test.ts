import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { automatedGardener } from "../../ALC/allies/automated-gardener.ts";
import { criticalRecovery } from "./critical-recovery.ts";

/** @covers rx6p3p5iqi-a1 */
for (const actor of ["p1", "p2"])
  for (const automaton of [false, true])
    for (const opponent of [false, true])
      for (const damage of [0, 2])
        it(`${actor}: Automaton=${automaton}, opposing=${opponent}, damage=${damage}`, () => {
          const champion = createClassBonusTestChampion(
              criticalRecovery,
              false,
              "activation-discount",
            ),
            targetCard = automaton ? automatedGardener : giantTortoise;
          const hit = entryConditionResponse(`critical-hit-${opponent}-${automaton}-${damage}`, {
            kind: "deal-damage",
            source: { kind: "source" },
            recipient: {
              kind: "each",
              collection: {
                zones: ["field"],
                player: opponent ? "opponent" : "controller",
                filter: {
                  kind: "name",
                  value: automaton ? "Automated Gardener" : "Giant Tortoise",
                },
              },
            },
            amount: damage,
          });
          const owner = {
            champion,
            zones: {
              field: opponent ? [] : [targetCard],
              hand: [
                hit,
                criticalRecovery,
                woodlandSquirrels,
                woodlandSquirrels,
                woodlandSquirrels,
              ],
            },
          };
          const foe = { champion, zones: { field: opponent ? [targetCard] : [] } };
          const game = GrandArchiveTestEngine.startFixture({
            firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
            playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
            playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
          });
          const p = game.player(actor),
            q = game.player(actor === "p1" ? "p2" : "p1"),
            target = (opponent ? q : p).card(targetCard);
          p.activate(hit);
          passEffectsStack(game);
          expect(game.markedDamage(target.objectId)).toBe(damage);
          p.activate(criticalRecovery, {
            reservePayment: p
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, 2)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
            targets: { "target-1": [target.objectId] },
          });
          passEffectsStack(game);
          expect(game.markedDamage(target.objectId)).toBe(0);
          expect(game.state.objects[target.objectId]!.counters.buff ?? 0).toBe(automaton ? 1 : 0);
        });
