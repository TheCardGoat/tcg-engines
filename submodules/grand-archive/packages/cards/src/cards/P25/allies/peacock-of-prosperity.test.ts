import {
  createClassBonusTestChampion,
  enableAllTestElements,
  requireSingleFace,
} from "../../../testing/class-bonus-test-champion.ts";
import { answerDecision, currentDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { lumenBorealis } from "../../HVN/phantasias/lumen-borealis.ts";
import { peacockOfProsperity } from "./peacock-of-prosperity.ts";
import { it, expect } from "vitest";

/** @covers cl1mvb9q96-a1 */
for (const branch of ["same", "another", "off-class", "other element", "decline", "different card"])
  it(`requires both bonuses on reveal, then permits any Peacock in our memory, ${branch}`, () => {
    const base = createClassBonusTestChampion(
      peacockOfProsperity,
      branch !== "off-class",
      "activation-discount",
    );
    const champion = enableAllTestElements(
      branch !== "other element"
        ? base
        : {
            ...base,
            layout: {
              kind: "single-faced",
              face: { ...requireSingleFace(base), elements: ["NORM"] },
            },
          },
    );
    const { game, p, q, object, pay } = cardScenario(peacockOfProsperity, {
      champion,
      reserve: 3,
      zones: {
        hand: [lumenBorealis],
        memory: [peacockOfProsperity, peacockOfProsperity, blitzMage],
        "main-deck": copies(5),
      },
      opponent: { memory: [peacockOfProsperity] },
    });
    const [first, second] = p.cards(peacockOfProsperity),
      top = p.zone("main-deck")[0]!,
      other = p.card(blitzMage);
    if (!first || !second) throw new Error("Missing Peacocks");
    p.activate(lumenBorealis, { reservePayment: pay(3) });
    passEffectsStack(game);
    answerDecision(game, "resolve-optional-effect", true);
    const shown = branch === "different card" ? other : first;
    answerDecision(game, "resolve-effect-choice", [shown.objectId]);
    passEffectsStack(game);
    expect(
      game.state.eventHistory.filter((e) => e.type === "card-revealed" && e.from === "memory"),
    ).toMatchObject([{ objectId: shown.objectId }]);
    const take = branch === "same" || branch === "another";
    if (take || branch === "decline") answerDecision(game, "resolve-optional-effect", take);
    if (take) {
      for (const bad of [q.card(peacockOfProsperity), other])
        expect(() => answerDecision(game, "resolve-effect-choice", [bad.objectId])).toThrow();
      answerDecision(game, "resolve-effect-choice", [
        (branch === "same" ? first : second).objectId,
      ]);
    }
    passEffectsStack(game);
    expect(currentDecision(game)).toBeFalsy();
    expect(object(first).zone).toBe(branch === "same" ? "field" : "memory");
    expect(object(second).zone).toBe(branch === "another" ? "field" : "memory");
    expect(object(top).zone).toBe(take ? "memory" : "main-deck");
    expect(object(q.card(peacockOfProsperity)).zone).toBe("memory");
  });
