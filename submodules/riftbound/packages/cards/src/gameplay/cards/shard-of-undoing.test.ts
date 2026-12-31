import { describe, expect, it } from "vitest";

import { applyAction, suggestedActions } from "../../../../engine/src/index.ts";

import {
  shard,
  sprite,
  unit,
  small,
  kill,
  pulse,
  fading,
  setup,
  settle,
  play,
  end,
} from "../testing/beginning-death-excess.ts";

describe("Shard of Undoing", () => {
  it("chooses one simultaneous first death and triggers only once for the batch", () => {
    const recruit = "ogn-271-298";
    const game = setup(
      {
        hand: [pulse],
        board: [
          { cardId: shard },
          { cardId: sprite },
          { cardId: recruit, location: "battlefield:0" },
          { cardId: recruit, location: "battlefield:0" },
        ],
      },
      { board: [{ cardId: unit }, { cardId: small }] },
    );
    end(game);
    game.playerTwo.endTurn();
    play(game, pulse);
    const deaths = game.ids("p1", recruit);
    expect(game.state.prompt).toMatchObject({
      type: "triggerSubject",
      player: "p1",
      cards: deaths,
    });
    expect(game.state.players.p1.unitsDiedInBeginningThisTurn).toBe(2);
    game.playerOne.chooseCards([deaths[1]]);
    settle(game);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
    game.playerTwo.chooseCards([game.id("p2", small, "board")]);
    settle(game);
    expect(game.state.players.p1.unitsDiedInBeginningThisTurn).toBe(3);
    expect(game.ids("p2", unit, "board")).toHaveLength(1);
    expect(game.state.phase).toBe("main");
  });
  it("each copy independently observes the first death", () => {
    const game = setup(
      { board: [{ cardId: shard }, { cardId: shard }, { cardId: sprite }] },
      { board: [{ cardId: unit }, { cardId: small }] },
    );
    end(game);
    end(game);
    for (const card of [small, unit]) {
      expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
      game.playerTwo.chooseCards([game.id("p2", card, "board")]);
      settle(game);
    }
    expect(game.state.phase).toBe("main");
    expect(game.ids("p2", unit, "board")).toHaveLength(0);
    expect(game.ids("p2", small, "board")).toHaveLength(0);
  });
  it("a Shard dying before a Temporary unit no longer observes its death", () => {
    const game = setup(
      { hand: [fading], board: [{ cardId: shard }, { cardId: sprite }] },
      { board: [{ cardId: unit }] },
    );
    play(game, fading, [[game.id("p1", shard)]]);
    end(game);
    game.playerTwo.endTurn();
    expect(game.state.prompt?.type).toBe("orderTriggers");
    const triggers = game.state.triggers;
    const shardTrigger = triggers.find((t) => t.source.cardId === shard)!;
    const spriteTrigger = triggers.find((t) => t.source.cardId === sprite)!;
    game.playerOne.orderTriggers([spriteTrigger.id, shardTrigger.id]);
    settle(game);
    expect(game.state.cards[game.id("p1", shard)].zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p2", unit, "board")).toHaveLength(1);
  });
  it("lets the opponent choose exactly one unit for the first Beginning death only", () => {
    const game = setup(
      { board: [{ cardId: shard }, { cardId: sprite }, { cardId: sprite }] },
      { board: [{ cardId: unit }, { cardId: small }] },
    );
    end(game);
    end(game);
    const victim = game.id("p2", small),
      other = game.id("p2", unit, "board");
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2", min: 1, max: 1 });
    game.playerOne.expectFailure({ type: "chooseCards", cards: [victim] });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [] });
    const saved = JSON.parse(JSON.stringify(game.state));
    const action = { type: "chooseCards" as const, cards: [victim] };
    expect([...suggestedActions(saved, "p2")]).toContainEqual(action);
    const replay = applyAction(saved, "p2", action);
    game.act("p2", action);
    expect(JSON.parse(JSON.stringify(replay))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    settle(game);
    expect(game.state.cards[victim].zone).toBe("trash");
    expect(game.state.cards[other].zone).toBe("board");
    expect(game.state.players.p1.unitsDiedInBeginningThisTurn).toBe(2);
    expect(game.state.prompt).toBeUndefined();
  });
  it("does not observe ordinary main-phase deaths", () => {
    const game = setup(
      { hand: [kill], board: [{ cardId: shard }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    play(game, kill, [[game.id("p1", unit, "board")]]);
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p2", unit, "board")).toHaveLength(1);
  });
  it("does not observe enemy Beginning deaths", () => {
    const game = setup(
      { board: [{ cardId: shard }] },
      { board: [{ cardId: sprite }, { cardId: unit }] },
    );
    end(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p2", unit, "board")).toHaveLength(1);
  });
  it("finishes if the opponent has no units", () => {
    const game = setup({ board: [{ cardId: shard }, { cardId: sprite }] });
    end(game);
    end(game);
    expect(game.state.phase).toBe("main");
    expect(game.state.prompt).toBeUndefined();
  });
  it("does not count a death replaced by Hourglass", () => {
    const game = setup(
      { board: [{ cardId: shard }, { cardId: sprite }, { cardId: "ogn-077-298" }] },
      { board: [{ cardId: unit }] },
    );
    end(game);
    end(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.ids("p2", unit, "board")).toHaveLength(1);
  });
});
