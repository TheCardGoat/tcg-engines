import { rainwovenCrysalis } from "./rainwoven-crysalis.ts";
import { damageSpells, dealSpellDamage } from "../../../testing/damage-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { memoriteShardwing } from "../tokens/memorite-shardwing.ts";
import { describe, expect, it } from "vitest";
import { crystallizedAnthem } from "./crystallized-anthem.ts";
import { pyroclasticFlow } from "../../MRC/actions/pyroclastic-flow.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import {
  fracturedMemoriesFixture,
  sheenScenario,
} from "../../../testing/fractured-memories-fixture.ts";
import { passEffectsStack, advanceToMain, advanceToPhase } from "../../../testing/decisions.ts";

/** @covers XfAJlQt9hH-a1 */
describe("Crystallized Anthem prevention", () => {
  it("uses independent buffers and awards mastery sheen only for prevented damage", () => {
    const { game, p, q, hero, foe, pay } = fracturedMemoriesFixture([
      crystallizedAnthem,
      pyroclasticFlow,
      pyroclasticFlow,
    ]);
    p.activate(crystallizedAnthem, { reservePayment: pay(2) });
    passEffectsStack(game);
    for (let hit = 1; hit <= 2; hit++) {
      p.activate(p.cards(pyroclasticFlow, { zone: "hand" })[0]!, { reservePayment: pay(4) });
      passEffectsStack(game);
      expect(game.markedDamage(hero.objectId)).toBe((hit - 1) * 2);
      expect(game.markedDamage(p.card(giantTortoise).objectId)).toBe((hit - 1) * 2);
      expect(game.markedDamage(foe.objectId)).toBe(hit * 2);
      expect(game.markedDamage(q.card(giantTortoise).objectId)).toBe(hit * 2);
      expect(game.state.players[p.id]!.mastery?.counters["named:sheen"]).toBe(4);
    }
  });
});

/** @covers XfAJlQt9hH-a2 */
for (const sheen of [5, 6, 11, 12])
  it(`counts full sets of six at next recollection and expires at end of turn, sheen=${sheen}`, () => {
    const { game, p, q, pay, stat } = sheenScenario(sheen, {
      zones: {
        hand: [crystallizedAnthem, rainwovenCrysalis],
        field: [memoriteShardwing, woodlandSquirrels],
      },
      opponent: { field: [memoriteShardwing] },
    });
    const bird = p.card(memoriteShardwing);
    p.activate(crystallizedAnthem, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(stat(bird, "power")).toBe(1);
    advanceToMain(game, q.id);
    expect(stat(bird, "power")).toBe(1);
    advanceToPhase(game, p.id, "recollection");
    passEffectsStack(game);
    expect(stat(bird, "power")).toBe(1 + Math.floor(sheen / 6));
    expect(stat(q.card(memoriteShardwing), "power")).toBe(1);
    expect(stat(p.card(woodlandSquirrels, { zone: "field" }), "power")).toBe(1);
    advanceToMain(game, p.id);
    expect(stat(bird, "power")).toBe(1 + Math.floor(sheen / 6));
    p.activate(p.card(rainwovenCrysalis, { zone: "hand" }), { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(game.state.players[p.id]!.mastery?.counters["named:sheen"]).toBe(sheen + 2);
    expect(stat(bird, "power")).toBe(1 + Math.floor(sheen / 6));
    advanceToMain(game, q.id);
    expect(stat(bird, "power")).toBe(1);
  });

it("adds sheen only for prevented damage and retains the buffer after unpreventable damage", () => {
  const f = sheenScenario(0, {
    reserve: 6,
    zones: { hand: [crystallizedAnthem, ...damageSpells("unpreventable", 2)] },
  });
  const { p, game, object, hero, count, pay } = f;
  p.activate(crystallizedAnthem, { reservePayment: pay(2) });
  passEffectsStack(game);
  dealSpellDamage(f, hero, "unpreventable");
  expect(object(hero).damage).toBe(2);
  expect(count()).toBe(0);
  dealSpellDamage(f, hero, 2);
  expect(object(hero).damage).toBe(2);
  expect(count()).toBe(2);
});
