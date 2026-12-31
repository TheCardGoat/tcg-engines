import { transferObjects } from "../../../testing/entry-condition-response.ts";
import { sheenScenario } from "../../../testing/fractured-memories-fixture.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { condensedSupernova } from "../../ALC/items/condensed-supernova.ts";
import { crystalOfArgus } from "../../DOA/items/crystal-of-argus.ts";
import { combustiblePotion } from "../../RDO/items/combustible-potion.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { cracklingIncineration } from "./crackling-incineration.ts";
import { it, expect } from "vitest";

/** @covers 14bepZKPlK-a1 */
/** @covers 14bepZKPlK-a2 */
for (const sheen of [0, 5, 6, 7])
  for (const own of [true, false])
    for (const card of [trainingSword, combustiblePotion])
      it(`discounts at six and lets the destroyed object's controller place sheen, sheen=${sheen}, own=${own}, target=${card.slug}`, () => {
        const field = [card, giantTortoise, crystalOfArgus, condensedSupernova];
        const { p, q, game, object, pay, count } = sheenScenario(sheen, {
          zones: { field, hand: [cracklingIncineration] },
          opponent: { field },
        });
        const controller = own ? p : q,
          other = own ? q : p,
          victim = controller.card(card),
          cost = sheen >= 6 ? 2 : 4;
        const use = (n: number, ref = victim) =>
          p.activate(cracklingIncineration, {
            reservePayment: pay(n),
            targets: { "target-1": [ref.objectId] },
          });
        const before = game.state;
        for (const ref of [
          q.card(giantTortoise),
          p.card(crystalOfArgus),
          q.card(condensedSupernova),
        ])
          expect(() => use(cost, ref)).toThrow();
        for (const n of [cost - 1, cost + 1]) expect(() => use(n)).toThrow();
        expect(game.state).toEqual(before);
        use(cost);
        expect(object(victim).zone).toBe("field");
        passEffectsStack(game);
        expect(object(victim).zone).toBe(card === trainingSword ? "banishment" : "graveyard");
        expect(game.state.decision).toMatchObject({
          kind: "resolve-effect-choice",
          playerId: controller.id,
        });
        const chosen = controller.card(giantTortoise);
        expect(() =>
          answerDecision(game, "resolve-effect-choice", [other.card(giantTortoise).objectId]),
        ).toThrow();
        answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
        expect(object(chosen).counters["named:sheen"]).toBe(1);
        expect(count()).toBe(sheen);
      });

it("lets the last controller place sheen after a borrowed Potion leaves", () => {
  const borrow = transferObjects("ITEM");
  const { p, q, game, object, pay } = sheenScenario(0, {
    zones: { hand: [borrow, cracklingIncineration], field: [giantTortoise] },
    opponent: { field: [combustiblePotion, giantTortoise] },
  });
  const victim = q.card(combustiblePotion),
    chosen = p.card(giantTortoise);
  p.activate(borrow);
  passEffectsStack(game);
  expect(object(victim).controllerId).toBe(p.id);
  p.activate(cracklingIncineration, {
    reservePayment: pay(4),
    targets: { "target-1": [victim.objectId] },
  });
  passEffectsStack(game);
  expect(game.state.decision).toMatchObject({ kind: "resolve-effect-choice", playerId: p.id });
  expect(() =>
    answerDecision(game, "resolve-effect-choice", [q.card(giantTortoise).objectId]),
  ).toThrow();
  answerDecision(game, "resolve-effect-choice", [chosen.objectId]);
  expect(object(chosen).counters["named:sheen"]).toBe(1);
});
