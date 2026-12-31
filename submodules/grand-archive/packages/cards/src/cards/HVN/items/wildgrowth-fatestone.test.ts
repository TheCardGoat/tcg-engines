import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { wildgrowthFatestone } from "./wildgrowth-fatestone.ts";
import { it, expect } from "vitest";

/** @covers x2oydmfcre-a1 */
for (const [name, accept] of [
  ["Guo Jia", true],
  ["Guo Jia", false],
  ["Other", false],
] as const)
  it(`counts only other Wind entries, retains six counters across the transformation, ${name}, accept=${accept}`, () => {
    const { p, game, object, stat, pay } = cardScenario(wildgrowthFatestone, {
      name,
      reserve: 18,
      zones: { field: [wildgrowthFatestone], hand: [woodlandSquirrels, ...copies(6, galesMare)] },
    });
    const stone = p.card(wildgrowthFatestone);
    p.activate(p.cards(woodlandSquirrels)[0]!);
    passEffectsStack(game);
    expect(object(stone).counters.buff ?? 0).toBe(0);
    for (const [index, ally] of p.cards(galesMare).entries()) {
      p.activate(ally, { reservePayment: pay(3) });
      passEffectsStack(game);
      expect(object(stone).counters.buff ?? 0).toBe(name === "Guo Jia" ? index + 1 : 0);
      if (index === 5 && name === "Guo Jia") {
        answerDecision(game, "resolve-optional-effect", accept);
        passEffectsStack(game);
      }
      expect(game.state.decision).toBeNull();
    }
    expect(object(stone).face).toBe(accept ? "transformed" : "default");
    expect(stat(stone, "power")).toBe(accept ? 7 : undefined);
  });
