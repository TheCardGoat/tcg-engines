import { answerDecision, advanceToMain, passEffectsStack } from "../../../testing/decisions.ts";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { trainingSword } from "../../AMB/weapons/training-sword.ts";
import { describe, it, expect } from "vitest";
import { theMajesticSpirit } from "../../FTC/allies/the-majestic-spirit.ts";
import { proveImbueKeyword } from "../../../testing/imbue-keyword.ts";
import { arielArchangelOfNatura } from "./ariel-archangel-of-natura.ts";

/** @covers FQKVzsMp3B-a1 */
describe("Ariel, Archangel of Natura — Imbue keyword", () => {
  proveImbueKeyword({
    card: arielArchangelOfNatura,
    cost: { kind: "reserve", amount: 3 },
    threshold: 3,
    requirement: "source-elements",
    donor: theMajesticSpirit,
  });
});

/** @covers FQKVzsMp3B-a2 */
for (const reveal of [false, true])
  for (const banish of [false, true])
    it(`preserves a card with Imbue and separately offers the material banishment, imbued=${reveal}, banish=${banish}`, () => {
      const { p, game, object, stat } = cardScenario(arielArchangelOfNatura, {
        zones: {
          hand: [arielArchangelOfNatura, ...copies(3, theMajesticSpirit)],
          "material-deck": [trainingSword],
          "main-deck": copies(6),
        },
        opponent: { "main-deck": copies(6) },
      });
      const top = p.zone("main-deck")[0]!,
        sword = p.card(trainingSword),
        ally = p.card(arielArchangelOfNatura);
      p.activate(ally, {
        reservePayment: p
          .cards(theMajesticSpirit)
          .map((c) => ({ kind: "card", cardId: c.objectId })),
        revealForImbue: reveal,
      });
      expect(game.state.stack.at(-1)?.activationStates.includes("imbued")).toBe(reveal);
      passEffectsStack(game);
      expect(object(top).zone).toBe(reveal ? "material-deck" : "main-deck");
      if (reveal) {
        expect(object(top).facing).toBe("face-up");
        expect(object(top).states.has("preserved")).toBe(true);
      }
      answerDecision(game, "resolve-optional-effect", banish);
      if (banish && reveal) {
        expect(() => answerDecision(game, "resolve-effect-choice", [ally.objectId])).toThrow();
        answerDecision(game, "resolve-effect-choice", [sword.objectId]);
      }
      passEffectsStack(game);
      expect(object(sword).zone).toBe(banish ? "banishment" : "material-deck");
      expect(stat(ally, "power")).toBe(banish ? 4 : 1);
      advanceToMain(game, p.id, game.state.turn.number);
      expect(stat(ally, "power")).toBe(1);
    });
