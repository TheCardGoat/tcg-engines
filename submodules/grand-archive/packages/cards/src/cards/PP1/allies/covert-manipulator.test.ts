import { answerDecision } from "../../../testing/decisions.ts";
import { pantheon } from "../../../testing/pantheon.ts";
import { covertManipulator } from "./covert-manipulator.ts";
import { it, expect } from "vitest";

/** @covers A1jfgrWpiN-a1 */
for (const matching of [true, false])
  for (const selected of [0, 1, 3])
    it(`looks at every opposing top card, draws for one and mills only the others, class=${matching}, chosen=${selected}`, () => {
      const { game, p, players, pay, pass, object, hasFavor } = pantheon(covertManipulator, {
        matching,
        reserve: 3,
        zones: { hand: [covertManipulator] },
        fourth: {},
      });
      const top = players.map((actor) => actor.zone("main-deck")[0]!);
      p.activate(covertManipulator, { reservePayment: pay(3) });
      pass();
      if (matching) {
        const seen = game.state.eventHistory.flatMap((event) =>
          event.type === "cards-looked-at" && event.playerId === p.id ? event.objectIds : [],
        );
        expect(seen.sort()).toEqual(
          top
            .slice(1)
            .map((card) => card.objectId)
            .sort(),
        );
        answerDecision(game, "resolve-optional-effect", selected !== 0);
        if (selected) {
          expect(() => answerDecision(game, "resolve-effect-choice", [p.id])).toThrow();
          answerDecision(game, "resolve-effect-choice", [players[selected]!.id]);
        }
        pass();
      }
      expect(game.state.decision).toBeNull();
      for (const [index, card] of top.entries()) {
        expect(object(card).zone).toBe(
          !matching || !selected || !index
            ? "main-deck"
            : selected === index
              ? "hand"
              : "graveyard",
        );
      }
      expect(hasFavor()).toBe(matching && selected !== 0);
    });
