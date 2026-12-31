import { herbs, gatheredHerbs } from "../../../testing/gather.ts";
import { advanceToPhase, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { waterveilApostle } from "./waterveil-apostle.ts";
import { it, expect } from "vitest";

/** @covers tiymuyv3fp-a1 */
for (const amount of [3, 4, 5])
  for (const matching of [true, false])
    it(`counts memory before recollection for Gather, memory=${amount}, matching=${matching}`, () => {
      const { game, p } = cardScenario(waterveilApostle, {
        matching,
        firstPlayer: "playerTwo",
        definitions: herbs,
        zones: { field: [waterveilApostle], memory: copies(amount), "main-deck": copies(5) },
        opponent: { "main-deck": copies(5) },
      });
      advanceToPhase(game, p.id, "recollection");
      expect(p.zone("memory")).toHaveLength(amount);
      passEffectsStack(game);
      gatheredHerbs(game, Number(matching && amount >= 4));
    });
