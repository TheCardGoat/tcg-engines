import { expect, it } from "vitest";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { herbs } from "../../../testing/gather.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { activateBeforeGlimpse, arrangeGlimpse } from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { nurtureCrops } from "./nurture-crops.ts";

/** @covers mdk0xhi5jn-a1 */
for (const randomSeed of [7, 11, 101])
  it(`gathers two Herbs only after the glimpse, seed=${randomSeed}`, () => {
    const { game, p, q, object, pay } = cardScenario(nurtureCrops, {
      reserve: 2,
      randomSeed,
      definitions: herbs,
      zones: { hand: [nurtureCrops], "main-deck": copies(5) },
    });
    const tokens = () => p.zone("field").filter((c) => object(c).isToken);
    p.activate(nurtureCrops, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(tokens()).toHaveLength(0);
    const deck = reorderGlimpse(game, p.id, 2);
    expect(p.zone("main-deck")).toEqual(deck);
    expect(tokens()).toHaveLength(2);
    for (const token of tokens())
      expect(herbs.map((c) => c.canonicalId)).toContain(token.definitionId);
    expect(q.zone("field")).toHaveLength(1);
  });

for (const actor of ["player-one", "player-two"] as const)
  for (const seed of [1, 9, 36]) {
    it(`${actor}: gathers exactly twice after resolving Glimpse (seed=${seed})`, () => {
      const { game, player } = activateBeforeGlimpse(nurtureCrops, 2, {
        actor,
        definitions: herbs,
        seed,
      });
      expect(player.zone("field")).toHaveLength(1);
      const restored = restoreImbuedEntry(game),
        p = restored.player(actor);
      const ordered = arrangeGlimpse(restored, actor, 2);
      passEffectsStack(restored);
      expect(p.zone("main-deck")).toEqual(ordered);
      const tokens = p.zone("field").filter((t) => restored.state.objects[t.objectId]!.isToken);
      expect(tokens).toHaveLength(2);
      for (const token of tokens) {
        expect(herbs.map((h) => h.canonicalId)).toContain(token.definitionId);
        expect(restored.state.objects[token.objectId]!.controllerId).toBe(p.id);
        expect(restored.state.objects[token.objectId]!.states.has("rested")).toBe(false);
      }
      expect(
        restored.player(actor === "player-one" ? "player-two" : "player-one").zone("field"),
      ).toHaveLength(1);
      expect(restored.state.stack).toHaveLength(0);
    });
  }
