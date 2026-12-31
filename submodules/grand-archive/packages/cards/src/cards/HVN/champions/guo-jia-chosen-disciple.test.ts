import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { fabledSapphireFatestone } from "../items/fabled-sapphire-fatestone.ts";
import { fabledRubyFatestone } from "../items/fabled-ruby-fatestone.ts";
import { fatestoneOfBalance } from "../items/fatestone-of-balance.ts";
import { fabledEmeraldFatestone } from "../items/fabled-emerald-fatestone.ts";
import { guoJiaChosenDisciple } from "./guo-jia-chosen-disciple.ts";
import { it, expect } from "vitest";

/** @covers j6dkdoxyqt-a1 */
for (const setup of ["held", "empty", "minimum", "tie"])
  it(`reveals the remaining material deck only without a Fatestone regalia and selects its cheapest match, ${setup}`, () => {
    const count = setup === "tie" ? 2 : 1,
      held = setup === "held",
      empty = setup === "empty";
    const { p, game, object } = cardScenario(guoJiaChosenDisciple, {
      phase: "materialize",
      zones: {
        field: [held ? fabledEmeraldFatestone : fatestoneOfBalance],
        memory: copies(1),
        "material-deck": [
          guoJiaChosenDisciple,
          trainingSword,
          ...(empty ? [] : [fabledSapphireFatestone, ...copies(count, fabledRubyFatestone)]),
        ],
      },
    });
    const searchable = p
      .zone("material-deck")
      .filter((c) => c.definitionId !== guoJiaChosenDisciple.canonicalId);
    const rubies = p.cards(fabledRubyFatestone),
      start = game.state.eventHistory.length;
    p.materialize(guoJiaChosenDisciple);
    passEffectsStack(game);
    const reveals = game.state.eventHistory
      .slice(start)
      .filter((e) => e.type === "card-revealed")
      .map((e) => e.objectId);
    expect(reveals.sort()).toEqual(held ? [] : searchable.map((c) => c.objectId).sort());
    const selected = held || empty ? undefined : rubies[count - 1];
    if (setup === "tie") {
      const before = game.state;
      for (const wrong of [p.card(trainingSword), p.card(fabledSapphireFatestone)])
        expect(() => answerDecision(game, "resolve-effect-choice", [wrong.objectId])).toThrow();
      expect(game.state).toEqual(before);
    }
    if (selected && game.state.decision) {
      answerDecision(game, "resolve-effect-choice", [selected.objectId]);
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    for (const card of searchable)
      expect(object(card).zone).toBe(
        card.objectId === selected?.objectId ? "field" : "material-deck",
      );
  });
