import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { signaltechOne } from "../items/signaltech-one.ts";
import { cooktechKnife } from "../items/cooktech-knife.ts";
import { speedPotion } from "../../RDO/items/speed-potion.ts";
import { gearHaul } from "./gear-haul.ts";
import { it, expect } from "vitest";

/** @covers n70QM0hkc9-a1 */
for (const second of [5, 6])
  it(`scavenges twice for VelTech items from the current deck, second position=${second}`, () => {
    const { p, game, activateFor } = cardScenario(gearHaul, {
      reserve: 5,
      zones: {
        hand: [gearHaul],
        "main-deck": [
          speedPotion,
          gearHaul,
          cooktechKnife,
          ...copies(second - 1, speedPotion),
          signaltechOne,
          ...copies(3),
        ],
      },
    });
    const deck = p.zone("main-deck");
    activateFor(gearHaul, 4);
    const initialHand = p.zone("hand");
    passEffectsStack(game);
    expect(p.zone("hand")).toEqual(
      second === 5 ? [...initialHand, deck[2], deck[7]] : [...initialHand, deck[2]],
    );
    expect(p.zone("main-deck")[0]).toEqual(deck[8]);
  });
