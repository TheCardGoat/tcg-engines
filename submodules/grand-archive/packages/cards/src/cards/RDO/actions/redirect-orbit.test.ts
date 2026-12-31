import { answerDecision, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies, resumeScenario } from "../../../testing/card-scenario.ts";
import { grayWolf } from "../../DOA/allies/gray-wolf.ts";
import { blueSlime } from "../../DOA/allies/blue-slime.ts";
import { blitzMage } from "../../DOA/allies/blitz-mage.ts";
import { giantTortoise } from "../../DOA/allies/giant-tortoise.ts";
import { redirectOrbit } from "./redirect-orbit.ts";
import { it, expect } from "vitest";

/** @covers Tst4WbM6O8-a1 */
for (const mode of ["none", "hand", "memory", "mix", "all"])
  it(`shuffles the exact chosen group and draws the same number into memory, ${mode}`, () => {
    const { game, p, q, pay } = cardScenario(redirectOrbit, {
      reserve: 2,
      randomSeed: 406,
      zones: {
        hand: [redirectOrbit, giantTortoise, blitzMage],
        memory: [blueSlime, grayWolf],
        "main-deck": copies(6),
      },
      opponent: { hand: [blitzMage] },
    });
    const deck = p.zone("main-deck");
    p.activate(redirectOrbit, { reservePayment: pay(2) });
    passEffectsStack(game);
    const hand = p.zone("hand"),
      memory = p.zone("memory"),
      all = [...hand, ...memory];
    const chosen =
      mode === "none"
        ? []
        : mode === "hand"
          ? hand
          : mode === "memory"
            ? memory
            : mode === "all"
              ? all
              : [hand[0]!, memory[0]!];
    for (const invalid of [[q.card(blitzMage)], [deck[0]!], [hand[0]!, hand[0]!]])
      expect(() =>
        answerDecision(
          game,
          "resolve-effect-choice",
          invalid.map((r) => r.objectId),
        ),
      ).toThrow();
    const restored = resumeScenario(game);
    for (const current of [game, restored.game]) {
      answerDecision(
        current,
        "resolve-effect-choice",
        chosen.map((r) => r.objectId),
      );
      passEffectsStack(current);
      const actor = current.player(p.id);
      const shuffled = current.state.eventHistory.findLast(
        (e) => e.type === "zone-reordered" && e.zone === "main-deck" && e.playerId === p.id,
      );
      if (shuffled?.type !== "zone-reordered") throw new Error("Missing deck shuffle");
      expect([...shuffled.objectIds].sort()).toEqual(
        [...deck, ...chosen].map((r) => r.objectId).sort(),
      );
      expect(actor.zone("main-deck").map((r) => r.objectId)).toEqual(
        shuffled.objectIds.slice(chosen.length),
      );
      expect(actor.zone("hand")).toEqual(hand.filter((r) => !chosen.includes(r)));
      expect(
        actor
          .zone("memory")
          .map((r) => r.objectId)
          .sort(),
      ).toEqual(
        [
          ...memory.filter((r) => !chosen.includes(r)).map((r) => r.objectId),
          ...shuffled.objectIds.slice(0, chosen.length),
        ].sort(),
      );
    }
    expect(p.zone("main-deck")).toEqual(restored.p.zone("main-deck"));
    expect(game.state.random).toEqual(restored.game.state.random);
  });
