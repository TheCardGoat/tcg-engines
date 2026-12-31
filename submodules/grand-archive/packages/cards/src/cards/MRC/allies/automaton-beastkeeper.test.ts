import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { lavasoulTiger } from "../../AMB/allies/lavasoul-tiger.ts";
import { automatonBeastkeeper } from "./automaton-beastkeeper.ts";
import { it, expect } from "vitest";

/** @covers i5jnsl7ddc-a1 */
for (const branch of ["accept", "decline", "empty", "off-class"])
  it(`may return one Beast ally card from the controller's graveyard to memory, ${branch}`, () => {
    const { game, p, q, activateFor, object } = cardScenario(automatonBeastkeeper, {
      matching: branch !== "off-class",
      reserve: 5,
      zones: {
        hand: [automatonBeastkeeper],
        graveyard:
          branch === "empty" ? [giantTortoise] : [lavasoulTiger, lavasoulTiger, giantTortoise],
      },
      opponent: { graveyard: [lavasoulTiger] },
    });
    const beasts = p.cards(lavasoulTiger),
      foreign = q.card(lavasoulTiger);
    activateFor(automatonBeastkeeper, 4);
    passEffectsStack(game);
    if (branch === "accept" || branch === "decline")
      answerDecision(game, "resolve-optional-effect", branch === "accept");
    if (branch === "accept") {
      for (const bad of [
        [],
        [foreign.objectId],
        [p.card(giantTortoise).objectId],
        beasts.map((c) => c.objectId),
      ])
        expect(() => answerDecision(game, "resolve-effect-choice", bad)).toThrow();
      answerDecision(game, "resolve-effect-choice", [beasts[1]!.objectId]);
    }
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(p.zone("memory")).toHaveLength(branch === "accept" ? 5 : 4);
    for (const [index, ref] of beasts.entries())
      expect(object(ref).zone).toBe(index === 1 && branch === "accept" ? "memory" : "graveyard");
    expect(object(foreign).zone).toBe("graveyard");
  });
