import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, keyword, suggestedActions } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-294-298"];
function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runeIds[cost.domains[0]], cost.power);
}

describe("choices during resolution", () => {
  it.each([0, 1])("Shakedown gives the target's controller choice %i", (option) => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-033-298"], board: runeBoard(10) },
        p2: { board: [{ cardId: "ogn-049-298" }] },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-049-298");
    fund(game, "ogn-033-298");
    game.playerOne.play(game.id("p1", "ogn-033-298"), { targets: [[unit]] });
    game.resolveChain();
    expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
    game.playerOne.expectFailure({ type: "chooseOption", option });
    game.playerTwo.expectFailure({ type: "chooseOption", option: 2 });
    game.playerTwo.expectFailure({ type: "endTurn" });
    expect([...suggestedActions(game.state, "p2")]).toEqual([
      { type: "chooseOption", option: 0 },
      { type: "chooseOption", option: 1 },
    ]);
    game.playerTwo.chooseOption(option);
    expect(game.card(unit).zone).toBe(option === 0 ? "board" : "trash");
    expect(game.playerOne.state.hand).toHaveLength(option === 0 ? 2 : 0);
    expect(game.state.prompt).toBeUndefined();
  });

  it("Shakedown does not offer its linked choice when its target has left the board", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-033-298"], board: runeBoard(10) },
        p2: {
          hand: ["ogn-169-298"],
          board: [...runeBoard(10), { cardId: "ogn-052-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const unit = game.id("p2", "ogn-052-298");
    fund(game, "ogn-033-298");
    game.playerOne.play(game.id("p1", "ogn-033-298"), { targets: [[unit]] });
    game.pass();
    fund(game, "ogn-169-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-169-298"), { targets: [[unit]] });
    game.resolveChain();
    expect(game.card(unit).zone).toBe("hand");
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.hand).toHaveLength(0);
  });

  it.each([0, 1])(
    "Party Favors lets the opponent choose Cards or Runes (%i) for both players",
    (option) => {
      const game = new RiftboundTestEngine(
        {
          p1: { hand: ["ogn-071-298"], board: runeBoard(10), runeDeck: [runeIds.calm] },
          p2: { runeDeck: [runeIds.body] },
        },
        fields,
      );
      const firstRune = game.id("p1", runeIds.calm, "runeDeck"),
        secondRune = game.id("p2", runeIds.body, "runeDeck");
      fund(game, "ogn-071-298");
      game.playerOne.play(game.id("p1", "ogn-071-298"));
      game.resolveChain();
      expect(game.state.prompt).toMatchObject({ type: "choice", player: "p2" });
      game.playerTwo.chooseOption(option);
      for (const player of ["p1", "p2"] as const)
        expect(game.asPlayer(player).state.hand).toHaveLength(option === 0 ? 1 : 0);
      for (const rune of [firstRune, secondRune]) {
        expect(game.card(rune).zone).toBe(option === 1 ? "board" : "runeDeck");
        if (option === 1) expect(game.card(rune).ready).toBe(false);
      }
    },
  );

  it.each([0, 1])(
    "Qiyana's conquer choice %i resolves after the battlefield is scored",
    (option) => {
      const game = new RiftboundTestEngine(
        { p1: { board: [{ cardId: "ogn-155-298" }], runeDeck: [runeIds.body] } },
        fields,
      );
      const rune = game.id("p1", runeIds.body, "runeDeck");
      game.playerOne.move([game.id("p1", "ogn-155-298")], "battlefield:0");
      game.pass();
      game.pass();
      game.resolveChain();
      expect(game.playerOne.state.points).toBe(1);
      expect(game.state.prompt).toMatchObject({ type: "choice", player: "p1" });
      game.playerOne.chooseOption(option);
      expect(game.playerOne.state.hand).toHaveLength(option === 0 ? 1 : 0);
      expect(game.card(rune).zone).toBe(option === 1 ? "board" : "runeDeck");
    },
  );

  it("Startipped Peak may be declined before the normal channel phase continues", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [{ cardId: "ogn-219-298", location: "battlefield:0" }],
          runeDeck: [runeIds.mind, runeIds.mind, runeIds.mind],
        },
      },
      ["ogn-288-298", "ogn-294-298"],
    );
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.resolveChain();
    expect(game.playerOne.state.runeDeck).toHaveLength(3);
    game.playerOne.chooseOption(1);
    expect(game.playerOne.state.runeDeck).toHaveLength(1);
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.state.phase).toBe("main");
  });

  it("Invert Timelines discards both hands before drawing and finalizes discard triggers afterward", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-201-298", "ogn-182-298"], board: runeBoard(10) },
        p2: { hand: ["ogn-049-298", "ogn-219-298"] },
      },
      fields,
    );
    const scrap = game.id("p1", "ogn-182-298", "hand");
    const enemyHand = game.playerTwo.state.hand;
    fund(game, "ogn-201-298");
    game.playerOne.play(game.id("p1", "ogn-201-298"));
    game.pass();
    game.pass();
    expect(game.playerOne.state.hand).toHaveLength(4);
    expect(game.playerTwo.state.hand).toHaveLength(4);
    expect(game.card(scrap).zone).toBe("trash");
    for (const id of enemyHand) expect(game.card(id).zone).toBe("trash");
    expect(game.state.chain).toHaveLength(1);
    game.resolveChain();
    expect(game.playerOne.state.hand).toHaveLength(5);
  });

  it("Udyr cannot repeat a mode this turn even after obtaining a fresh buff", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          legend: "ogn-257-298",
          board: [...runeBoard(10), { cardId: "ogn-157-298", buff: 1, ready: false }],
        },
      },
      fields,
    );
    const udyr = game.id("p1", "ogn-157-298"),
      legend = game.id("p1", "ogn-257-298");
    game.playerOne.activate(udyr, 2, { costs: [[udyr]] });
    game.resolveChain();
    expect(game.card(udyr)).toMatchObject({ ready: true, buff: 0 });
    game.playerOne.energy(1);
    game.playerOne.activate(legend, 0, { targets: [[udyr]] });
    game.resolveChain();
    game.playerOne.expectFailure({ type: "activate", card: udyr, ability: 2, costs: [[udyr]] });
    expect(game.card(udyr).buff).toBe(1);
    game.playerOne.activate(udyr, 3, { costs: [[udyr]] });
    game.resolveChain();
    expect(keyword(game.state, game.card(udyr), "ganking")).toBe(1);
    game.playerOne.endTurn();
    game.playerTwo.endTurn();
    game.playerOne.energy(1);
    game.playerOne.activate(legend, 0, { targets: [[udyr]] });
    game.resolveChain();
    game.playerOne.activate(udyr, 2, { costs: [[udyr]] });
    game.resolveChain();
    expect(game.card(udyr).buff).toBe(0);
  });
});
