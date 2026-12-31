import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { naturesInsight } from "../../AMB/actions/natures-insight.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { rictusTiding } from "./rictus-tiding.ts";
import { it, expect } from "vitest";

/** @covers 4g7kufs4kg-a1 */
for (const total of [7, 8, 9, 0, 4])
  it(`moves both only for a total of eight and puts an unchosen card at the bottom, total=${total}`, () => {
    const cards =
      total === 0
        ? []
        : total === 4
          ? [giantTortoise]
          : [
              giantTortoise,
              total === 7 ? blitzMage : total === 8 ? giantTortoise : naturesInsight,
              ...copies(5),
            ];
    const { game, p, object, activateFor } = cardScenario(rictusTiding, {
      reserve: 3,
      zones: { hand: [rictusTiding], "main-deck": cards },
    });
    const deck = p.zone("main-deck"),
      shown = deck.slice(0, 2);
    activateFor(rictusTiding, 2);
    passEffectsStack(game);
    expect(
      game.state.eventHistory.flatMap((e) =>
        e.type === "card-revealed" && e.from === "main-deck" ? [e.objectId] : [],
      ),
    ).toEqual(shown.map((r) => r.objectId));
    const choice = shown.at(-1);
    if (choice && total !== 8) {
      for (const bad of [[], ...(deck[2] ? [shown, [deck[2]]] : [])])
        expect(() =>
          answerDecision(
            game,
            "resolve-effect-choice",
            bad.map((r) => r.objectId),
          ),
        ).toThrow();
      answerDecision(game, "resolve-effect-choice", [choice.objectId]);
    }
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    const bottom = shown.filter((r) => total !== 8 && r !== choice);
    expect(p.zone("main-deck")).toEqual([...deck.slice(2), ...bottom]);
    for (const ref of shown)
      expect(object(ref).zone).toBe(bottom.includes(ref) ? "main-deck" : "memory");
  });
