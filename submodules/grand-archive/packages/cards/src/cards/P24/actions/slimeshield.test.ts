import { describe } from "vitest";
import { slimeshield } from "./slimeshield.ts";

import { proveLevelActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
/** @covers hcpetipurz-a1 */
describe("slimeshield — level discount", () => {
  proveLevelActivationDiscount({
    card: slimeshield,
    discount: 1,
    threshold: 2,
    classBonus: true,
    preparation: "ordinary",
  });
});

import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { proveUnitDamagePrevention } from "../../../testing/unit-damage-prevention.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { meteoricSlime } from "../../RDO/allies/meteoric-slime.ts";

/** @covers hcpetipurz-a2 */
describe("Slimeshield — prevention capacity", () =>
  proveUnitDamagePrevention({ card: slimeshield, cost: 2, capacity: 3 }));
for (const actor of ["p1", "p2"])
  for (const targetKind of ["slime", "ally", "champion"] as const)
    for (const opposing of [false, true])
      it(`${actor}: ${opposing ? "opposing" : "own"} ${targetKind} gets the correct buff`, () => {
        const champion = enableAllTestElements(
          createClassBonusTestChampion(slimeshield, false, "activation-discount"),
        );
        const targetCard = targetKind === "slime" ? meteoricSlime : giantTortoise;
        const owner = {
          champion,
          zones: {
            field: opposing ? [] : [targetCard],
            hand: [slimeshield, woodlandSquirrels, woodlandSquirrels],
          },
        };
        const foe = { champion, zones: { field: opposing ? [targetCard] : [] } };
        const game = GrandArchiveTestEngine.startFixture({
          firstPlayer: actor === "p1" ? "playerOne" : "playerTwo",
          playerOne: { id: "p1", ...(actor === "p1" ? owner : foe) },
          playerTwo: { id: "p2", ...(actor === "p2" ? owner : foe) },
        });
        const p = game.player(actor),
          q = game.player(actor === "p1" ? "p2" : "p1"),
          recipient = opposing ? q : p,
          target = recipient.card(targetKind === "champion" ? champion : targetCard);
        p.activate(slimeshield, {
          reservePayment: p
            .cards(woodlandSquirrels, { zone: "hand" })
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
          targets: { "target-1": [target.objectId] },
        });
        passEffectsStack(game);
        expect(game.state.objects[target.objectId]!.counters.buff ?? 0).toBe(
          targetKind === "slime" ? 1 : 0,
        );
      });
