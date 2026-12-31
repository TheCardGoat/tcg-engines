import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { hightail } from "../../PRD/actions/hightail.ts";
import { describe, it, expect } from "vitest";
import { imperialScout } from "./imperial-scout.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers nrow8iopvc-a1 */
describe("Imperial Scout Ranged", () => {
  proveRangedAlly({
    card: imperialScout,
    power: 1,
    ranged: 2,
    classBonus: false,
    declineOptionalDistantEffect: true,
  });
});

/** @covers nrow8iopvc-a2 */
for (const accept of [true, false])
  it(`can mill two once when it first becomes distant, accept=${accept}`, () => {
    const { game, p, object, pay } = cardScenario(imperialScout, {
      reserve: 2,
      zones: {
        field: [imperialScout],
        hand: [hightail, hightail],
        "main-deck": [blitzMage, giantTortoise, grayWolf, ...copies(3)],
      },
    });
    const scout = p.card(imperialScout),
      [one, two] = p.cards(hightail),
      deck = p.zone("main-deck");
    const cast = (c: typeof scout) => {
      p.activate(c, { reservePayment: pay(1), targets: { "target-1": [scout.objectId] } });
      passEffectsStack(game);
    };
    cast(one!);
    expect(object(scout).states.has("distant")).toBe(true);
    expect(object(deck[0]!).zone).toBe("memory");
    answerDecision(game, "resolve-optional-effect", accept);
    passEffectsStack(game);
    expect(p.zone("main-deck")).toEqual(deck.slice(accept ? 3 : 1));
    for (const card of deck.slice(1, 3))
      expect(object(card).zone).toBe(accept ? "graveyard" : "main-deck");
    cast(two!);
    expect(game.state.decision).toBeNull();
    expect(p.zone("main-deck")).toEqual(deck.slice(accept ? 4 : 2));
  });
