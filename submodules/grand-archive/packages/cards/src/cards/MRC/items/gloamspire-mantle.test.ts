import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { grandArchiveObjectActiveKeywords } from "@tcg/grand-archive-engine/testing";
import { cardScenario } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { siphoningFractal } from "../phantasias/siphoning-fractal.ts";
import { maidenOfShimmeringAir } from "../../HVN/phantasias/maiden-of-shimmering-air.ts";
import { ominousShadow } from "../../EVP/tokens/ominous-shadow.ts";
import { gloamspireMantle } from "./gloamspire-mantle.ts";
import { it, expect } from "vitest";

/** @covers fooz13xfpk-a2 */
it("grants Ambush only to friendly Umbra phantasia allies and lets one retaliate for its champion", () => {
  const { p, q, game, object } = cardScenario(gloamspireMantle, {
    firstPlayer: "playerTwo",
    zones: { field: [gloamspireMantle, ominousShadow, maidenOfShimmeringAir, siphoningFractal] },
    opponent: { field: [ominousShadow, giantTortoise] },
  });
  const shadow = p.card(ominousShadow),
    other = p.card(maidenOfShimmeringAir),
    foe = q.card(giantTortoise);
  const hasAmbush = (ref: typeof shadow) =>
    grandArchiveObjectActiveKeywords(game.program, game.state, object(ref)).some(
      (k) => k.name === "ambush",
    );
  expect([shadow, other, p.card(siphoningFractal), q.card(ominousShadow)].map(hasAmbush)).toEqual([
    true,
    false,
    false,
    false,
  ]);
  q.declareAttack(foe, p.zone("field")[0]!);
  for (let step = 0; game.state.combat && step < 32; step++) {
    const wait = game.waitState();
    if (game.state.decision?.kind === "choose-retaliators") {
      expect(() => answerDecision(game, "choose-retaliators", [other.objectId])).toThrow();
      answerDecision(game, "choose-retaliators", [shadow.objectId]);
    } else if (wait.kind === "opportunity") game.player(wait.playerId).pass();
    else throw new Error("Missing retaliation opportunity");
  }
  expect(game.markedDamage(foe.objectId)).toBe(1);
  expect(game.state.combat).toBeNull();
});

/** @covers fooz13xfpk-a1 */
for (const branch of ["pay", "decline", "other"])
  it(`offers Tristan a three-reserve payment for one Ominous Shadow, ${branch}`, () => {
    const { game, p, pay, object } = cardScenario(gloamspireMantle, {
      name: branch === "other" ? "Rai" : "Tristan",
      reserve: 4,
      phase: "materialize",
      zones: { "material-deck": [gloamspireMantle] },
      definitions: [ominousShadow],
    });
    p.materialize(gloamspireMantle);
    passEffectsStack(game);
    if (branch !== "other") answerDecision(game, "resolve-optional-effect", branch === "pay");
    if (branch === "pay") {
      for (const n of [2, 4])
        expect(() =>
          answerDecision(game, "resolve-effect-payment", { reservePayment: pay(n) }),
        ).toThrow();
      answerDecision(game, "resolve-effect-payment", { reservePayment: pay(3) });
    }
    passEffectsStack(game);
    expect(p.zone("memory")).toHaveLength(branch === "pay" ? 3 : 0);
    const tokens = p.cards(ominousShadow, { zone: "field" });
    expect(tokens).toHaveLength(branch === "pay" ? 1 : 0);
    if (branch === "pay") expect(object(tokens[0]!).isToken).toBe(true);
  });
