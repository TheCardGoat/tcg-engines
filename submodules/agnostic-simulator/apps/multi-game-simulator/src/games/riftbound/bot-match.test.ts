import { describe, expect, it } from "vitest";
import {
  replayGame,
  effectiveMight,
  type GameConfig,
  type RecordedAction,
} from "@tcg/riftbound-engine";
import {
  advanceBotMatch,
  botEventLabel,
  createBotMatch,
  exportBotMatch,
  seekBotMatch,
  presentedBotFrame,
} from "./bot-match";
import { decideRiftboundBot } from "./practice";
import { projectRiftboundPractice } from "./practice-projection";
import { cardMight } from "./card-might";

describe("bot match inspection", () => {
  it.each([1, 17, 119])(
    "records a complete legal game and reproducible trace, seed %i",
    (seed) => {
      let match = createBotMatch(seed);
      const opening = JSON.stringify(match.session.state);
      while (!match.session.state.winner && match.session.revision < 2000) {
        const before = match.session;
        match = advanceBotMatch(match, decideRiftboundBot(before.state), before.revision);
        expect(presentedBotFrame(match).events).toEqual(
          match.session.state.events.slice(before.state.events.length),
        );
        for (const event of match.frames.at(-1)!.events)
          expect(botEventLabel(match.session.state, event)).toBeTruthy();
        const board = projectRiftboundPractice(match.session.state);
        for (const card of Object.values(board.cards)) {
          if (cardMight(card, board.cardDefinitions[card.cardId], board) === undefined) continue;
          expect(cardMight(card, board.cardDefinitions[card.cardId], board)).toBe(
            effectiveMight(match.session.state, match.session.state.cards[card.id]!),
          );
        }
      }
      expect(match.session.state.winner).toBeDefined();
      expect(match.session.state.events.some((event) => event.type === "conquer")).toBe(true);
      expect(JSON.stringify(match.frames[0]!.state)).toBe(opening);
      const trace: { config: GameConfig; actions: RecordedAction[]; result: string } = JSON.parse(
        exportBotMatch(match),
      );
      expect(replayGame(trace.config, trace.actions)).toEqual(match.session.state);
      expect(trace.result).toBe(match.session.state.winner);
      const review = seekBotMatch(match, 1);
      expect(review.session).toBe(match.session);
      expect(review.frames).toBe(match.frames);
      expect(() => advanceBotMatch(review, { type: "pass" }, match.session.revision)).toThrow(
        "latest",
      );
      expect(seekBotMatch(review, match.session.revision).session.state.winner).toBe(trace.result);
    },
    20000,
  );

  it("rejects invalid seeds, unavailable history and stale decisions without changing state", () => {
    for (const seed of [0, -1, NaN, Infinity, 1.5, 4294967296])
      expect(() => createBotMatch(seed)).toThrow("seed");
    const initial = createBotMatch(17);
    const action = decideRiftboundBot(initial.session.state);
    const next = advanceBotMatch(initial, action, 0);
    expect(() => advanceBotMatch(next, action, 0)).toThrow("changed");
    expect(() => seekBotMatch(next, 2)).toThrow("recording");
    expect(initial.session.revision).toBe(0);
    expect(next.session.revision).toBe(1);
  });

  it("changes the inspected hand without changing either bot's state", () => {
    const match = createBotMatch(17);
    for (const viewer of ["p1", "p2"] as const) {
      const other = viewer === "p1" ? "p2" : "p1";
      const board = projectRiftboundPractice(match.session.state, viewer);
      expect(board.runtimeProfile).toBe("automated-practice");
      for (const id of match.session.state.players[viewer].hand)
        expect(board.cards[id]?.face).toBe("up");
      for (const id of match.session.state.players[other].hand)
        expect(board.cards[id]).toBeUndefined();
      expect(board.runePools?.[viewer]?.energy).toBe(match.session.state.players[viewer].energy);
    }
    expect(match.session.revision).toBe(0);
  });
});
