import { cardistryScenario } from "../../../testing/cardistry-scenario.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { fireball } from "../../DOA/actions/fireball.ts";
import { describe, it, expect } from "vitest";
import { twoOfDiamonds } from "./two-of-diamonds.ts";
import { proveRetortCard } from "../../../testing/retort-card.ts";

/** @covers mzwTQzuXZa-a1 */
describe("twoOfDiamonds Retort", () => proveRetortCard(twoOfDiamonds, 2));

/** @covers mzwTQzuXZa-a2 */
it("empowers the next Spell by two with a zero-cost Cardistry activation", () => {
  const { game, p, q, pay, object, activate, used } = cardistryScenario(
    twoOfDiamonds,
    "mzwTQzuXZa-a2",
    2,
    { zones: { hand: [fireball] } },
  );
  const hero = q.zone("field")[0]!;
  activate();
  used();
  expect(game.state.players[p.id]!.states.empower).toBe(2);
  p.activate(fireball, { reservePayment: pay(2), targets: { "target-1": [hero.objectId] } });
  passEffectsStack(game);
  expect(object(hero).damage).toBe(3);
  expect(game.state.players[p.id]!.states.empower ?? 0).toBe(0);
});
