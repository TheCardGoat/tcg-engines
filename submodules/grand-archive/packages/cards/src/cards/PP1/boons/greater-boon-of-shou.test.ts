import { describe, expect, it } from "vitest";
import { advanceToRecollection } from "../../../testing/aging-potion.ts";
import { advanceToPhase, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { arrangeGlimpse } from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { proveLevelLockedBoon } from "../../../testing/level-locked-boon.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { greaterBoonOfShou } from "./greater-boon-of-shou.ts";

/** @covers Zw0T2GmowK-a1 @covers Zw0T2GmowK-a2 @covers Zw0T2GmowK-a3 */
describe("Greater Boon of Shou — Level Locked", () => {
  proveLevelLockedBoon({
    card: greaterBoonOfShou,
    threshold: 2,
    drawOnGain: 1,
    verifyAfterBestowal(game, ownerId) {
      for (const opponent of ["player-two", "player-three"]) {
        advanceToRecollection(game, opponent);
        passEffectsStack(game);
        expect(game.state.decision).toBeFalsy();
      }
      advanceToRecollection(game, ownerId);
      passEffectsStack(game);
      const restored = restoreImbuedEntry(game);
      const expected = arrangeGlimpse(restored, ownerId, 2);
      passEffectsStack(restored);
      expect(restored.player(ownerId).zone("main-deck")).toEqual(expected);
      expect(restored.state.stack).toHaveLength(0);
    },
  });
});

it("glimpses the top two at the start of its controller's recollection before memory returns to hand", () => {
  const { game, p, q, answer, pass, bestow } = pantheon(greaterBoonOfShou, {
    level: 2,
    reserve: 2,
  });
  bestow(2);
  const deck = p.zone("main-deck");
  advanceToPhase(game, q.id, "recollection");
  pass();
  expect(game.state.decision).toBeNull();
  advanceToPhase(game, p.id, "recollection");
  pass();
  const ids = deck.map((c) => c.objectId);
  expect(currentDecision(game)).toMatchObject({
    kind: "resolve-glimpse",
    playerId: p.id,
    cardIds: ids.slice(0, 2),
  });
  expect(p.zone("memory")).toHaveLength(2);
  expect(() => answer({ kind: "reorder", top: [ids[0]], bottom: [ids[2]] })).toThrow();
  answer({ kind: "reorder", top: [ids[1]], bottom: [ids[0]] });
  expect(p.zone("main-deck")).toEqual([...deck.slice(1), deck[0]]);
});
