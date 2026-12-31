import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { oceansBlessing } from "../../FTC/phantasias/oceans-blessing.ts";
import { aquatechShell } from "../items/aquatech-shell.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { veltechArmiger } from "./veltech-armiger.ts";
import { proveRangedAlly } from "../../../testing/ranged-ally.ts";

/** @covers 5v9mCHv2qG-a1 */
describe("VelTech Armiger Ranged", () => {
  proveRangedAlly({ card: veltechArmiger, power: 1, ranged: 3, classBonus: false });
});

/** @covers 5v9mCHv2qG-a2 */
for (const matching of [true, false])
  for (const kind of ["VelTech", "other", "wrong host"])
    it(`becomes distant only when receiving a VelTech Link with Class Bonus, ${kind}, matching=${matching}`, () => {
      const { game, p, q, object, pay } = cardScenario(veltechArmiger, {
        matching,
        reserve: 3,
        zones: { field: [veltechArmiger, giantTortoise], hand: [aquatechShell, oceansBlessing] },
        opponent: { "main-deck": copies(2) },
      });
      const host = p.card(veltechArmiger),
        target = kind === "wrong host" ? p.card(giantTortoise) : host;
      const item = p.card(kind === "other" ? oceansBlessing : aquatechShell);
      p.activate(item, {
        targets: { "intrinsic-link-target": [target.objectId] },
        reservePayment: pay(kind === "other" ? 2 : 3),
      });
      expect(object(host).states.has("distant")).toBe(false);
      passEffectsStack(game);
      expect(object(item).hostId).toBe(target.objectId);
      expect(object(host).states.has("distant")).toBe(matching && kind === "VelTech");
      p.declareAttack(host, q.zone("field")[0]!);
      game.resolveCombatWithoutRetaliation();
      expect(object(q.zone("field")[0]!).damage).toBe(matching && kind === "VelTech" ? 4 : 1);
      advanceToMain(game, q.id);
      expect(object(host).states.has("distant")).toBe(false);
    });
