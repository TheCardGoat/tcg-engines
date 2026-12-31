import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { speedPotion } from "../../RDO/items/speed-potion.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { describe, it, expect } from "vitest";
import { proveClassBonusActivationDiscount } from "../../../testing/class-bonus-activation-discount.ts";
import { totalWhiteout } from "./total-whiteout.ts";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { potionOfHealing } from "../../ALC/items/potion-of-healing.ts";
import { featheryTune } from "../../HVN/actions/feathery-tune.ts";
import { fledgling } from "../../HVN/tokens/fledgling.ts";
import { productionCrawldroid } from "../allies/production-crawldroid.ts";
import { powercell } from "../../MRC/tokens/powercell.ts";
import {
  createClassBonusTestChampion,
  enableAllTestElements,
} from "../../../testing/class-bonus-test-champion.ts";
import { passEffectsStack, answerDecision, advanceToMain } from "../../../testing/decisions.ts";

/** @covers O4mD40xpbY-a1 */
describe("Total Whiteout — Class Bonus activation discount", () => {
  proveClassBonusActivationDiscount({ card: totalWhiteout, discount: 3 });
});

/** @covers O4mD40xpbY-a2 */
describe("Total Whiteout — all opposing entries are rested", () => {
  for (const own of [false, true])
    for (const active of [false, true])
      for (const items of [false, true])
        it(`own=${own}, active=${active}, token items=${items}`, () => {
          const champion = enableAllTestElements(
            createClassBonusTestChampion(totalWhiteout, false, "activation-discount"),
          );
          const summon = items ? productionCrawldroid : featheryTune;
          const token = items ? powercell : fledgling;
          const hand = [
            summon,
            summon,
            potionOfHealing,
            ...Array.from({ length: 10 }, () => woodlandSquirrels),
          ];
          const game = GrandArchiveTestEngine.startFixture({
            firstPlayer: own ? "playerOne" : "playerTwo",
            definitions: [token],
            playerOne: {
              champion,
              zones: {
                field: active ? [totalWhiteout] : [],
                graveyard: active ? [] : [totalWhiteout],
                hand: own ? hand : [],
              },
            },
            playerTwo: { champion, zones: { hand: own ? [] : hand } },
          });
          const actor = game.player(own ? "player-one" : "player-two");
          const pay = (n: number) =>
            actor
              .cards(woodlandSquirrels, { zone: "hand" })
              .slice(0, n)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId }));
          actor.activate(potionOfHealing, { reservePayment: pay(3) });
          passEffectsStack(game);
          expect(
            game.state.objects[actor.card(potionOfHealing).objectId]!.states.has("rested"),
          ).toBe(active && !own);
          for (const source of actor.cards(summon, { zone: "hand" })) {
            actor.activate(source, { reservePayment: pay(3) });
            passEffectsStack(game);
          }
          expect(actor.cards(token, { zone: "field" })).toHaveLength(4);
          for (const source of actor.cards(token, { zone: "field" }))
            expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(active && !own);
          for (const source of actor.cards(productionCrawldroid, { zone: "field" }))
            expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(active && !own);
          expect(game.state.objects[actor.card(champion).objectId]!.states.has("rested")).toBe(
            false,
          );
        });
});

/** @covers O4mD40xpbY-a4 */
for (const payCost of [true, false])
  it(`offers four reserve at the first main phase, then forces sacrifice on the second, pay=${payCost}`, () => {
    const { game, p, object, pay } = cardScenario(totalWhiteout, {
      reserve: 5,
      zones: { field: [totalWhiteout], "main-deck": copies(5) },
      opponent: { "main-deck": copies(5) },
    });
    const source = p.card(totalWhiteout);
    advanceToMain(game, p.id, game.state.turn.number);
    passEffectsStack(game);
    expect(object(source).zone).toBe("field");
    for (const n of [3, 5])
      expect(() =>
        answerDecision(game, "resolve-effect-payment", { reservePayment: pay(n) }),
      ).toThrow();
    answerDecision(game, "resolve-effect-payment", payCost ? { reservePayment: pay(4) } : false);
    passEffectsStack(game);
    if (payCost) {
      expect(p.zone("memory")).toHaveLength(4);
      expect(object(source).zone).toBe("field");
      advanceToMain(game, p.id, game.state.turn.number);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(source).zone).toBe("graveyard");
  });

/** @covers O4mD40xpbY-a3 */
for (const active of [true, false])
  for (const rested of [true, false])
    it(`checks activated abilities and weapons, Whiteout=${active}, rested=${rested}`, () => {
      const rest = entryConditionResponse("rest-gear", {
        kind: "rest",
        subject: {
          kind: "each",
          collection: {
            zones: ["field"],
            player: "controller",
            filter: { kind: "type", oneOf: ["ITEM", "WEAPON"] },
          },
        },
      });
      const { p, q, game, object } = cardScenario(totalWhiteout, {
        firstPlayer: "playerTwo",
        zones: { field: active ? [totalWhiteout] : [] },
        opponent: { field: [speedPotion, trainingSword], hand: [rest] },
      });
      const potion = q.card(speedPotion),
        sword = q.card(trainingSword);
      if (rested) {
        q.activate(rest);
        passEffectsStack(game);
      }
      for (const ref of [sword, potion]) expect(object(ref).states.has("rested")).toBe(rested);
      const sacrifice = () => q.activateAbility(potion, "0Z1r8GC8a8-a3");
      const wield = () =>
        q.declareAttack(q.zone("field")[0]!, p.zone("field")[0]!, { weaponIds: [sword.objectId] });
      if (active && rested) {
        expect(sacrifice).toThrow();
        expect(wield).toThrow();
        expect(object(potion).zone).toBe("field");
        expect(object(sword).zone).toBe("field");
      } else {
        sacrifice();
        passEffectsStack(game);
        expect(object(potion).zone).toBe("graveyard");
        wield();
        game.resolveCombatWithoutRetaliation();
        expect(object(p.zone("field")[0]!).damage).toBeGreaterThan(0);
      }
    });
