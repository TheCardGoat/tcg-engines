import { describe, expect, it } from "vitest";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import {
  activateBeforeGlimpse,
  arrangeGlimpse,
  glimpseDeck,
} from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { proveOptionalAetherwingLoad } from "../../../testing/optional-aetherwing-load.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { aethericCalibration } from "./aetheric-calibration.ts";
import { prudentNock } from "./prudent-nock.ts";

/** @covers 7l9th23niu-a2 */
describe("aetheric-calibration — optional Aetherwing loading", () => {
  proveOptionalAetherwingLoad(aethericCalibration);
});

/** @covers 7l9th23niu-a1 */
for (const charge of [true, false])
  it(`reveals the reordered top and puts only an Aethercharge into memory, charge=${charge}`, () => {
    const { game, p, object, pay } = cardScenario(aethericCalibration, {
      reserve: 2,
      zones: {
        hand: [aethericCalibration],
        "main-deck": [
          charge ? giantTortoise : prudentNock,
          ...copies(2),
          charge ? prudentNock : giantTortoise,
          ...copies(2),
        ],
      },
    });
    p.activate(aethericCalibration, { reservePayment: pay(2) });
    passEffectsStack(game);
    const deck = reorderGlimpse(game, p.id, 4);
    expect(object(deck[0]!).zone).toBe(charge ? "memory" : "main-deck");
    expect(p.zone("main-deck")).toEqual(deck.slice(Number(charge)));
    expect(p.zone("memory")).toHaveLength(2 + Number(charge));
  });

for (const actor of ["player-one", "player-two"] as const)
  for (const top of [0, 1]) {
    it(`${actor}: reveals the reordered top and moves only an Aethercharge to memory (top=${top})`, () => {
      const { game, deck, payment } = activateBeforeGlimpse(aethericCalibration, 2, {
        actor,
        deck: [...glimpseDeck(3), prudentNock, ...glimpseDeck(2)],
      });
      const restored = restoreImbuedEntry(game),
        p = restored.player(actor);
      expect(restored.state.eventHistory.filter((e) => e.type === "card-revealed")).toHaveLength(0);
      const expected = arrangeGlimpse(restored, actor, 4, top);
      passEffectsStack(restored);
      const revealed = expected[0]!;
      expect(revealed.definitionId === prudentNock.canonicalId).toBe(top === 1);
      expect(restored.state.eventHistory.filter((e) => e.type === "card-revealed")).toMatchObject([
        { objectId: revealed.objectId },
      ]);
      expect(p.zone("memory")).toEqual([...payment, ...(top === 1 ? [deck[3]!] : [])]);
      expect(p.zone("main-deck")).toEqual(expected.slice(top));
      expect(restored.state.stack).toHaveLength(0);
    });
  }
