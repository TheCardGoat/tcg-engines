import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { stormSlime } from "../../P24/allies/storm-slime.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { benedictionAngel } from "../../P26/allies/benediction-angel.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { elucidatePlans } from "../../RDO/actions/elucidate-plans.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { tricastlesOfLucenia } from "./tricastles-of-lucenia.ts";
import { it, expect } from "vitest";

/** @covers Ot9z4Oh3jN-a2 */
for (const owner of [true, false])
  for (const advanced of [true, false])
    it(`lets either player disable the domain for one turn, owner=${owner}, advanced=${advanced}`, () => {
      const hand = [giantTortoise, blitzMage, elucidatePlans, ...copies(5)];
      const { game, p, q, object } = cardScenario(tricastlesOfLucenia, {
        firstPlayer: owner ? "playerOne" : "playerTwo",
        zones: { field: [tricastlesOfLucenia], hand, "main-deck": copies(3) },
        opponent: { hand, "main-deck": copies(3) },
      });
      const domain = p.card(tricastlesOfLucenia),
        actor = owner ? p : q,
        other = owner ? q : p;
      const cast = (who: typeof p) =>
        who.activate(blitzMage, {
          reservePayment: who
            .cards(woodlandSquirrels, { zone: "hand" })
            .slice(-3)
            .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
        });
      const disable = (who: typeof p, ref: typeof domain) =>
        who.execute({
          move: "activate-ability",
          sourceId: domain.objectId,
          abilityId: "Ot9z4Oh3jN-a2",
          costSelections: [[ref.objectId]],
        });
      const cost = advanced ? actor.card(elucidatePlans) : actor.cards(woodlandSquirrels)[0]!;
      const before = game.state;
      expect(() => cast(actor)).toThrow();
      for (const bad of [actor.card(giantTortoise), other.card(elucidatePlans)])
        expect(() => disable(actor, bad)).toThrow();
      expect(game.state).toEqual(before);
      disable(actor, cost);
      expect(object(cost).zone).toBe("banishment");
      expect(() => disable(actor, actor.cards(woodlandSquirrels, { zone: "hand" })[0]!)).toThrow();
      passEffectsStack(game);
      expect(() => disable(actor, actor.cards(woodlandSquirrels, { zone: "hand" })[0]!)).toThrow();
      cast(actor);
      passEffectsStack(game);
      expect(object(actor.card(blitzMage)).zone).toBe("field");
      advanceToMain(game, other.id);
      expect(() => cast(other)).toThrow();
      disable(other, other.card(elucidatePlans));
      passEffectsStack(game);
      cast(other);
      passEffectsStack(game);
      expect(object(other.card(blitzMage)).zone).toBe("field");
    });

/** @covers Ot9z4Oh3jN-a1 */
for (const own of [true, false])
  it(`restricts Norm and all three basic elements for either player but permits Arcane, owner=${own}`, () => {
    const hand = [benedictionAngel, blitzMage, giantTortoise, galesMare, stormSlime, ...copies(5)];
    const { p, q, game, object } = cardScenario(tricastlesOfLucenia, {
      firstPlayer: own ? "playerOne" : "playerTwo",
      zones: { field: [tricastlesOfLucenia], hand },
      opponent: { hand },
    });
    const actor = own ? p : q,
      foe = own ? q : p;
    const cast = (ref: typeof stormSlime, cost: number) =>
      actor.activate(ref, {
        reservePayment: actor
          .cards(woodlandSquirrels)
          .slice(0, cost)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
    for (const [card, cost] of [
      [benedictionAngel, 2],
      [blitzMage, 3],
      [giantTortoise, 4],
      [galesMare, 3],
    ] as const) {
      const before = game.state;
      expect(() => cast(card, cost)).toThrow();
      expect(game.state).toEqual(before);
    }
    cast(stormSlime, 2);
    passEffectsStack(game);
    announceTrigger(game, [foe.zone("field")[0]!]);
    passEffectsStack(game);
    expect(object(actor.card(stormSlime)).zone).toBe("field");
  });
