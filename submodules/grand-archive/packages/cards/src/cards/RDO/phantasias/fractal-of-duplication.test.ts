import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { fractalOfDuplication } from "./fractal-of-duplication.ts";
import { it, expect } from "vitest";

/** @covers 1f3sLuuCtV-a1 */
it("summons a single rested token copy for each actual rest, including later rests of the copy", () => {
  const { game, p, object } = cardScenario(fractalOfDuplication, {
    zones: {
      field: [fractalOfDuplication],
      hand: [whirlwindThreads, whirlwindThreads],
      "main-deck": copies(4),
    },
    opponent: { "main-deck": copies(4) },
  });
  const source = p.card(fractalOfDuplication),
    [one, two] = p.cards(whirlwindThreads);
  const cast = (card: typeof source, cost: typeof source) =>
    p.activate(card, { reservePayment: [{ kind: "reservable", objectId: cost.objectId }] });
  cast(one!, source);
  expect(object(source).states.has("rested")).toBe(true);
  expect(p.zone("field")).toHaveLength(2);
  passEffectsStack(game);
  const first = p.zone("field").find((c) => object(c).isToken)!;
  expect(object(first).states.has("rested")).toBe(true);
  expect(p.zone("field")).toHaveLength(3);
  expect(() => cast(two!, first)).toThrow();
  advanceToMain(game, p.id, game.state.turn.number);
  expect(object(first).states.has("rested")).toBe(false);
  cast(two!, first);
  passEffectsStack(game);
  expect(p.zone("field").filter((c) => object(c).isToken)).toHaveLength(2);
  expect(p.zone("field").filter((c) => object(c).states.has("rested"))).toHaveLength(2);
  expect(object(source).states.has("rested")).toBe(false);
});
