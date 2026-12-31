import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { resolveEntryTop } from "../../../testing/imbued-entry.ts";
import {
  answerDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { waterBarrier } from "../../DOA/actions/water-barrier.ts";
import { simpleSlime } from "../allies/simple-slime.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { cosmicFocus } from "../../PTM/actions/cosmic-focus.ts";
import { astralShard } from "../../DTR/tokens/astral-shard.ts";
import { supernovaDivination } from "./supernova-divination.ts";
import { it, expect } from "vitest";

/** @covers qhBecpDUO9-a2 */
for (const bonus of [true, false])
  it(`adds a divination for Starcalling as well as either recollection, Arisanna=${bonus}`, () => {
    const { game, p, q, object } = cardScenario(supernovaDivination, {
      name: bonus ? "Arisanna" : "Other",
      zones: {
        field: [supernovaDivination, astralShard],
        "main-deck": [cosmicFocus, ...copies(6)],
      },
      opponent: { "main-deck": copies(6) },
    });
    const source = p.card(supernovaDivination),
      count = () => object(source).counters["named:divination"] ?? 0;
    p.activateAbility(astralShard, "eP07Xxscuq-a1");
    passEffectsStack(game);
    const top = p.zone("main-deck");
    answerDecision(game, "resolve-glimpse", {
      kind: "starcall",
      cardId: top[0]!.objectId,
      bottom: [top[1]!.objectId],
      reservePayment: [],
    });
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", false);
    passEffectsStack(game);
    expect(count()).toBe(bonus ? 1 : 0);
    advanceToMain(game, q.id);
    expect(count()).toBe(bonus ? 2 : 0);
    advanceToMain(game, p.id);
    expect(count()).toBe(bonus ? 3 : 0);
  });
it("sacrifices at ten, removes opposing abilities and deals unpreventable damage in the same resolution", () => {
  const { game, p, q, object, stat } = cardScenario(supernovaDivination, {
    name: "Arisanna",
    level: 2,
    life: 60,
    zones: { field: [supernovaDivination, giantTortoise], "main-deck": copies(10) },
    opponent: { field: [simpleSlime], "main-deck": [waterBarrier, ...copies(9)] },
  });
  const source = p.card(supernovaDivination),
    hero = p.zone("field")[0]!,
    foe = q.zone("field")[0]!,
    victim = q.card(simpleSlime);
  for (let n = 1; n < 10; n++) {
    advanceToMain(game, n % 2 ? q.id : p.id);
    expect(object(source).counters["named:divination"]).toBe(n);
    expect(object(foe).damage).toBe(0);
    expect(stat(foe, "level")).toBe(2);
  }
  advanceToPhase(game, p.id, "recollection");
  p.pass();
  q.activate(waterBarrier, {
    reservePayment: q
      .cards(woodlandSquirrels, { zone: "hand" })
      .slice(0, 3)
      .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
  });
  resolveEntryTop(game);
  resolveEntryTop(game);
  expect(object(source).zone).toBe("graveyard");
  expect(object(foe).damage).toBe(25);
  expect(object(hero).damage).toBe(0);
  expect(stat(foe, "level")).toBe(0);
  expect(stat(hero, "level")).toBe(2);
  expect(object(victim).zone).toBe("graveyard");
  expect(object(p.card(giantTortoise)).zone).toBe("field");
  expect(game.state.stack).toHaveLength(0);
  advanceToMain(game, q.id);
  expect(stat(foe, "level")).toBe(2);
});

it("cannot finish the sacrifice when the phantasia leaves during the tenth trigger", () => {
  const remove = entryConditionResponse("remove-phantasias", {
    kind: "destroy",
    subject: {
      kind: "each",
      collection: {
        zones: ["field"],
        player: "controller",
        filter: { kind: "type", oneOf: ["PHANTASIA"] },
      },
    },
  });
  const { game, p, q, object, stat } = cardScenario(supernovaDivination, {
    name: "Arisanna",
    level: 2,
    life: 60,
    zones: { field: [supernovaDivination], hand: [remove], "main-deck": copies(10) },
    opponent: { "main-deck": copies(10) },
  });
  const source = p.card(supernovaDivination),
    foe = q.zone("field")[0]!;
  for (let n = 1; n < 10; n++) advanceToMain(game, n % 2 ? q.id : p.id);
  expect(object(source).counters["named:divination"]).toBe(9);
  advanceToPhase(game, p.id, "recollection");
  p.activate(remove, { reservePayment: [] });
  resolveEntryTop(game);
  expect(object(source).zone).toBe("graveyard");
  passEffectsStack(game);
  expect(object(foe).damage).toBe(0);
  expect(stat(foe, "level")).toBe(2);
  expect(object(source).counters["named:divination"] ?? 0).toBe(0);
});
