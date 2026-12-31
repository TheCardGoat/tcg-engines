import { describe } from "vitest";
import { redSlime } from "./red-slime.ts";
import { provePrideAlly } from "../../../testing/pride-ally.ts";

/** @covers mttsvbgl6f-a1 */
describe("Red Slime Pride", () => {
  provePrideAlly({ card: redSlime, power: 3, pride: 3 });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  restoreGrandArchiveMatchSnapshot,
  serializeGrandArchiveMatchSnapshot,
} from "@tcg/grand-archive-engine/simulator";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
  grantTestChampionLevel,
} from "../../../testing/class-bonus-test-champion.ts";
import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import {
  fireball,
  umbilicalRitual,
  reclaim,
  giantTortoise,
  woodlandSquirrels,
} from "../../../index.ts";
const buff = entryConditionResponse("buff-own-allies", {
  kind: "add-counter",
  subject: {
    kind: "each",
    collection: {
      zones: ["field"],
      player: "controller",
      filter: { kind: "type", oneOf: ["ALLY"] },
    },
  },
  counter: "buff",
  amount: 2,
});
/** @covers mttsvbgl6f-a2 */
for (const actor of ["p1", "p2"])
  for (const matching of [false, true])
    for (const boosted of [false, true])
      for (const mode of ["sacrifice", "damage", "bounce"])
        it(`${actor}: death uses power, class=${matching}, buff=${boosted}, mode=${mode}`, () => {
          const bounce = mode === "bounce";
          const other = actor === "p1" ? "p2" : "p1";
          const champion = enableAllTestElements(
            createClassBonusTestChampion(redSlime, matching, "activation-discount"),
          );
          const opponent = grantTestChampionLevel(champion, 3);
          let game = GrandArchiveTestEngine.startFixture({
            playerOne: {
              id: actor,
              champion,
              zones: {
                field: [redSlime, giantTortoise],
                hand: [umbilicalRitual, reclaim, buff, woodlandSquirrels, woodlandSquirrels],
              },
            },
            playerTwo: {
              id: other,
              champion: opponent,
              zones: {
                field: [giantTortoise, woodlandSquirrels],
                hand: [
                  fireball,
                  woodlandSquirrels,
                  woodlandSquirrels,
                  woodlandSquirrels,
                  woodlandSquirrels,
                ],
              },
            },
          });
          const p = game.player(actor),
            q = game.player(other);
          const source = p.card(redSlime).objectId,
            ownAlly = p.card(giantTortoise).objectId,
            otherAlly = q.card(giantTortoise).objectId,
            small = q.card(woodlandSquirrels, { zone: "field" }).objectId;
          if (boosted) {
            p.activate(buff);
            passEffectsStack(game);
          }
          expect(game.state.objects[source]!.counters.buff ?? 0).toBe(boosted ? 2 : 0);
          if (bounce)
            p.activate(reclaim, {
              targets: { "target-1": [source] },
              reservePayment: p
                .cards(woodlandSquirrels, { zone: "hand" })
                .map((c) => ({ kind: "card", cardId: c.objectId })),
            });
          else {
            if (mode === "sacrifice") p.activate(umbilicalRitual, { costSelections: [[source]] });
            else {
              p.pass();
              q.activate(fireball, {
                targets: { "target-1": [source] },
                reservePayment: q
                  .cards(woodlandSquirrels, { zone: "hand" })
                  .map((c) => ({ kind: "card", cardId: c.objectId })),
              });
              q.pass();
              p.pass();
            }
            expect(game.state.objects[source]!.zone).toBe("graveyard");
            expect(game.state.objects[source]!.counters.buff ?? 0).toBe(0);
            expect(
              game.state.stack.filter(
                (item) => item.kind === "triggered-ability" && item.ability.id === "mttsvbgl6f-a2",
              ),
            ).toHaveLength(matching ? 1 : 0);
            expect(game.state.objects[ownAlly]!.damage).toBe(0);
          }
          game = GrandArchiveTestEngine.fromState(
            game.program,
            restoreGrandArchiveMatchSnapshot(
              game.program,
              JSON.parse(JSON.stringify(serializeGrandArchiveMatchSnapshot(game.state))),
            ),
          );
          passEffectsStack(game);
          const amount = matching && !bounce ? (boosted ? 5 : 3) : 0;
          for (const id of [ownAlly, otherAlly])
            expect(game.state.objects[id]!.damage + game.state.objects[id]!.temporaryDamage).toBe(
              amount,
            );
          expect(game.state.objects[small]!.zone).toBe(amount ? "graveyard" : "field");
          expect(game.state.objects[source]!.zone).toBe(bounce ? "hand" : "graveyard");
          for (const id of [p.card(champion).objectId, q.card(opponent).objectId])
            expect(game.state.objects[id]!.damage).toBe(0);
        });
