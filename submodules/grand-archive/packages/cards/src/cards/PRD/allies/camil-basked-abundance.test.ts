import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { revokerBell } from "../items/revoker-bell.ts";
import {
  answerDecision,
  advanceToMain,
  passEffectsStack,
  advanceCombatToTrigger,
} from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { disintegrate } from "../../P26/actions/disintegrate.ts";
import { cooktechApron } from "../items/cooktech-apron.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { cooktechKnife } from "../items/cooktech-knife.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { avatarOfGaia } from "../../FTC/allies/avatar-of-gaia.ts";
import { stabilizingBladecore } from "../items/stabilizing-bladecore.ts";
import { broochXUltra } from "../items/brooch-x-ultra.ts";
import { oceansBlessing } from "../../FTC/phantasias/oceans-blessing.ts";
import { camilBaskedAbundance } from "./camil-basked-abundance.ts";
import { it, expect } from "vitest";

/** @covers q5CXVeHGIf-a1 */
/** @covers q5CXVeHGIf-a2 */
for (const from of ["hand", "memory", "decline"])
  for (const links of [1, 2, 3])
    it(`links only a non-advanced VelTech Ally Link and checks the total after the choice, from=${from}, links=${links}`, () => {
      const { game, p, q, object, pay } = cardScenario(camilBaskedAbundance, {
        reserve: 6,
        zones: {
          field: [camilBaskedAbundance],
          hand: [
            ...copies(links, oceansBlessing),
            broochXUltra,
            stabilizingBladecore,
            avatarOfGaia,
            blitzMage,
            ...(from === "memory" ? [] : [cooktechKnife]),
          ],
          memory: from === "memory" ? [cooktechKnife] : [],
          "main-deck": [giantTortoise],
        },
      });
      const host = p.card(camilBaskedAbundance),
        knife = p.card(cooktechKnife),
        top = p.zone("main-deck")[0]!,
        foe = q.zone("field")[0]!;
      for (const link of p.cards(oceansBlessing)) {
        p.activate(link, {
          reservePayment: pay(2),
          targets: { "intrinsic-link-target": [host.objectId] },
        });
        passEffectsStack(game);
      }
      p.declareAttack(host, foe);
      advanceCombatToTrigger(game, "q5CXVeHGIf-a1");
      passEffectsStack(game);
      const choose = (ids: string[]) => answerDecision(game, "resolve-effect-choice", ids);
      for (const wrong of [
        p.card(broochXUltra),
        p.card(stabilizingBladecore),
        p.card(avatarOfGaia),
        p.card(blitzMage),
      ])
        expect(() => choose([wrong.objectId])).toThrow();
      expect(object(top).zone).toBe("main-deck");
      const selected = from !== "decline";
      choose(selected ? [knife.objectId] : []);
      passEffectsStack(game);
      expect(object(knife).zone).toBe(selected ? "field" : "hand");
      if (selected) expect(object(knife).hostId).toBe(host.objectId);
      expect(object(top).zone).toBe(links + Number(selected) >= 3 ? "memory" : "main-deck");
      game.resolveCombatWithoutRetaliation();
      expect(object(foe).damage).toBe(selected ? 2 : 1);
    });
it("puts just the items linked at departure into their owners' memory after the links break", () => {
  const { game, p, q, object, pay } = cardScenario(camilBaskedAbundance, {
    reserve: 15,
    zones: {
      field: [camilBaskedAbundance, giantTortoise],
      hand: [cooktechKnife, cooktechApron, oceansBlessing, disintegrate],
      "main-deck": copies(3),
    },
    opponent: { hand: [cooktechKnife, ...copies(1)], "main-deck": copies(3) },
  });
  const host = p.card(camilBaskedAbundance),
    other = p.card(giantTortoise),
    mine = p.card(cooktechKnife),
    theirs = q.card(cooktechKnife),
    unrelated = p.card(cooktechApron),
    spell = p.card(oceansBlessing);
  const link = (target: typeof host) => ({ "intrinsic-link-target": [target.objectId] });
  p.activate(mine, { reservePayment: pay(1), targets: link(host) });
  passEffectsStack(game);
  p.activate(spell, { reservePayment: pay(2), targets: link(host) });
  passEffectsStack(game);
  p.activate(unrelated, { reservePayment: pay(2), targets: link(other) });
  passEffectsStack(game);
  advanceToMain(game, q.id);
  q.activate(theirs, {
    reservePayment: [{ kind: "card", cardId: q.cards(woodlandSquirrels)[0]!.objectId }],
    targets: link(host),
  });
  passEffectsStack(game);
  for (const card of [mine, theirs, spell]) expect(object(card).hostId).toBe(host.objectId);
  advanceToMain(game, p.id);
  p.activate(disintegrate, { reservePayment: pay(8), targets: { "target-1": [host.objectId] } });
  passEffectsStack(game);
  expect(object(host).zone).toBe("graveyard");
  expect(object(mine).zone).toBe("memory");
  expect(object(theirs).zone).toBe("memory");
  expect(object(theirs).controllerId).toBe(q.id);
  expect(object(spell).zone).toBe("graveyard");
  expect(object(unrelated).zone).toBe("field");
});

it("does not recover a previously destroyed item or one that moved again before On Leave resolves", () => {
  const { game, p, object, pay } = cardScenario(camilBaskedAbundance, {
    reserve: 15,
    zones: {
      field: [camilBaskedAbundance, revokerBell],
      hand: [cooktechKnife, cooktechApron, disintegrate, reduceToAsh],
    },
  });
  const host = p.card(camilBaskedAbundance),
    knife = p.card(cooktechKnife),
    apron = p.card(cooktechApron);
  const attach = (item: typeof host, n: number) => {
    p.activate(item, {
      reservePayment: pay(n),
      targets: { "intrinsic-link-target": [host.objectId] },
    });
    passEffectsStack(game);
  };
  attach(knife, 1);
  attach(apron, 2);
  p.activate(reduceToAsh, { reservePayment: pay(3), targets: { "target-1": [knife.objectId] } });
  passEffectsStack(game);
  expect(object(knife).zone).toBe("graveyard");
  p.activate(disintegrate, { reservePayment: pay(8), targets: { "target-1": [host.objectId] } });
  p.pass();
  game.player("player-two").pass();
  expect(object(apron).zone).toBe("graveyard");
  expect(
    game.state.stack.some(
      (item) => item.kind === "triggered-ability" && item.ability.id === "q5CXVeHGIf-a2",
    ),
  ).toBe(true);
  const restored = resumeScenario(game);
  passEffectsStack(restored.game);
  expect(restored.object(knife).zone).toBe("graveyard");
  expect(restored.object(apron).zone).toBe("memory");
  p.activateAbility(revokerBell, "YGNgrHBAh2-a2", { targets: { "target-card": [apron.objectId] } });
  passEffectsStack(game);
  expect(object(knife).zone).toBe("graveyard");
  expect(object(apron).zone).toBe("banishment");
});
