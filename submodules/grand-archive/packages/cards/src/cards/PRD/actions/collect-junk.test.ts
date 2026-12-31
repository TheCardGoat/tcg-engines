import { passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { portlyRaccoon } from "../../RDO/allies/portly-raccoon.ts";
import { collectJunk } from "./collect-junk.ts";
import { it, expect } from "vitest";

/** @covers g6sW55DOgR-a1 */
/** @covers g6sW55DOgR-a2 */
for (const n of [0, 1, 2, 3, 4])
  for (const side of ["own", "opposing", "neither"])
    it(`counts only controlled Raccoon allies and draws into memory, raccoons=${n}, graveyard=${side}`, () => {
      const { game, p, q, object, activateFor } = cardScenario(collectJunk, {
        reserve: 6,
        zones: {
          hand: [collectJunk],
          field: [...copies(n, portlyRaccoon), giantTortoise],
          graveyard: [portlyRaccoon],
          "main-deck": [giantTortoise],
        },
        opponent: { field: [portlyRaccoon], graveyard: [giantTortoise] },
      });
      const own = p.card(portlyRaccoon, { zone: "graveyard" }),
        other = q.card(giantTortoise),
        draw = p.card(giantTortoise, { zone: "main-deck" });
      activateFor(collectJunk, Math.max(0, 5 - 2 * n), {
        targets: {
          "target-card": side === "neither" ? [] : [(side === "own" ? own : other).objectId],
        },
      });
      passEffectsStack(game);
      expect(object(own).zone).toBe(side === "own" ? "banishment" : "graveyard");
      expect(object(other).zone).toBe(side === "opposing" ? "banishment" : "graveyard");
      expect(object(draw).zone).toBe("memory");
    });
