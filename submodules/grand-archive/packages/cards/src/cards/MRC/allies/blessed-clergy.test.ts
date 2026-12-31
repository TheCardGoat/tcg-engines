import { playImbueEntry } from "../../../testing/imbued-entry.ts";
import {
  answerDecision,
  advanceToMain,
  advanceToPhase,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { copies } from "../../../testing/card-scenario.ts";
import { collapsingTrap } from "../actions/collapsing-trap.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { whirlwindThreads } from "../../HVN/actions/whirlwind-threads.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { blessedClergy } from "./blessed-clergy.ts";

/** @covers a3pmmloejo-a1 */
describe("Blessed Clergy — Imbue keyword", () => {
  proveImbueKeyword({
    card: blessedClergy,
    cost: { kind: "reserve", amount: 2 },
    threshold: 2,
    requirement: "source-elements",
  });
});

/** @covers a3pmmloejo-a2 */
for (const branch of ["two actions", "materialize", "no class", "not imbued", "other target"])
  it(`counts materialization with activations only on the chosen player's next turn, ${branch}`, () => {
    const { game, p, q, object } = playImbueEntry(
      blessedClergy,
      whirlwindThreads,
      2,
      2,
      branch !== "not imbued",
      {
        matching: branch !== "no class",
        zones: { "main-deck": copies(5) },
        opponent: {
          hand: copies(5, collapsingTrap),
          "main-deck": copies(4),
          "material-deck": [trainingSword],
        },
      },
    );
    if (branch !== "no class") {
      expect(() =>
        answerDecision(game, "announce-triggered-ability", {
          targets: { "target-player": [p.card(blessedClergy).objectId] },
        }),
      ).toThrow();
      answerDecision(game, "announce-triggered-ability", {
        targets: { "target-player": [branch === "other target" ? p.id : q.id] },
      });
      passEffectsStack(game);
    }
    if (branch === "materialize") {
      advanceToPhase(game, q.id, "materialize");
      q.materialize(trainingSword);
      passEffectsStack(game);
      expect(object(q.card(trainingSword)).zone).toBe("field");
    }
    advanceToMain(game, q.id);
    const play = () => q.activate(q.cards(collapsingTrap, { zone: "hand" })[0]!);
    for (let i = 0; i < (branch === "materialize" ? 1 : 2); i++) {
      play();
      passEffectsStack(game);
    }
    if (branch === "two actions" || branch === "materialize") {
      const before = game.state;
      expect(play).toThrow(/play limit/iu);
      expect(game.state).toEqual(before);
      advanceToMain(game, q.id, game.state.turn.number);
    }
    play();
    passEffectsStack(game);
    expect(q.cards(collapsingTrap, { zone: "graveyard" })).toHaveLength(
      branch === "materialize" ? 2 : 3,
    );
  });
