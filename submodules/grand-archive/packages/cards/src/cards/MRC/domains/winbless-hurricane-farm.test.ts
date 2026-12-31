import {
  answerDecision,
  currentDecision,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { powercell } from "../tokens/powercell.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { winblessHurricaneFarm } from "./winbless-hurricane-farm.ts";
import { it, expect } from "vitest";

/** @covers 1dvdlhtiym-a1 */
for (const wind of [2, 3, 4])
  for (const accept of [true, false])
    it(`may reveal three Wind cards from memory for a Powercell, wind=${wind}, accept=${accept}`, () => {
      const { p, game, object } = cardScenario(winblessHurricaneFarm, {
        definitions: [powercell],
        firstPlayer: "playerTwo",
        zones: {
          field: [winblessHurricaneFarm],
          memory: [...copies(wind, galesMare), giantTortoise],
          "main-deck": copies(5),
        },
        opponent: { "main-deck": copies(3) },
      });
      const material = p.cards(galesMare, { zone: "memory" });
      advanceToPhase(game, p.id, "recollection");
      passEffectsStack(game);
      if (currentDecision(game)?.kind === "resolve-optional-effect") {
        answerDecision(game, "resolve-optional-effect", accept);
        if (accept && currentDecision(game)?.kind === "resolve-effect-choice") {
          const ids = material.map((c) => c.objectId);
          expect(() =>
            answerDecision(game, "resolve-effect-choice", [
              ...ids.slice(0, 2),
              p.card(giantTortoise).objectId,
            ]),
          ).toThrow();
          answerDecision(game, "resolve-effect-choice", ids.slice(0, 3));
        }
      }
      passEffectsStack(game);
      const success = accept && wind >= 3;
      expect(p.cards(powercell, { zone: "field" })).toHaveLength(Number(success));
      expect(
        game.state.eventHistory.filter(
          (event) => event.type === "card-revealed" && event.playerId === p.id,
        ),
      ).toHaveLength(success ? 3 : 0);
      for (const card of material) expect(object(card).zone).toBe("memory");
    });
