import { transferObjects } from "../../../testing/entry-condition-response.ts";
import { reduceToAsh } from "../../P24/actions/reduce-to-ash.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { beseechedFatestone } from "../../HVN/items/beseeched-fatestone.ts";
import { prismaticPerseverance } from "../../AMB/items/prismatic-perseverance.ts";
import { votiveRuneblade } from "../../DTR/weapons/votive-runeblade.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { draughtOfStamina } from "../../PRD/items/draught-of-stamina.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { idleFatestone } from "../../HVN/items/idle-fatestone.ts";
import { lavaplumeFatestone } from "../items/lavaplume-fatestone.ts";
import { shatterTheBrittle } from "./shatter-the-brittle.ts";
import { it, expect } from "vitest";

/** @covers tdz5of8zuz-a1 */
for (const kind of ["absent", "Fatestone", "Fatebound"])
  it(`checks only friendly objects before permitting destruction, ${kind}`, () => {
    const { p, q, game, pay, object } = cardScenario(shatterTheBrittle, {
      name: "Guo Jia",
      reserve: 6,
      zones: { field: kind === "absent" ? [] : [lavaplumeFatestone], hand: [shatterTheBrittle] },
      opponent: { field: [idleFatestone], "main-deck": copies(3) },
    });
    if (kind === "Fatebound") {
      p.activateAbility(lavaplumeFatestone, "0w5xyjuczy-a3", { reservePayment: pay(4) });
      passEffectsStack(game);
    }
    const target = q.card(idleFatestone),
      top = q.zone("main-deck")[0]!;
    const cast = () =>
      p.activate(shatterTheBrittle, {
        reservePayment: pay(2),
        targets: { "target-1": [target.objectId] },
      });
    if (kind === "absent") {
      const before = game.state;
      expect(cast).toThrow();
      expect(game.state).toEqual(before);
    } else {
      cast();
      passEffectsStack(game);
      expect(object(target).zone).toBe("graveyard");
      expect(object(top).zone).toBe("memory");
    }
  });

/** @covers tdz5of8zuz-a2 */
for (const mode of ["weapon", "own item", "missing"])
  it(`draws for the destroyed object's controller only on success, ${mode}`, () => {
    const { game, p, q, object, pay } = cardScenario(shatterTheBrittle, {
      reserve: 5,
      zones: {
        field: [idleFatestone, draughtOfStamina],
        hand: [shatterTheBrittle, reduceToAsh],
        "main-deck": [giantTortoise],
      },
      opponent: {
        field: [
          votiveRuneblade,
          prismaticPerseverance,
          beseechedFatestone,
          blitzMage,
          trainingSword,
        ],
        "main-deck": [giantTortoise],
      },
    });
    const own = p.card(draughtOfStamina),
      weapon = q.card(votiveRuneblade),
      missing = q.card(trainingSword),
      target = mode === "weapon" ? weapon : mode === "own item" ? own : missing;
    const cast = (c: typeof own) =>
      p.activate(shatterTheBrittle, {
        targets: { "target-1": [c.objectId] },
        reservePayment: pay(2),
      });
    const before = game.state;
    for (const bad of [
      q.card(prismaticPerseverance),
      q.card(beseechedFatestone),
      q.card(blitzMage),
    ])
      expect(() => cast(bad)).toThrow();
    expect(game.state).toEqual(before);
    const drawP = p.zone("main-deck")[0]!,
      drawQ = q.zone("main-deck")[0]!;
    cast(target);
    expect(object(target).zone).toBe("field");
    if (mode === "missing")
      p.activate(reduceToAsh, {
        reservePayment: pay(3),
        targets: { "target-1": [missing.objectId] },
      });
    passEffectsStack(game);
    expect(object(target).zone).toBe(mode === "own item" ? "graveyard" : "banishment");
    expect(object(drawP).zone).toBe(mode === "own item" ? "memory" : "main-deck");
    expect(object(drawQ).zone).toBe(mode === "weapon" ? "memory" : "main-deck");
  });

it("uses the last controller even if a borrowed Regalia weapon goes to banishment", () => {
  const borrow = transferObjects("WEAPON");
  const { game, p, q, pay, object } = cardScenario(shatterTheBrittle, {
    reserve: 2,
    zones: { field: [idleFatestone], hand: [borrow, shatterTheBrittle], "main-deck": copies(2) },
    opponent: { field: [votiveRuneblade], "main-deck": copies(2) },
  });
  const target = q.card(votiveRuneblade),
    top = p.zone("main-deck")[0]!;
  p.activate(borrow);
  passEffectsStack(game);
  expect(object(target).controllerId).toBe(p.id);
  p.activate(shatterTheBrittle, {
    reservePayment: pay(2),
    targets: { "target-1": [target.objectId] },
  });
  passEffectsStack(game);
  expect(object(target).zone).toBe("banishment");
  expect(object(top).zone).toBe("memory");
  expect(q.zone("memory")).toHaveLength(0);
});
