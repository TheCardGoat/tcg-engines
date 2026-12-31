import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import { cellAssembler } from "./cell-assembler.ts";
import { it, expect } from "vitest";

/** @covers vc8sugly4w-a1 */
for (const branch of ["pay", "decline", "short"])
  it(`creates a rested token only after paying two extra reserve, ${branch}`, () => {
    const { game, p, object, pay } = cardScenario(cellAssembler, {
      definitions: [powercell],
      reserve: branch === "short" ? 3 : 5,
      zones: { hand: [cellAssembler] },
    });
    p.activate(cellAssembler, { reservePayment: pay(2) });
    passEffectsStack(game);
    if (branch === "short") {
      const before = game.state;
      expect(() => answerDecision(game, "resolve-optional-effect", true)).toThrow(
        "cannot be fully performed",
      );
      expect(game.state).toEqual(before);
      answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
    } else {
      answerDecision(game, "resolve-optional-effect", branch === "pay");
      passEffectsStack(game);
    }
    expect(p.cards(powercell)).toHaveLength(0);
    if (branch === "pay") {
      for (const wrong of [1, 3])
        expect(() =>
          answerDecision(game, "resolve-effect-payment", { reservePayment: pay(wrong) }),
        ).toThrow();
      answerDecision(game, "resolve-effect-payment", { reservePayment: pay(2) });
      passEffectsStack(game);
      const token = p.card(powercell);
      expect(object(token).isToken).toBe(true);
      expect(object(token).states.has("rested")).toBe(true);
    }
    expect(game.state.decision).toBeNull();
    expect(p.zone("memory")).toHaveLength(branch === "pay" ? 4 : 2);
    expect(p.cards(powercell)).toHaveLength(Number(branch === "pay"));
  });
