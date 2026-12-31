import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { maidenOfShimmeringAir } from "../../HVN/phantasias/maiden-of-shimmering-air.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { glimmerEssenceAmulet } from "./glimmer-essence-amulet.ts";
import { it, expect } from "vitest";

/** @covers dy4urpjbjm-a1 */
for (const mode of ["accept", "decline", "my turn", "their phantasia", "banish", "ordinary ally"])
  it(`can trade the Amulet for one card only when a friendly phantasia is destroyed off turn, ${mode}`, () => {
    const own = mode === "my turn";
    const kill = removeAllies(
      mode === "their phantasia" ? "opponent" : "controller",
      mode === "banish" ? "banish-object" : "destroy",
    );
    const { game, p, q, object } = cardScenario(glimmerEssenceAmulet, {
      firstPlayer: own ? "playerOne" : "playerTwo",
      zones: {
        field: [glimmerEssenceAmulet, mode === "ordinary ally" ? blitzMage : maidenOfShimmeringAir],
        hand: [kill],
        "main-deck": [giantTortoise],
      },
      opponent: { field: [maidenOfShimmeringAir] },
    });
    const source = p.card(glimmerEssenceAmulet);
    if (!own) q.pass();
    p.activate(kill);
    passEffectsStack(game);
    if (mode === "accept" || mode === "decline") {
      answerDecision(game, "resolve-optional-effect", mode === "accept");
      passEffectsStack(game);
    }
    expect(game.state.decision).toBeNull();
    expect(object(source).zone).toBe(mode === "accept" ? "banishment" : "field");
    expect(p.cards(giantTortoise, { zone: "hand" })).toHaveLength(Number(mode === "accept"));
  });
