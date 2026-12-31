import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, keyword } from "./index.ts";
import type { PlayerId } from "./index.ts";
const fields = ["ogn-280-298", "ogn-297-298"];
function fund(
  game: RiftboundTestEngine,
  id: string,
  player: PlayerId = "p1",
  energy = getGameplayCard(id).cost.energy,
) {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(energy);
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

describe("turn history and conditional card behavior", () => {
  it("Raging Soul sees an earlier discard when it enters, and the history expires for both players next turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-003-298", "ogn-219-298", "ogn-019-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-019-298" }] },
      },
      fields,
    );
    play(game, "ogn-003-298");
    game.settle({ triggerOrder: "listed", showdown: true });
    game.playerOne.chooseCards([game.id("p1", "ogn-219-298", "hand")]);
    play(game, "ogn-019-298");
    const soul = game.id("p1", "ogn-019-298");
    expect(keyword(game.state, game.card(soul), "assault")).toBe(1);
    expect(keyword(game.state, game.card(soul), "ganking")).toBe(1);
    expect(keyword(game.state, game.card(game.id("p2", "ogn-019-298")), "ganking")).toBe(0);
    expect(game.playerOne.state.discardedThisTurn).toBe(1);
    game.playerOne.endTurn();
    expect(keyword(game.state, game.card(soul), "ganking")).toBe(0);
    expect(game.playerOne.state.discardedThisTurn).toBe(0);
  });

  it("discarding as an additional cost enables Raging Soul immediately", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-002-298", "ogn-219-298"],
          board: [...runeBoard(12), { cardId: "ogn-019-298" }],
        },
      },
      fields,
    );
    fund(game, "ogn-002-298", "p1", Math.max(0, getGameplayCard("ogn-002-298").cost.energy - 2));
    game.playerOne.play(game.id("p1", "ogn-002-298"), {
      costs: [[game.id("p1", "ogn-219-298", "hand")]],
    });
    expect(keyword(game.state, game.card(game.id("p1", "ogn-019-298")), "ganking")).toBe(1);
  });

  it("enemy token deaths count as unit deaths for Spoils of War", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-229-298", "ogn-144-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-271-298" }] },
      },
      fields,
    );
    const token = game.id("p2", "ogn-271-298");
    play(game, "ogn-229-298", [[token]]);
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.card(token).zone).toBe("removed");
    fund(game, "ogn-144-298", "p1", 2);
    game.playerOne.play(game.id("p1", "ogn-144-298"));
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.playerOne.state.hand).toHaveLength(2);
  });

  it.each(["p1", "p2"] as const)(
    "Spoils of War discounts only an enemy unit death (victim=%s)",
    (victimPlayer) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-229-298", "ogn-144-298"],
            board: [...runeBoard(12), { cardId: "ogn-219-298" }],
          },
          p2: { board: [{ cardId: "ogn-219-298" }] },
        },
        fields,
      );
      play(game, "ogn-229-298", [[game.id(victimPlayer, "ogn-219-298", "board")]]);
      game.settle({ triggerOrder: "listed", showdown: true });
      fund(game, "ogn-144-298", "p1", 2);
      const action = { type: "play" as const, card: game.id("p1", "ogn-144-298", "hand") };
      if (victimPlayer === "p1") {
        game.playerOne.expectFailure(action);
        game.playerOne.energy(2);
      }
      game.act("p1", action);
      game.settle({ triggerOrder: "listed", showdown: true });
      expect(game.playerOne.state.hand).toHaveLength(2);
      expect(game.asPlayer(victimPlayer).state.unitsDiedThisTurn).toBe(1);
      game.playerOne.endTurn();
      expect(game.asPlayer(victimPlayer).state.unitsDiedThisTurn).toBe(0);
    },
  );

  it("a recalled unit has not died and does not discount Spoils of War", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-104-298", "ogn-144-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
        },
      },
      fields,
    );
    play(game, "ogn-104-298", [[game.id("p1", "ogn-219-298", "board")]]);
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.playerOne.state.unitsDiedThisTurn ?? 0).toBe(0);
    fund(game, "ogn-144-298", "p1", 2);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", "ogn-144-298") });
  });

  it.each([false, true])(
    "Poro Herder checks friendly Poro presence when it is played (present=%s)",
    (present) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-061-298"],
            board: [...runeBoard(12), ...(present ? [{ cardId: "ogn-052-298" }] : [])],
          },
          p2: { board: [{ cardId: "ogn-052-298" }] },
        },
        fields,
      );
      play(game, "ogn-061-298");
      game.settle({ triggerOrder: "listed", showdown: true });
      expect(game.card(game.id("p1", "ogn-061-298")).buff).toBe(present ? 1 : 0);
      expect(game.playerOne.state.hand).toHaveLength(present ? 1 : 0);
    },
  );

  it("Poro Herder's already-triggered effect survives removal of the Poro", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-061-298", "ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-052-298" }],
        },
      },
      fields,
    );
    play(game, "ogn-061-298");
    play(game, "ogn-104-298", [[game.id("p1", "ogn-052-298", "board")]]);
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.card(game.id("p1", "ogn-061-298")).buff).toBe(1);
    expect(game.playerOne.state.hand).toHaveLength(2);
  });

  it.each([false, true])(
    "Dune Drake checks ready enemies when its attack effect resolves (ready=%s)",
    (ready) => {
      const game = new RiftboundTestEngine(
        {
          p1: { board: [{ cardId: "ogn-131-298" }] },
          p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0", ready }] },
        },
        fields,
      );
      const drake = game.id("p1", "ogn-131-298");
      game.playerOne.move([drake], "battlefield:0");
      game.resolveChain();
      expect(game.might(drake)).toBe(getGameplayCard("ogn-131-298").might! + (ready ? 2 : 0));
    },
  );

  it("Dune Drake loses its prospective bonus if the only ready enemy is exhausted before resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-131-298" }] },
        p2: {
          board: [{ cardId: "ogn-219-298", location: "battlefield:0" }, ...runeBoard(12)],
          hand: ["ogn-048-298"],
        },
      },
      fields,
    );
    const drake = game.id("p1", "ogn-131-298"),
      defender = game.id("p2", "ogn-219-298", "board");
    game.playerOne.move([drake], "battlefield:0");
    game.pass();
    fund(game, "ogn-048-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-048-298"), { costs: [[defender]] });
    game.resolveChain();
    expect(game.card(defender).ready).toBe(false);
    expect(game.might(drake)).toBe(getGameplayCard("ogn-131-298").might!);
  });
  it("Dune Drake keeps its attack bonus after combat but loses it at turn end", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-131-298" }] },
        p2: { board: [{ cardId: "ogn-219-298", location: "battlefield:0" }] },
      },
      fields,
    );
    const drake = game.id("p1", "ogn-131-298"),
      defender = game.id("p2", "ogn-219-298", "board");
    game.act("p1", { type: "move", cards: [drake], destination: "battlefield:0" });
    game.resolveChain();
    expect(game.might(drake)).toBe(7);
    game.pass();
    game.pass();
    game.act("p1", { type: "assignDamage", order: [defender] });
    game.act("p2", { type: "assignDamage", order: [drake] });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.showdown).toBeUndefined();
    expect(game.state.cards[defender].zone).toBe("trash");
    expect(game.state.cards[drake]).toMatchObject({ zone: "board", damage: 0 });
    expect(game.might(drake)).toBe(7);
    game.act("p1", { type: "endTurn" });
    expect(game.might(drake)).toBe(5);
  });

  it.each([false, true])(
    "Mushroom Pouch checks a friendly Hidden card at Beginning (hidden=%s)",
    (hidden) => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            hand: ["ogn-057-298"],
            board: [
              ...runeBoard(12),
              { cardId: "ogn-101-298" },
              { cardId: "ogn-219-298", location: "battlefield:0" },
            ],
          },
        },
        ["ogn-294-298", "ogn-297-298"],
      );
      if (hidden) {
        game.playerOne.power(runeIds.calm, 1);
        game.playerOne.hide(game.id("p1", "ogn-057-298"), "battlefield:0");
      }
      const before = game.playerOne.state.hand.length;
      game.playerOne.endTurn();
      game.settle({ triggerOrder: "listed", showdown: true });
      game.playerTwo.endTurn();
      game.settle({ triggerOrder: "listed", showdown: true });
      expect(game.playerOne.state.hand.length - before).toBe(hidden ? 2 : 1);
    },
  );

  it("Miss Fortune's first move can ready an exhausted rune, but cannot target herself or a ready card", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          board: [
            { cardId: "ogn-162-298" },
            { cardId: runeIds.body, ready: false },
            { cardId: "ogn-219-298" },
          ],
        },
      },
      fields,
    );
    const captain = game.id("p1", "ogn-162-298"),
      rune = game.id("p1", runeIds.body);
    game.playerOne.move([captain], "battlefield:0");
    expect(game.state.prompt?.type).toBe("targets");
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[captain]] });
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p1", "ogn-219-298", "board")]],
    });
    game.playerOne.chooseTargets([[rune]]);
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.card(rune).ready).toBe(true);
  });

  it("declining Miss Fortune's first move trigger does not allow it on a later move that turn", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-173-298"],
          board: [
            ...runeBoard(12),
            { cardId: "ogn-162-298" },
            { cardId: "ogn-081-298", ready: false },
          ],
        },
      },
      fields,
    );
    const captain = game.id("p1", "ogn-162-298");
    game.playerOne.move([captain], "battlefield:0");
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed", showdown: true });
    fund(game, "ogn-173-298");
    game.playerOne.play(game.id("p1", "ogn-173-298"), {
      targets: [[captain]],
      destinations: ["p1:base"],
    });
    game.settle({ triggerOrder: "listed", showdown: true });
    expect(game.card(captain).movesThisTurn).toBe(2);
    expect(game.state.prompt).toBeUndefined();
    expect(game.card(game.id("p1", "ogn-081-298")).ready).toBe(false);
  });
  it("Miss Fortune can ready a legend and triggers again on her first move of a new turn", () => {
    const game = new RiftboundTestEngine(
      { p1: { legend: "ogn-257-298", board: [...runeBoard(12), { cardId: "ogn-162-298" }] } },
      fields,
    );
    const captain = game.id("p1", "ogn-162-298"),
      legend = game.id("p1", "ogn-257-298");
    for (const destination of ["battlefield:0", "p1:base"] as const) {
      game.playerOne.energy(1);
      game.playerOne.activate(legend, 0, { targets: [[captain]] });
      game.settle({ triggerOrder: "listed", showdown: true });
      expect(game.card(legend).ready).toBe(false);
      game.playerOne.move([captain], destination);
      game.playerOne.chooseTargets([[legend]]);
      game.settle({ triggerOrder: "listed", showdown: true });
      expect(game.card(legend).ready).toBe(true);
      expect(game.card(captain).movesThisTurn).toBe(1);
      if (destination === "battlefield:0") {
        game.playerOne.endTurn();
        game.settle({ triggerOrder: "listed", showdown: true });
        game.playerTwo.endTurn();
        game.settle({ triggerOrder: "listed", showdown: true });
      }
    }
  });
});
