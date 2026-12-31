import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { channelingStone } from "../../DOA/items/channeling-stone.ts";
import { draughtOfStamina } from "../items/draught-of-stamina.ts";
import { tonicOfRemembrance } from "../../MRC/items/tonic-of-remembrance.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { stabilizingBladecore } from "../items/stabilizing-bladecore.ts";
import { aquatechShell } from "../items/aquatech-shell.ts";
import { thermalBreak } from "./thermal-break.ts";
import { it, expect } from "vitest";

/** @covers QJHpGP4kpe-a1 */
for (const mode of ["unit", "weapon", "unlinked"])
  it(`checks the destroyed item's former Link, ${mode}`, () => {
    const { game, p, q, object, pay } = cardScenario(thermalBreak, {
      reserve: 6,
      zones: {
        hand: [thermalBreak, aquatechShell, stabilizingBladecore],
        field: [trainingSword, giantTortoise, tonicOfRemembrance],
      },
      opponent: { field: [draughtOfStamina, channelingStone] },
    });
    const unit = p.card(giantTortoise),
      weapon = p.card(trainingSword),
      host = mode === "unit" ? unit : weapon;
    const target = p.card(
      mode === "unit"
        ? aquatechShell
        : mode === "weapon"
          ? stabilizingBladecore
          : tonicOfRemembrance,
    );
    if (mode !== "unlinked") {
      p.activate(target, {
        reservePayment: pay(3),
        targets: { "intrinsic-link-target": [host.objectId] },
      });
      passEffectsStack(game);
      expect(object(target).hostId).toBe(host.objectId);
    }
    const cast = (c: typeof unit) =>
      p.activate(thermalBreak, { targets: { "target-1": [c.objectId] }, reservePayment: pay(3) });
    for (const bad of [unit, q.card(draughtOfStamina), q.card(channelingStone)])
      expect(() => cast(bad)).toThrow();
    cast(target);
    expect(game.markedDamage(unit.objectId)).toBe(0);
    passEffectsStack(game);
    expect(object(target).zone).toBe("graveyard");
    expect(game.markedDamage(unit.objectId)).toBe(mode === "unit" ? 3 : 0);
    expect(object(weapon).zone).toBe("field");
    expect(object(p.zone("field")[0]!).damage).toBe(0);
  });
