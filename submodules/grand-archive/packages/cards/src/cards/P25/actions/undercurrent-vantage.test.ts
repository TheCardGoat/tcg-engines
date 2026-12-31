import { describe, expect, it } from "vitest";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { proveClassBonusFloatingMemory } from "../../../testing/class-bonus-floating-memory.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import {
  activateBeforeGlimpse,
  arrangeGlimpse,
  glimpseDeck,
} from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { undercurrentVantage } from "./undercurrent-vantage.ts";

/** @covers xicxo661ly-a2 */
describe("Undercurrent Vantage — Class Bonus Floating Memory", () => {
  proveClassBonusFloatingMemory({ card: undercurrentVantage });
});

/** @covers xicxo661ly-a1 */
it("becomes distant after the glimpse and loses it after the controller's turn", () => {
  const { game, p, q, object, pay } = cardScenario(undercurrentVantage, {
    reserve: 2,
    zones: { hand: [undercurrentVantage], "main-deck": copies(5) },
    opponent: { "main-deck": copies(3) },
  });
  const hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!;
  p.activate(undercurrentVantage, { reservePayment: pay(2) });
  passEffectsStack(game);
  expect(object(hero).states.has("distant")).toBe(false);
  const deck = reorderGlimpse(game, p.id, 3);
  expect(object(hero).states.has("distant")).toBe(true);
  expect(object(foe).states.has("distant")).toBe(false);
  expect(p.zone("main-deck")).toEqual(deck);
  advanceToMain(game, q.id);
  expect(object(hero).states.has("distant")).toBe(false);
});

for (const actor of ["player-one", "player-two"] as const)
  for (const size of [0, 1, 6]) {
    it(`${actor}: Glimpse first, then make the champion distant until end of turn (deck=${size})`, () => {
      const { game, hero } = activateBeforeGlimpse(undercurrentVantage, 2, {
        actor,
        deck: glimpseDeck(size),
      });
      if (size) expect(game.state.objects[hero.objectId]!.states.has("distant")).toBe(false);
      const restored = restoreImbuedEntry(game);
      const expected = arrangeGlimpse(restored, actor, 3);
      passEffectsStack(restored);
      expect(restored.state.objects[hero.objectId]!.states.has("distant")).toBe(true);
      expect(restored.player(actor).zone("main-deck")).toEqual(expected);
      advanceToMain(restored, actor === "player-one" ? "player-two" : "player-one");
      expect(restored.state.objects[hero.objectId]!.states.has("distant")).toBe(false);
    });
  }
