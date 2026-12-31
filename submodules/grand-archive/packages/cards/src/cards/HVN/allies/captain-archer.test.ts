import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { galesMare } from "../../RDO/allies/gales-mare.ts";
import { roseEternalParagon } from "../../ALC/allies/rose-eternal-paragon.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { galewindScout } from "./galewind-scout.ts";
import { whirlwindThreads } from "../actions/whirlwind-threads.ts";
import { describe, it, expect } from "vitest";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { captainArcher } from "./captain-archer.ts";

/** @covers disqw3d0o5-a1 */
describe("Captain Archer — Imbue keyword", () => {
  proveImbueKeyword({
    card: captainArcher,
    cost: { kind: "reserve", amount: 4 },
    threshold: 4,
    requirement: "source-elements",
  });
});

/** @covers disqw3d0o5-a2 */
for (const branch of ["deploy", "decline", "no class", "not imbued"])
  it(`looks at six, deploys only a cheap Wind ally distant and orders all others, ${branch}`, () => {
    const { game, p, object } = cardScenario(captainArcher, {
      matching: branch !== "no class",
      zones: {
        hand: [captainArcher, ...copies(4, whirlwindThreads)],
        "main-deck": [
          galewindScout,
          blitzMage,
          roseEternalParagon,
          whirlwindThreads,
          galesMare,
          giantTortoise,
          galewindScout,
        ],
      },
    });
    const deck = p.zone("main-deck"),
      selected = deck[0]!;
    p.activate(captainArcher, {
      revealForImbue: branch !== "not imbued",
      reservePayment: p
        .cards(whirlwindThreads, { zone: "hand" })
        .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
    });
    passEffectsStack(game);
    const looked = game.state.eventHistory.flatMap((e) =>
      e.type === "cards-looked-at" ? e.objectIds : [],
    );
    if (branch === "deploy" || branch === "decline") {
      expect(looked).toEqual(deck.slice(0, 6).map((c) => c.objectId));
      answerDecision(game, "resolve-optional-effect", branch === "deploy");
      passEffectsStack(game);
      if (branch === "deploy") {
        for (const i of [1, 2, 3, 6])
          expect(() =>
            answerDecision(game, "resolve-effect-choice", [deck[i]!.objectId]),
          ).toThrow();
        answerDecision(game, "resolve-effect-choice", [selected.objectId]);
        passEffectsStack(game);
        expect(object(selected).zone).toBe("field");
        expect(object(selected).states.has("distant")).toBe(true);
      }
      const rest = deck.slice(branch === "deploy" ? 1 : 0, 6).reverse();
      expect(() =>
        answerDecision(
          game,
          "resolve-effect-choice",
          rest.slice(1).map((c) => c.objectId),
        ),
      ).toThrow();
      answerDecision(
        game,
        "resolve-effect-choice",
        rest.map((c) => c.objectId),
      );
      passEffectsStack(game);
      expect(p.zone("main-deck")).toEqual([deck[6]!, ...rest]);
    } else {
      expect(looked).toEqual([]);
      expect(p.zone("main-deck")).toEqual(deck);
    }
    expect(game.state.decision).toBeNull();
  });
