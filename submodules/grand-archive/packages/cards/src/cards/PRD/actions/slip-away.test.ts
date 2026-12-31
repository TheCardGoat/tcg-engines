import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { poweredArmsmaster } from "../../MRC/allies/powered-armsmaster.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { slipAway } from "./slip-away.ts";

/** @covers ooffy4dwav-a1 */
describe("Slip Away — Imbue keyword", () => {
  proveImbueKeyword({
    card: slipAway,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers ooffy4dwav-a2 */
for (const imbued of [true, false])
  it(`separates the end of turn buffs from the opposing unit's longer Distant duration, imbued=${imbued}`, () => {
    const { game, p, q, object } = cardScenario(slipAway, {
      zones: { hand: [slipAway, ...copies(2, poweredArmsmaster)], "main-deck": copies(3) },
      opponent: { field: [giantTortoise, trainingSword], "main-deck": copies(3) },
    });
    const ally = q.card(giantTortoise);
    const keywords = () =>
      grandArchiveObjectActiveKeywords(game.program, game.state, object(ally)).map((k) => k.name);
    const cast = (ref: typeof ally) =>
      p.activate(slipAway, {
        targets: { "target-1": [ref.objectId] },
        revealForImbue: imbued,
        reservePayment: p
          .cards(poweredArmsmaster)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
    expect(() => cast(q.card(trainingSword))).toThrow();
    cast(ally);
    passEffectsStack(game);
    expect(object(ally).states.has("distant")).toBe(true);
    for (const keyword of ["stealth", "spellshroud"] as const)
      expect(keywords().includes(keyword)).toBe(imbued);
    advanceToMain(game, q.id);
    expect(object(ally).states.has("distant")).toBe(true);
    for (const keyword of ["stealth", "spellshroud"]) expect(keywords()).not.toContain(keyword);
    advanceToMain(game, p.id);
    expect(object(ally).states.has("distant")).toBe(false);
  });
