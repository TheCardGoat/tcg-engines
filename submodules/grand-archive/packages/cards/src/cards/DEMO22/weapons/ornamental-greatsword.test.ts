import { announceTrigger } from "../../../testing/announce-trigger.ts";
import { advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { ornamentalGreatsword } from "./ornamental-greatsword.ts";
import { it, expect } from "vitest";

/** @covers qyQLlDYBlr-a1 */
for (const branch of ["matching", "no class", "no ally"])
  it(`grants one power to the selected friendly ally only this turn, ${branch}`, () => {
    const { p, q, game, stat } = cardScenario(ornamentalGreatsword, {
      matching: branch !== "no class",
      phase: "materialize",
      zones: {
        "material-deck": [ornamentalGreatsword],
        field: branch === "no ally" ? [] : [giantTortoise, blitzMage],
        "main-deck": copies(4),
      },
      opponent: { field: [giantTortoise], "main-deck": copies(4) },
    });
    p.materialize(ornamentalGreatsword);
    passEffectsStack(game);
    if (branch === "matching") {
      announceTrigger(
        game,
        [p.card(giantTortoise)],
        [[p.zone("field")[0]!], [q.card(giantTortoise)], [p.card(ornamentalGreatsword)]],
      );
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(stat(q.card(giantTortoise), "power")).toBe(1);
    if (branch !== "no ally") {
      expect(stat(p.card(giantTortoise), "power")).toBe(branch === "matching" ? 2 : 1);
      expect(stat(p.card(blitzMage), "power")).toBe(3);
      advanceToMain(game, q.id);
      expect(stat(p.card(giantTortoise), "power")).toBe(1);
    }
  });
