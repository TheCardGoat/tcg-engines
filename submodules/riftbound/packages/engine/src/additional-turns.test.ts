import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  projectGame,
  applyAction,
  remedyRoundCycleCompleted,
} from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}

describe("additional turns", () => {
  function finishTurn(game: RiftboundTestEngine) {
    game.asPlayer(game.state.turnPlayer).endTurn();
    game.settle({ triggerOrder: "listed" });
  }
  it("an inserted Time Warp turn completes its controller's remedy window while the standard round cycle stays open", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-122-298"], board: runeBoard(12) } },
      fields,
    );
    expect(projectGame(game.state, "p2").roundCycle).toBe(1);
    play(game, "ogn-122-298");
    game.settle({ triggerOrder: "listed" });
    expect(projectGame(game.state, "p2").roundCycle).toBe(1);
    expect(remedyRoundCycleCompleted(game.state, 1)).toBe(false);
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p1");
    expect(remedyRoundCycleCompleted(game.state, 1)).toBe(true);
    expect(projectGame(game.state, "p2").roundCycle).toBe(1);
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p2");
    expect(projectGame(game.state, "p1").roundCycle).toBe(1);
    expect(remedyRoundCycleCompleted(game.state, 2)).toBe(false);
    finishTurn(game);
    expect(projectGame(game.state, "p2").roundCycle).toBe(2);
    const restored = JSON.parse(JSON.stringify(game.state));
    expect(remedyRoundCycleCompleted(restored, 2)).toBe(true);
    expect(remedyRoundCycleCompleted(restored, 3)).toBe(false);
    expect(() => remedyRoundCycleCompleted(restored, 5)).toThrow("has begun");
  });
  it("Time Warp inserts a turn only on resolution and remains banished after execution", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-122-298"], board: runeBoard(12) } },
      fields,
    );
    const warp = game.id("p1", "ogn-122-298", "hand");
    play(game, "ogn-122-298");
    expect(game.state.additionalTurns ?? []).toEqual([]);
    expect(game.card(warp).zone).toBe("chain");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.additionalTurns).toEqual(["p1"]);
    expect(game.card(warp).zone).toBe("banished");
    expect(game.playerOne.state.trash).not.toContain(warp);
    expect(game.playerOne.state.played).toBe(1);
    expect(projectGame(game.state, "p2").additionalTurns).toEqual(["p1"]);
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p1");
    expect(game.state.resumeTurn).toBe("p2");
    expect(game.state.turn).toBe(2);
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p2");
    expect(game.state.resumeTurn).toBeUndefined();
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p1");
  });
  it("a countered Time Warp grants no turn and goes to trash", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-122-298"], board: runeBoard(12) },
        p2: { hand: ["ogn-064-298"], board: runeBoard(12) },
      },
      fields,
    );
    const warp = game.id("p1", "ogn-122-298", "hand");
    play(game, "ogn-122-298");
    game.pass();
    play(game, "ogn-064-298", [[warp]], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.additionalTurns ?? []).toEqual([]);
    expect(game.card(warp).zone).toBe("trash");
    expect(game.playerOne.state.played).toBe(0);
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p2");
  });
  it("multiple Warps yield multiple turns and return to the previously scheduled player", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-122-298", "ogn-122-298"], board: runeBoard(12) } },
      fields,
    );
    play(game, "ogn-122-298");
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-122-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.additionalTurns).toEqual(["p1", "p1"]);
    for (const player of ["p1", "p1", "p2", "p1"]) {
      finishTurn(game);
      expect(game.state.turnPlayer).toBe(player);
    }
  });
  it("a Warp cast during an extra turn preserves the original normal-turn continuation", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-122-298", "ogn-122-298"],
          board: runeBoard(12),
          runeDeck: Array<string>(6).fill(runeIds.mind),
        },
      },
      fields,
    );
    play(game, "ogn-122-298");
    game.settle({ triggerOrder: "listed" });
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p1");
    play(game, "ogn-122-298");
    game.settle({ triggerOrder: "listed" });
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p1");
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p2");
  });
  it("Warps from Promising Future insert turns in reverse resolution order, then resume normal order", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-115-298"],
          board: runeBoard(12),
          deck: ["ogn-122-298", ...Array<string>(8).fill("ogn-219-298")],
        },
        p2: {
          board: runeBoard(12),
          deck: ["ogn-122-298", ...Array<string>(8).fill("ogn-219-298")],
        },
      },
      fields,
    );
    const first = game.playerOne.state.deck[0],
      second = game.playerTwo.state.deck[0];
    play(game, "ogn-115-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([first]);
    game.playerTwo.chooseCards([second]);
    game.playerTwo.power(runeIds.mind, 4);
    game.playerTwo.play(second);
    game.playerOne.power(runeIds.mind, 4);
    game.playerOne.play(first);
    game.settle({ triggerOrder: "listed" });
    expect(
      game.state.events.filter((e) => e.type === "additionalTurn").map((e) => e.player),
    ).toEqual(["p1", "p2"]);
    expect(game.state.additionalTurns).toEqual(["p2", "p1"]);
    for (const player of ["p2", "p1", "p2", "p1"]) {
      finishTurn(game);
      expect(game.state.turnPlayer).toBe(player);
    }
  });
  for (const first of ["p1", "p2"] as const)
    it(`mixed turns nested twice during ${first}'s original turn retain the original ordinary continuation`, () => {
      const opponent = first === "p1" ? "p2" : "p1";
      const game = new RiftboundTestEngine(
        {
          [first]: {
            hand: ["ogn-115-298", "ogn-122-298"],
            board: runeBoard(12),
            deck: [
              ...(first === "p2" ? ["ogn-219-298"] : []),
              "ogn-122-298",
              ...Array<string>(12).fill("ogn-219-298"),
            ],
          },
          [opponent]: {
            hand: ["ogn-122-298"],
            board: runeBoard(12),
            deck: ["ogn-122-298", ...Array<string>(12).fill("ogn-219-298")],
          },
        },
        fields,
      );
      if (first === "p2") finishTurn(game);
      const firstWarp = game.state.players[first].deck[0],
        secondWarp = game.state.players[opponent].deck[0];
      play(game, "ogn-115-298", [], first);
      game.settle({ triggerOrder: "listed" });
      game.act(first, { type: "chooseCards", cards: [firstWarp] });
      game.act(opponent, { type: "chooseCards", cards: [secondWarp] });
      game.power(opponent, runeIds.mind, 4);
      game.act(opponent, { type: "play", card: secondWarp });
      game.power(first, runeIds.mind, 4);
      game.act(first, { type: "play", card: firstWarp });
      game.settle({ triggerOrder: "listed" });
      // The last resolved turn is inserted ahead of the other player's older turn.
      expect(game.state.additionalTurns).toEqual([opponent, first]);
      finishTurn(game);
      expect(game.state.turnPlayer).toBe(opponent);
      expect(game.state.resumeTurn).toBe(opponent);
      expect(game.state.additionalTurns).toEqual([first]);
      play(game, "ogn-122-298", [], opponent);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.additionalTurns).toEqual([opponent, first]);
      finishTurn(game);
      expect(game.state.turnPlayer).toBe(opponent);
      finishTurn(game);
      expect(game.state.turnPlayer).toBe(first);
      expect(game.state.resumeTurn).toBe(opponent);
      // Nest again after switching players; ordinary order must still resume at opponent.
      play(game, "ogn-122-298", [], first);
      game.settle({ triggerOrder: "listed" });
      expect(game.state.additionalTurns).toEqual([first]);
      const restored = applyAction(JSON.parse(JSON.stringify(game.state)), first, {
        type: "endTurn",
      });
      finishTurn(game);
      expect(restored.ok && restored.state).toEqual(game.state);
      expect(game.state.turnPlayer).toBe(first);
      finishTurn(game);
      expect(game.state.turnPlayer).toBe(opponent);
      expect(game.state.resumeTurn).toBeUndefined();
      expect(game.state.additionalTurns).toEqual([]);
      finishTurn(game);
      expect(game.state.turnPlayer).toBe(first);
    });
  it("a borrowed Warp grants the caster a turn and still fires that caster's spell-play observers", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-025-298"], board: [...runeBoard(12), { cardId: "ogs-006-024" }] },
        p2: { deck: ["ogn-122-298", "ogn-219-298"], board: [{ cardId: "ogs-006-024" }] },
      },
      fields,
    );
    const warp = game.playerTwo.state.deck[0],
      lux = game.id("p1", "ogs-006-024"),
      enemyLux = game.id("p2", "ogs-006-024");
    const before = game.might(lux),
      enemyBefore = game.might(enemyLux);
    play(game, "ogn-025-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.play(warp);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.additionalTurns).toEqual(["p1"]);
    expect(game.card(warp)).toMatchObject({ zone: "banished", owner: "p2" });
    expect(game.might(lux)).toBe(before + 3);
    expect(game.might(enemyLux)).toBe(enemyBefore);
    finishTurn(game);
    expect(game.state.turnPlayer).toBe("p1");
  });
  it("the extra turn performs awaken, hold, channel, draw, and resource expiration", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-122-298", "ogn-207-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
          runeDeck: Array<string>(4).fill(runeIds.mind),
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-207-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-122-298");
    game.settle({ triggerOrder: "listed" });
    const deckCount = game.playerOne.state.deck.length,
      runeCount = Object.values(game.state.cards).filter(
        (c) =>
          c.controller === "p1" && c.zone === "board" && getGameplayCard(c.cardId).kind === "rune",
      ).length;
    game.playerOne.energy(1);
    finishTurn(game);
    expect(game.state.phase).toBe("main");
    expect(game.playerOne.state.points).toBe(1);
    expect(game.playerOne.state.deck).toHaveLength(deckCount - 2);
    expect(game.card(unit).ready).toBe(true);
    expect(game.might(unit)).toBe(4);
    expect(game.playerOne.state.energy).toBe(0);
    expect(game.playerOne.state.power).toEqual({});
    expect(game.playerOne.state.played).toBe(0);
    expect(
      Object.values(game.state.cards).filter(
        (c) =>
          c.controller === "p1" && c.zone === "board" && getGameplayCard(c.cardId).kind === "rune",
      ),
    ).toHaveLength(runeCount + 2);
  });
  it("Temporary units die before scoring on an extra turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-122-298", "ogn-069-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const unit = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-069-298", [[unit]]);
    game.settle({ triggerOrder: "listed" });
    play(game, "ogn-122-298");
    game.settle({ triggerOrder: "listed" });
    finishTurn(game);
    expect(game.card(unit).zone).toBe("trash");
    expect(game.playerOne.state.points).toBe(0);
    expect(game.state.turnPlayer).toBe("p1");
  });
  it("a card hidden on the previous turn may be played during the same player's extra turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-122-298", "ogn-121-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const teemo = game.id("p1", "ogn-121-298", "hand");
    game.playerOne.power(runeIds.body);
    game.playerOne.hide(teemo, "battlefield:0");
    game.playerOne.expectFailure({ type: "play", card: teemo });
    play(game, "ogn-122-298");
    game.settle({ triggerOrder: "listed" });
    finishTurn(game);
    game.playerOne.play(teemo);
    expect(game.card(teemo)).toMatchObject({ zone: "board", location: "battlefield:0" });
  });
  it("the normal-turn continuation survives serialization during an extra turn", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-122-298"], board: runeBoard(12) } },
      fields,
    );
    play(game, "ogn-122-298");
    game.settle({ triggerOrder: "listed" });
    finishTurn(game);
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", { type: "endTurn" });
    finishTurn(game);
    expect(result.ok && result.state).toEqual(game.state);
    expect(game.state.turnPlayer).toBe("p2");
  });
});
