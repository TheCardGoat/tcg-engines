import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { blazingDirewolf } from "../../DOA/allies/blazing-direwolf.ts";
import { describe, it, expect } from "vitest";
import { seiryuusCommand } from "./seiryuus-command.ts";
import { proveShenjuElementPermission } from "../../../testing/shenju-element-permission.ts";

/** @covers v9d2242357-a1 */
describe("seiryuusCommand — arcane Shenju element permission", () => {
  proveShenjuElementPermission(seiryuusCommand);
});

/** @covers v9d2242357-a2 */
// Index ruling of 2025-03-02 adds two instances to the original On Attack.
for (const [casts, expire, other] of [
  [1, false, false],
  [2, false, false],
  [1, true, false],
  [1, false, true],
] as const)
  it(`adds two separately targeted triggers for each Command, copies=${casts}, expired=${expire}, other Beast=${other}`, () => {
    const { game, p, q, object, pay } = cardScenario(seiryuusCommand, {
      level: 5,
      reserve: casts * 2,
      zones: {
        field: [blazingDirewolf, grayWolf, giantTortoise],
        hand: copies(casts, seiryuusCommand),
        "main-deck": copies(5),
      },
      opponent: { "main-deck": copies(5) },
    });
    const beast = p.card(blazingDirewolf),
      foe = q.zone("field")[0]!,
      hero = p.zone("field")[0]!;
    for (const spell of p.cards(seiryuusCommand)) {
      const cast = (ref: typeof beast) =>
        p.activate(spell, { reservePayment: pay(2), targets: { "target-beast": [ref.objectId] } });
      expect(() => cast(p.card(giantTortoise))).toThrow();
      cast(other ? p.card(grayWolf) : beast);
      passEffectsStack(game);
    }
    if (expire) advanceToMain(game, p.id, game.state.turn.number);
    p.declareAttack(beast, foe);
    const n = other || expire ? 1 : 1 + casts * 2;
    if (n > 1) {
      const order = game.state.decision;
      if (order?.kind !== "order-triggered-abilities")
        throw new Error("Missing On Attack triggers");
      expect(order.pendingTriggerIds).toHaveLength(n);
      answerDecision(game, order.kind, order.pendingTriggerIds);
    }
    for (let i = 0; i < n; i++) announceTrigger(game, [i === 0 ? hero : foe]);
    passEffectsStack(game);
    expect(object(hero).damage).toBe(2);
    expect(object(foe).damage).toBe(2 * (n - 1));
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(4 + 2 * (n - 1));
  });
