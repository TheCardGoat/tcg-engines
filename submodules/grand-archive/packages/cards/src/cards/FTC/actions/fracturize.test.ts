import { grandArchiveObjectCurrentCharacteristics } from "@tcg/grand-archive-engine/runtime";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { draughtOfStamina } from "../../PRD/items/draught-of-stamina.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { fracturize } from "./fracturize.ts";
import { it, expect } from "vitest";

/** @covers cpvn96659y-a1 */
for (const weapon of [true, false])
  it(`replaces original types and abilities until the object leaves but retains name and stats, weapon=${weapon}`, () => {
    const { game, p, q, object, stat, pay } = cardScenario(fracturize, {
      reserve: 2,
      zones: {
        field: [trainingSword, draughtOfStamina, giantTortoise],
        hand: [fracturize, whirlwindThreads],
        "main-deck": copies(3),
      },
      opponent: { "main-deck": copies(3) },
    });
    const chosen = p.card(weapon ? trainingSword : draughtOfStamina),
      ally = p.card(giantTortoise);
    const characteristics = () =>
      grandArchiveObjectCurrentCharacteristics(game.program, game.state, object(chosen));
    const initial = characteristics(),
      power = stat(chosen, "power");
    expect(() =>
      p.activate(fracturize, {
        targets: { "target-object": [ally.objectId] },
        reservePayment: pay(2),
      }),
    ).toThrow();
    p.activate(fracturize, {
      targets: { "target-object": [chosen.objectId] },
      reservePayment: pay(2),
    });
    passEffectsStack(game);
    for (const nextTurn of [false, true]) {
      if (nextTurn) advanceToMain(game, p.id, game.state.turn.number);
      const printed = characteristics();
      expect(printed.names).toEqual(initial.names);
      expect(stat(chosen, "power")).toBe(power);
      expect(printed.types).toEqual(["PHANTASIA"]);
      expect(printed.supertypes).toEqual([]);
      expect(printed.classes).toEqual(["CLERIC"]);
      expect([...printed.subtypes].sort()).toEqual(["CLERIC", "FRACTAL"]);
      expect(
        grandArchiveObjectActiveKeywords(game.program, game.state, object(chosen)).map(
          (k) => k.name,
        ),
      ).toEqual(["reservable"]);
      if (!weapon)
        expect(() =>
          p.activateAbility(chosen, "lpnvx7mnu1-a2", { targets: { "target-1": [ally.objectId] } }),
        ).toThrow();
    }
    p.activate(whirlwindThreads, {
      reservePayment: [{ kind: "reservable", objectId: chosen.objectId }],
    });
    passEffectsStack(game);
    expect(object(chosen).states.has("rested")).toBe(true);
    expect(q.zone("field")).toHaveLength(1);
  });
