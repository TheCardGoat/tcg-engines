import { entryConditionResponse } from "../../../testing/entry-condition-response.ts";
import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { palaceGuard } from "../../AMB/allies/palace-guard.ts";
import { babyGraySlime } from "../../PRD/allies/baby-gray-slime.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { guidedStarlight } from "./guided-starlight.ts";
import { proveOptionalAetherwingLoad } from "../../../testing/optional-aetherwing-load.ts";
import { proveElementAethercalling } from "../../../testing/element-aethercalling.ts";

/** @covers b0iz7wm7ow-a3 */
describe("guided-starlight — optional Aetherwing loading", () => {
  proveOptionalAetherwingLoad(guidedStarlight);
});

/** @covers b0iz7wm7ow-a1 */
describe("guided-starlight — Element Bonus Aethercalling", () =>
  proveElementAethercalling(guidedStarlight));

/** @covers b0iz7wm7ow-a2 */
for (const branch of ["pay", "decline", "intercept", "expired"])
  it(`the next champion attack ignores Taunt and Intercept unless an opponent pays three, ${branch}`, () => {
    const wake = entryConditionResponse("wake-my-hero", {
      kind: "wake",
      subject: { kind: "champion", player: "controller" },
    });
    const { p, q, game, object, pay } = cardScenario(guidedStarlight, {
      reserve: 2,
      zones: {
        field: [trainingSword, giantTortoise],
        hand: [guidedStarlight, wake],
        "main-deck": copies(4),
      },
      opponent: {
        field: [branch === "intercept" ? babyGraySlime : palaceGuard],
        hand: copies(4),
        "main-deck": copies(4),
      },
    });
    const hero = p.zone("field")[0]!,
      foe = q.zone("field")[0]!;
    const attack = () =>
      p.declareAttack(hero, foe, { weaponIds: [p.card(trainingSword).objectId] });
    if (branch !== "intercept") expect(attack).toThrow();
    p.activate(guidedStarlight, { reservePayment: pay(2) });
    passEffectsStack(game);
    expect(game.state.decision).toMatchObject({ kind: "resolve-effect-payment", playerId: q.id });
    answerDecision(
      game,
      "resolve-effect-payment",
      branch === "pay"
        ? {
            reservePayment: q
              .zone("hand")
              .slice(0, 3)
              .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
          }
        : false,
    );
    passEffectsStack(game);
    if (game.state.decision?.kind === "resolve-optional-effect") {
      answerDecision(game, "resolve-optional-effect", false);
      passEffectsStack(game);
    }
    if (branch === "expired") advanceToMain(game, p.id, game.state.turn.number);
    if (branch === "pay" || branch === "expired") {
      expect(attack).toThrow();
      expect(q.zone("memory")).toHaveLength(branch === "pay" ? 3 : 0);
      return;
    }
    if (branch === "decline") expect(() => p.declareAttack(p.card(giantTortoise), foe)).toThrow();
    attack();
    passEffectsStack(game);
    if (branch === "intercept") {
      answerDecision(game, "resolve-optional-effect", true);
      passEffectsStack(game);
    }
    expect(game.state.combat?.targetIds).toEqual([foe.objectId]);
    game.resolveCombatWithoutRetaliation();
    expect(object(foe).damage).toBe(1);
    if (branch === "decline") {
      p.activate(wake);
      passEffectsStack(game);
      expect(attack).toThrow();
    }
  });
