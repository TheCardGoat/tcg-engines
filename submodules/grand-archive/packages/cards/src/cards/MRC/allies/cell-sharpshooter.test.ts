import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { pelagicFatestone } from "../../HVN/items/pelagic-fatestone.ts";
import { powercell } from "../tokens/powercell.ts";
import { describe, it, expect } from "vitest";
import { cellSharpshooter } from "./cell-sharpshooter.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers etaebjlwab-a1 */
describe("Cell Sharpshooter Ranged", () => {
  proveRangedAlly({ card: cellSharpshooter, power: 1, ranged: 2, classBonus: false });
});

/** @covers etaebjlwab-a2 */
for (const branch of ["pay", "decline", "absent"])
  it(`can banish a friendly Floating Memory card before the draw and rested Powercell, ${branch}`, () => {
    const { game, p, q, object, pay } = cardScenario(cellSharpshooter, {
      reserve: 2,
      definitions: [powercell],
      zones: {
        hand: [cellSharpshooter],
        graveyard:
          branch === "absent" ? [blitzMage] : [blitzMage, pelagicFatestone, pelagicFatestone],
        "main-deck": [giantTortoise],
      },
      opponent: { graveyard: [pelagicFatestone] },
    });
    const top = p.zone("main-deck")[0]!;
    p.activate(cellSharpshooter, { reservePayment: pay(2) });
    passEffectsStack(game);
    if (branch !== "absent") {
      answerDecision(game, "resolve-optional-effect", branch === "pay");
      passEffectsStack(game);
    }
    if (branch === "pay") {
      const [first, other] = p.cards(pelagicFatestone);
      for (const wrong of [p.card(blitzMage), q.card(pelagicFatestone)])
        expect(() => answerDecision(game, "resolve-effect-choice", [wrong.objectId])).toThrow();
      expect(object(top).zone).toBe("main-deck");
      answerDecision(game, "resolve-effect-choice", [first!.objectId]);
      passEffectsStack(game);
      expect(object(first!).zone).toBe("banishment");
      expect(object(other!).zone).toBe("graveyard");
      const token = p.card(powercell);
      expect(object(token).isToken).toBe(true);
      expect(object(token).states.has("rested")).toBe(true);
    }
    expect(p.cards(powercell)).toHaveLength(Number(branch === "pay"));
    expect(game.state.decision).toBeNull();
    expect(object(top).zone).toBe(branch === "pay" ? "hand" : "main-deck");
  });
