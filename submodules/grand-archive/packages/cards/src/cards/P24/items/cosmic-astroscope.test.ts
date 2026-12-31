import { expect, it } from "vitest";
import { GrandArchiveTestEngine } from "@tcg/grand-archive-engine/testing";
import { cardScenario, copies } from "../../../testing/card-scenario.ts";
import { createClassBonusTestChampion } from "../../../testing/class-bonus-test-champion.ts";
import {
  advanceToMain,
  answerDecision,
  currentDecision,
  passEffectsStack,
} from "../../../testing/decisions.ts";
import { reorderGlimpse } from "../../../testing/glimpse-play.ts";
import { arrangeGlimpse, glimpseDeck } from "../../../testing/glimpse-resolution.ts";
import { restoreImbuedEntry } from "../../../testing/imbued-entry.ts";
import { strategicPlanning } from "../../DOA/actions/strategic-planning.ts";
import { woodlandSquirrels } from "../../DOA/allies/woodland-squirrels.ts";
import { cosmicAstroscope } from "./cosmic-astroscope.ts";

/** @covers qj5bbae3z4-a1 */
/** @covers qj5bbae3z4-a2 */
for (const matching of [true, false])
  for (const apply of [true, false])
    it(`offers the controller the class replacement for the opponent's glimpse, matching=${matching}, apply=${apply}`, () => {
      const { game, p, q, object } = cardScenario(cosmicAstroscope, {
        matching,
        firstPlayer: "playerTwo",
        zones: { field: [cosmicAstroscope], "main-deck": copies(6) },
        opponent: { hand: [strategicPlanning, ...copies(2)], "main-deck": copies(6) },
      });
      const source = p.card(cosmicAstroscope);
      q.activate(strategicPlanning, {
        reservePayment: q
          .zone("hand")
          .slice(1)
          .map((c) => ({ kind: "card" as const, cardId: c.objectId })),
      });
      passEffectsStack(game);
      if (matching) {
        expect(currentDecision(game)).toMatchObject({
          kind: "choose-replacement",
          playerId: p.id,
          mode: "optional",
        });
        answerDecision(game, "choose-replacement", apply);
        passEffectsStack(game);
      }
      const opponentDeck = reorderGlimpse(game, q.id, matching && apply ? 3 : 2);
      expect(q.zone("main-deck")).toEqual(opponentDeck);
      expect(object(q.zone("field")[0]!).counters.preparation).toBe(1);
      advanceToMain(game, p.id);
      p.activateAbility(source, "qj5bbae3z4-a2");
      expect(object(source).states.has("rested")).toBe(true);
      expect(() => p.activateAbility(source, "qj5bbae3z4-a2")).toThrow();
      passEffectsStack(game);
      const deck = reorderGlimpse(game, p.id, 3);
      expect(p.zone("main-deck")).toEqual(deck);
    });

for (const size of [0, 1, 6])
  for (const top of [0, 1, 3]) {
    it(`rests to glimpse three with deck size ${size}, returning ${top} on top`, () => {
      const champion = createClassBonusTestChampion(cosmicAstroscope, true, "activation-discount");
      let game = GrandArchiveTestEngine.startFixture({
        playerOne: {
          champion,
          zones: { field: [cosmicAstroscope], "main-deck": glimpseDeck(size) },
        },
        playerTwo: { champion, zones: { "main-deck": glimpseDeck() } },
      });
      const p = game.player("player-one"),
        other = game.player("player-two").zone("main-deck");
      const source = p.card(cosmicAstroscope);
      p.activateAbility(source, "qj5bbae3z4-a2");
      expect(game.state.objects[source.objectId]!.states.has("rested")).toBe(true);
      expect(() => p.activateAbility(source, "qj5bbae3z4-a2")).toThrow();
      passEffectsStack(game);
      game = restoreImbuedEntry(game);
      const expected = arrangeGlimpse(game, p.id, 3, top);
      passEffectsStack(game);
      expect(game.player(p.id).zone("main-deck")).toEqual(expected);
      expect(game.player("player-two").zone("main-deck")).toEqual(other);
      expect(game.state.stack).toHaveLength(0);
    });
  }

for (const classBonus of [false, true])
  for (const accept of classBonus ? [false, true] : [false]) {
    it(`only its controller can replace an opponent's glimpse, Class Bonus=${classBonus} accept=${accept}`, () => {
      const champion = createClassBonusTestChampion(
        cosmicAstroscope,
        classBonus,
        "activation-discount",
      );
      const opponent = createClassBonusTestChampion(strategicPlanning, true, "activation-discount");
      let game = GrandArchiveTestEngine.startFixture({
        firstPlayer: "playerTwo",
        playerOne: { champion, zones: { field: [cosmicAstroscope], "main-deck": glimpseDeck() } },
        playerTwo: {
          champion: opponent,
          zones: {
            hand: [strategicPlanning, woodlandSquirrels, woodlandSquirrels],
            "main-deck": glimpseDeck(),
          },
        },
      });
      const p = game.player("player-one"),
        q = game.player("player-two");
      const own = p.zone("main-deck"),
        hero = q.card(opponent);
      q.activate(strategicPlanning, {
        reservePayment: q
          .cards(woodlandSquirrels, { zone: "hand" })
          .map((c) => ({ kind: "card", cardId: c.objectId })),
      });
      passEffectsStack(game);
      if (classBonus) {
        expect(game.state.decision).toMatchObject({ kind: "choose-replacement", playerId: p.id });
        game = restoreImbuedEntry(game);
        answerDecision(game, "choose-replacement", accept);
        passEffectsStack(game);
      }
      const expected = arrangeGlimpse(game, q.id, accept ? 3 : 2, 2);
      passEffectsStack(game);
      expect(game.player(q.id).zone("main-deck")).toEqual(expected);
      expect(game.player(p.id).zone("main-deck")).toEqual(own);
      expect(game.state.objects[hero.objectId]!.counters.preparation).toBe(1);
    });
  }
