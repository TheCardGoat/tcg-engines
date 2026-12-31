import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { flamebreakChorus } from "../../FTC/actions/flamebreak-chorus.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { ordainedCharisma } from "./ordained-charisma.ts";
import { it, expect } from "vitest";

/** @covers 3iG6h4jAPl-a1 */
for (const branch of ["one", "two", "response", "own"])
  it(`checks current power, wakes the chosen ally and restores control after the turn, ${branch}`, () => {
    const { game, p, q, object, pay } = cardScenario(flamebreakChorus, {
      level: 2,
      reserve: 5,
      zones: {
        field: [giantTortoise],
        hand: [ordainedCharisma, flamebreakChorus],
        "main-deck": copies(6),
      },
      opponent: { field: [giantTortoise, grayWolf, blitzMage], "main-deck": copies(6) },
      firstPlayer: "playerTwo",
    });
    const owner = branch === "own" ? p : q,
      unit = owner.card(branch === "two" ? grayWolf : giantTortoise),
      hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    if (owner === q) {
      q.declareAttack(unit, hero);
      game.resolveCombatWithoutRetaliation();
    }
    advanceToMain(game, p.id);
    if (owner === p) {
      p.execute({ move: "declare-attack", attackerId: unit.objectId, targetIds: [foe.objectId] });
      game.resolveCombatWithoutRetaliation();
    }
    expect(object(unit).states.has("rested")).toBe(true);
    const targets = { "target-1": [unit.objectId] };
    for (const bad of [q.card(blitzMage), foe])
      expect(() =>
        p.activate(ordainedCharisma, {
          targets: { "target-1": [bad.objectId] },
          reservePayment: pay(3),
        }),
      ).toThrow();
    p.activate(ordainedCharisma, { targets, reservePayment: pay(3) });
    if (branch === "response") p.activate(flamebreakChorus, { targets, reservePayment: pay(2) });
    passEffectsStack(game);
    expect(object(unit).controllerId).toBe(branch === "response" ? q.id : p.id);
    expect(object(unit).states.has("rested")).toBe(branch === "response");
    if (branch !== "response") {
      p.execute({ move: "declare-attack", attackerId: unit.objectId, targetIds: [foe.objectId] });
      game.resolveCombatWithoutRetaliation();
    }
    advanceToMain(game, q.id);
    expect(object(unit).controllerId).toBe(owner.id);
  });
