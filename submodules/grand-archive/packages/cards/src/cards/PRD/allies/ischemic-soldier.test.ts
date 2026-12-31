import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { cremationRitual } from "../../DOA/actions/cremation-ritual.ts";
import { ischemicSoldier } from "./ischemic-soldier.ts";
import { it, expect } from "vitest";

/** @covers Hb9JCa6lM5-a1 */
for (const useSoldier of [true, false])
  it(`draws into memory for its own sacrifice before the Ritual draws into hand, use Soldier=${useSoldier}`, () => {
    const { p, game, object, pay } = cardScenario(ischemicSoldier, {
      reserve: 3,
      zones: {
        field: [ischemicSoldier, giantTortoise],
        hand: [cremationRitual],
        "main-deck": copies(6),
      },
    });
    const deck = p.zone("main-deck"),
      victim = p.card(useSoldier ? ischemicSoldier : giantTortoise);
    p.activate(cremationRitual, { reservePayment: pay(3), costSelections: [[victim.objectId]] });
    expect(object(victim).zone).toBe("graveyard");
    expect(p.zone("memory")).toHaveLength(3);
    passEffectsStack(game);
    const extra = useSoldier ? 2 : 0;
    expect(p.zone("memory")).toHaveLength(3 + extra);
    expect(p.zone("memory")).toEqual(expect.arrayContaining(deck.slice(0, extra)));
    expect(p.zone("hand")).toEqual(expect.arrayContaining(deck.slice(extra, extra + 2)));
    expect(p.zone("main-deck")).toEqual(deck.slice(extra + 2));
  });
