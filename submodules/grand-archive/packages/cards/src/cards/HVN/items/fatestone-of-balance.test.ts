import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { favorableWinds } from "../../DOA/actions/favorable-winds.ts";
import { fatestoneOfBalance } from "./fatestone-of-balance.ts";
import { it, expect } from "vitest";

/** @covers v4gtq1ibth-a1 */
for (const amount of [2, 3, 4])
  for (const name of ["Guo Jia", "Other"])
    it(`checks the opponent's exact memory after activation, amount=${amount}, ${name}`, () => {
      const { game, p, q, object, stat } = cardScenario(fatestoneOfBalance, {
        name,
        firstPlayer: "playerTwo",
        zones: { field: [fatestoneOfBalance] },
        opponent: { hand: [favorableWinds, ...copies(1)], memory: copies(amount - 1) },
      });
      const source = p.card(fatestoneOfBalance);
      q.activate(favorableWinds, {
        reservePayment: [{ kind: "card", cardId: q.zone("hand")[1]!.objectId }],
      });
      expect(q.zone("memory")).toHaveLength(amount);
      expect(object(source).face).toBe("default");
      passEffectsStack(game);
      const transformed = name === "Guo Jia" && amount === 3;
      expect(object(source).face).toBe(transformed ? "transformed" : "default");
      if (transformed) expect([stat(source, "power"), stat(source, "life")]).toEqual([3, 3]);
    });
