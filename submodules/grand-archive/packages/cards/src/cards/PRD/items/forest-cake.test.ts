import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { describe, it, expect } from "vitest";
import { proveOnEnterDraw } from "../../../testing/on-enter-draw.ts";
import { forestCake } from "./forest-cake.ts";

/** @covers bjx6yo7mm5-a1 */
describe("Forest Cake — entry draw", () => {
  proveOnEnterDraw({
    card: forestCake,
    abilityId: "bjx6yo7mm5-a1",
    cost: { kind: "reserve", amount: 2 },
  });
});

/** @covers bjx6yo7mm5-a2 */
for (const match of ["animal", "beast", "other", "wrong class", "enemy", "decline"])
  it(`buffs only the entering friendly Animal or Beast after sacrifice, ${match}`, () => {
    const card = match === "beast" ? grayWolf : match === "other" ? blitzMage : giantTortoise;
    const price = match === "beast" ? 2 : match === "other" ? 3 : 4;
    const { game, p, q, object, pay } = cardScenario(forestCake, {
      firstPlayer: match === "enemy" ? "playerTwo" : "playerOne",
      matching: match !== "wrong class",
      reserve: 4,
      zones: { field: [forestCake, woodlandSquirrels], hand: [card] },
      opponent: { hand: [card, ...copies(4)] },
    });
    const owner = match === "enemy" ? q : p,
      ally = owner.card(card),
      item = p.card(forestCake),
      other = p.card(woodlandSquirrels, { zone: "field" });
    owner.activate(ally, {
      reservePayment:
        owner === p
          ? pay(price)
          : q.cards(woodlandSquirrels).map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    });
    passEffectsStack(game);
    const gain = match === "animal" || match === "beast";
    if (gain || match === "decline") {
      answerDecision(game, "resolve-optional-effect", gain);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(item).zone).toBe(gain ? "graveyard" : "field");
    expect(object(ally).counters.buff ?? 0).toBe(gain ? 1 : 0);
    expect(object(other).counters.buff ?? 0).toBe(0);
  });
