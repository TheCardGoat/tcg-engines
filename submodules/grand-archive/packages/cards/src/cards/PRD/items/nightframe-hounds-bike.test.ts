import { aeneanScorchingComet } from "../actions/aenean-scorching-comet.ts";
import { exposeDarkness } from "../../DTR/actions/expose-darkness.ts";
import { flashfireHorse } from "../../AMB/allies/flashfire-horse.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { flickeringCinder } from "../../DTR/actions/flickering-cinder.ts";
import { floodwardSteed } from "../../RDO/allies/floodward-steed.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { nightframeHoundsBike } from "./nightframe-hounds-bike.ts";
import { it, expect } from "vitest";

/** @covers PboHrwPZgP-a1 */
/** @covers PboHrwPZgP-a2 */
for (const useTrigger of [true, false])
  for (const paid of [true, false])
    it(`links in response and gives the targeting item's controller the payment, trigger=${useTrigger}, paid=${paid}`, () => {
      const { game, p, q, object, activateFor, pay } = cardScenario(nightframeHoundsBike, {
        firstPlayer: "playerTwo",
        reserve: 3,
        zones: { field: [giantTortoise], hand: [nightframeHoundsBike] },
        opponent: { hand: [floodwardSteed, flickeringCinder, ...copies(7)] },
      });
      const bike = p.card(nightframeHoundsBike),
        ally = p.card(giantTortoise),
        hero = p.zone("field")[0]!;
      const payment = (n: number) =>
        q
          .cards(woodlandSquirrels, { zone: "hand" })
          .slice(0, n)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
      if (useTrigger) {
        q.activate(floodwardSteed, { reservePayment: payment(3) });
        passEffectsStack(game);
        announceTrigger(game, [ally]);
      } else
        q.activate(flickeringCinder, {
          reservePayment: payment(1),
          targets: { "target-1": [ally.objectId] },
        });
      q.pass();
      const before = game.state;
      expect(() =>
        p.activate(bike, {
          reservePayment: pay(2),
          targets: { "intrinsic-link-target": [hero.objectId] },
        }),
      ).toThrow();
      expect(game.state).toEqual(before);
      activateFor(bike, 2, { targets: { "intrinsic-link-target": [ally.objectId] } });
      passEffectsStack(game);
      expect(object(bike).hostId).toBe(ally.objectId);
      expect(currentDecision(game)?.playerId).toBe(q.id);
      const pending = game.state;
      expect(() =>
        answerDecision(game, "resolve-effect-payment", { reservePayment: payment(2) }),
      ).toThrow();
      expect(game.state).toEqual(pending);
      answerDecision(game, "resolve-effect-payment", paid ? { reservePayment: payment(3) } : false);
      passEffectsStack(game);
      expect(q.zone("memory")).toHaveLength((useTrigger ? 3 : 1) + (paid ? 3 : 0));
      expect(object(ally).counters.bulwark ?? 0).toBe(paid && useTrigger ? 1 : 0);
      expect(game.markedDamage(ally.objectId)).toBe(paid && !useTrigger ? 1 : 0);
    });
it("checks each targeting activation separately and ignores unrelated targets", () => {
  const { game, p, q, object, activateFor, pay } = cardScenario(nightframeHoundsBike, {
    reserve: 9,
    zones: { field: [giantTortoise], hand: [nightframeHoundsBike, ...copies(3, flickeringCinder)] },
  });
  const ally = p.card(giantTortoise),
    other = q.zone("field")[0]!;
  for (const [index, card] of p.cards(flickeringCinder).entries())
    p.activate(card, {
      reservePayment: pay(1),
      targets: { "target-1": [index === 1 ? other.objectId : ally.objectId] },
    });
  activateFor(nightframeHoundsBike, 2, { targets: { "intrinsic-link-target": [ally.objectId] } });
  passEffectsStack(game);
  expect(object(p.card(nightframeHoundsBike)).hostId).toBe(ally.objectId);
  answerDecision(game, "resolve-effect-payment", false);
  passEffectsStack(game);
  answerDecision(game, "resolve-effect-payment", { reservePayment: pay(3) });
  passEffectsStack(game);
  expect(game.markedDamage(ally.objectId)).toBe(1);
  expect(game.markedDamage(other.objectId)).toBe(1);
});

/** @covers PboHrwPZgP-a3 */
it("buffs only its linked ally for fast actions or Fast Activation cards, optionally, up to three counters", () => {
  const { game, p, q, object, activateFor, pay } = cardScenario(nightframeHoundsBike, {
    reserve: 15,
    zones: {
      hand: [
        nightframeHoundsBike,
        flashfireHorse,
        ...copies(4, exposeDarkness),
        aeneanScorchingComet,
      ],
      field: [giantTortoise, blitzMage],
    },
    opponent: { hand: [exposeDarkness, ...copies(1)] },
  });
  const host = p.card(giantTortoise),
    other = p.card(blitzMage),
    foe = q.zone("field")[0]!;
  activateFor(nightframeHoundsBike, 2, { targets: { "intrinsic-link-target": [host.objectId] } });
  passEffectsStack(game);
  expect(game.state.decision).toBeNull();
  p.activate(aeneanScorchingComet, {
    reservePayment: pay(2),
    targets: { "target-1": [foe.objectId] },
  });
  passEffectsStack(game);
  expect(game.state.decision).toBeNull();
  p.pass();
  q.activate(exposeDarkness, {
    reservePayment: [{ kind: "card", cardId: q.card(woodlandSquirrels).objectId }],
    targets: { "target-1": [host.objectId] },
  });
  passEffectsStack(game);
  expect(game.state.decision).toBeNull();
  const buffs = () => object(host).counters.buff ?? 0;
  expect(buffs()).toBe(0);
  p.activate(flashfireHorse, { reservePayment: pay(3) });
  passEffectsStack(game);
  answerDecision(game, "resolve-optional-effect", true);
  passEffectsStack(game);
  expect(buffs()).toBe(1);
  for (const [index, spell] of p.cards(exposeDarkness).entries()) {
    p.activate(spell, { reservePayment: pay(1), targets: { "target-1": [other.objectId] } });
    passEffectsStack(game);
    if (index < 3) {
      answerDecision(game, "resolve-optional-effect", index > 0);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(buffs()).toBe([1, 2, 3, 3][index]);
    expect(object(other).counters.buff ?? 0).toBe(0);
  }
});
