import { removeAllies } from "../../../testing/entry-condition-response.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { lifeEssenceAmulet } from "./life-essence-amulet.ts";
import { it, expect } from "vitest";

/** @covers 1XegCUjBnY-a1 */
for (const branch of ["accept", "decline", "own turn", "enemy ally", "banished"])
  it(`offers the Amulet only for a friendly ally death on the other turn, ${branch}`, () => {
    const kill = removeAllies(
      branch === "enemy ally" ? "opponent" : "controller",
      branch === "banished" ? "banish-object" : "destroy",
    );
    const { game, p, q, object } = cardScenario(lifeEssenceAmulet, {
      firstPlayer: branch === "own turn" ? "playerOne" : "playerTwo",
      zones: { field: [lifeEssenceAmulet, giantTortoise], hand: [kill], "main-deck": [blitzMage] },
      opponent: { field: [giantTortoise] },
    });
    const source = p.card(lifeEssenceAmulet),
      top = p.zone("main-deck")[0]!;
    if (branch !== "own turn") q.pass();
    p.activate(kill);
    passEffectsStack(game);
    if (branch === "accept" || branch === "decline")
      answerDecision(game, "resolve-optional-effect", branch === "accept");
    expect(object(source).zone).toBe(branch === "accept" ? "banishment" : "field");
    expect(object(top).zone).toBe(branch === "accept" ? "hand" : "main-deck");
    expect(currentDecision(game)).toBeUndefined();
  });
