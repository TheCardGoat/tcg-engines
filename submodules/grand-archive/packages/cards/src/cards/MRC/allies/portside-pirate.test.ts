import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { veteranSoldier } from "../../DEMO22/allies/veteran-soldier.ts";
import { portsidePirate } from "./portside-pirate.ts";
import { it, expect } from "vitest";

/** @covers 6p3p5iqigc-a1 */
for (const matching of [true, false])
  it(`pays for each buff with a floating memory card, keeps the buffs and loses stealth, matching=${matching}`, () => {
    const { p, q, game, object, stat } = cardScenario(portsidePirate, {
      matching,
      zones: {
        field: [portsidePirate],
        graveyard: [veteranSoldier, veteranSoldier, giantTortoise],
        hand: [veteranSoldier],
        "main-deck": copies(5),
      },
      opponent: { graveyard: [veteranSoldier], "main-deck": copies(5) },
    });
    const source = p.card(portsidePirate),
      grave = p.cards(veteranSoldier, { zone: "graveyard" }),
      stealth = () =>
        grandArchiveObjectActiveKeywords(game.program, game.state, object(source)).some(
          (k) => k.name === "stealth",
        );
    const use = (cards: typeof grave) =>
      p.activateAbility(source, "6p3p5iqigc-a1", {
        costSelections: [cards.map((c) => c.objectId)],
      });
    const before = game.state;
    for (const invalid of [
      [],
      [p.card(giantTortoise)],
      [p.card(veteranSoldier, { zone: "hand" })],
      [q.card(veteranSoldier)],
      grave,
    ])
      expect(() => use(invalid)).toThrow();
    expect(game.state).toEqual(before);
    expect(stealth()).toBe(false);
    if (!matching) {
      expect(() => use([grave[0]!])).toThrow();
      return;
    }
    for (const [index, ref] of grave.entries()) {
      use([ref]);
      expect(object(ref).zone).toBe("banishment");
      expect(stat(source, "power")).toBe(index + 1);
      passEffectsStack(game);
      expect(stat(source, "power")).toBe(index + 2);
      expect(stealth()).toBe(true);
      expect(() => use([ref])).toThrow();
    }
    advanceToMain(game, q.id);
    expect(stat(source, "power")).toBe(3);
    expect(stealth()).toBe(false);
  });
