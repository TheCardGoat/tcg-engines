import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { describe, it, expect } from "vitest";
import { jianyeDawnsKeep } from "./jianye-dawns-keep.ts";
import { proveKindle } from "../../../testing/kindle.ts";

/** @covers 4ms1r3hjxp-a1 */
describe("Jianye, Dawn's Keep — Kindle", () => {
  proveKindle(jianyeDawnsKeep, 6);
});

/** @covers 4ms1r3hjxp-a2 */
for (const influence of [5, 6, 7])
  for (const kind of ["Fire", "Water", "opposing", "no class"])
    it(`grants a draw to a friendly Fire ally at six or less influence, ${kind}, influence=${influence}`, () => {
      const kill = removeAllies(kind === "opposing" ? "opponent" : "controller");
      const { game, p, q, object } = cardScenario(jianyeDawnsKeep, {
        matching: kind !== "no class",
        zones: {
          field: [jianyeDawnsKeep, kind === "Water" ? giantTortoise : blitzMage],
          hand: [kill, ...copies(influence - 2)],
          memory: copies(2),
          "main-deck": [grayWolf],
        },
        opponent: { field: [blitzMage], "main-deck": [giantTortoise] },
      });
      const top = p.zone("main-deck")[0]!,
        other = q.zone("main-deck")[0]!;
      p.activate(kill);
      expect(p.zone("hand").length + p.zone("memory").length).toBe(influence);
      passEffectsStack(game);
      expect(object(top).zone).toBe(kind === "Fire" && influence <= 6 ? "hand" : "main-deck");
      expect(object(other).zone).toBe("main-deck");
    });
