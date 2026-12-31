import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, suggestedActions, projectGame, applyAction } from "./index.ts";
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

describe("choices during resolution", () => {
  it("Cull the Weak has no upfront targets and resolves each sacrifice before asking the next player", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-209-298"], board: [...runeBoard(12), { cardId: "ogn-096-298" }] },
        p2: { board: [{ cardId: "ogn-013-298" }, { cardId: "ogn-219-298" }] },
      },
      fields,
    );
    const own = game.id("p1", "ogn-096-298", "board"),
      enemy = game.id("p2", "ogn-013-298", "board");
    play(game, "ogn-209-298");
    expect(game.state.chain[0].targets).toEqual([]);
    expect(game.state.prompt).toBeUndefined();
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p1", options: [own] });
    game.playerOne.chooseCards([own]);
    expect(game.card(own).zone).toBe("trash");
    expect(game.playerOne.state.hand).toHaveLength(0);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
    game.act("p2", { type: "chooseCards", cards: [enemy] });
    expect(game.state.cards[enemy].zone).toBe("trash");
    expect(game.state.players.p2.power).toEqual({});
    game.settle({ triggerOrder: "listed" });
    expect(game.state.players.p1.hand).toHaveLength(1);
    expect(game.state.events.filter((e) => e.type === "targeted")).toEqual([]);
  });
  it("rejects another player's cards, passing, empty mandatory selections, and reactions mid-resolution", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-209-298", "ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: "ogn-013-298" }] },
      },
      fields,
    );
    const own = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-013-298");
    play(game, "ogn-209-298");
    game.settle({ triggerOrder: "listed" });
    const before = game.state;
    for (const cards of [[], [enemy], [own, own]])
      game.playerOne.expectFailure({ type: "chooseCards", cards });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [enemy] });
    game.playerOne.expectFailure({ type: "pass" });
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", "ogn-104-298", "hand"),
      targets: [[own]],
    });
    expect(game.state).toEqual(before);
    expect([...suggestedActions(game.state, "p1")]).toEqual([
      { type: "chooseCards", cards: [own] },
    ]);
  });
  it("computes sacrifice candidates after a reaction removes the original unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-209-298", "ogn-104-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: "ogn-013-298" }] },
      },
      fields,
    );
    const own = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-013-298");
    play(game, "ogn-209-298");
    play(game, "ogn-104-298", [[own]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p2",
      options: [enemy],
    });
    game.playerTwo.chooseCards([enemy]);
    expect(game.card(own).zone).toBe("hand");
    expect(game.card(enemy).zone).toBe("trash");
  });
  it("continues to the other player after Highlander replaces a sacrifice", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-209-298", "ogs-020-024"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
        },
        p2: { board: [{ cardId: "ogn-013-298" }] },
      },
      fields,
    );
    const own = game.id("p1", "ogn-219-298", "board");
    play(game, "ogn-209-298");
    play(game, "ogs-020-024", [[own]]);
    game.settle({ triggerOrder: "listed" });
    game.playerOne.chooseCards([own]);
    expect(game.card(own)).toMatchObject({
      zone: "board",
      ready: false,
      deathReplacements: [],
    });
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
  });
  it("empty boards do not prevent casting Cull the Weak", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-209-298"], board: runeBoard(12) } },
      fields,
    );
    play(game, "ogn-209-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("Acceptable Losses starts with the turn player even when the other player casts it in a showdown", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { board: [{ cardId: "ogn-219-298" }, { cardId: "ogn-081-298" }] },
        p2: { hand: ["ogn-179-298"], board: [...runeBoard(12), { cardId: "ogn-120-298" }] },
      },
      fields,
    );
    const first = game.id("p1", "ogn-081-298"),
      second = game.id("p2", "ogn-120-298");
    game.playerOne.move([game.id("p1", "ogn-219-298", "board")], "battlefield:0");
    game.pass();
    play(game, "ogn-179-298", [], "p2");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      options: [first],
    });
    game.playerOne.chooseCards([first]);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p2",
      options: [second],
    });
    game.playerTwo.chooseCards([second]);
    expect(game.card(first).zone).toBe("trash");
    expect(game.card(second).zone).toBe("trash");
  });
  it("Whirlwind lets the next player return either side's unit, then offers the remaining units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-187-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-013-298" }] },
      },
      fields,
    );
    const own = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-013-298");
    play(game, "ogn-187-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p2",
      options: [own, enemy],
      min: 0,
    });
    game.playerTwo.chooseCards([own]);
    expect(game.playerOne.state.hand).toContain(own);
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      options: [enemy],
    });
    game.playerOne.chooseCards([enemy]);
    expect(game.playerTwo.state.hand).toContain(enemy);
  });
  it("each Whirlwind choice can be declined without skipping the other player's choice", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-187-298"], board: runeBoard(12) },
        p2: { board: [{ cardId: "ogn-013-298" }] },
      },
      fields,
    );
    play(game, "ogn-187-298");
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.chooseCards([]);
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p1" });
    game.playerOne.chooseCards([]);
    expect(game.card(game.id("p2", "ogn-013-298")).zone).toBe("board");
  });
  it("King's Edict delegates the non-targeted choice to the opponent and excludes caster-controlled units", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-237-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] },
        p2: { board: [{ cardId: "ogn-013-298" }, { cardId: "ogn-049-298" }] },
      },
      fields,
    );
    const own = game.id("p1", "ogn-219-298", "board"),
      enemy = game.id("p2", "ogn-013-298");
    play(game, "ogn-237-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2" });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [own] });
    game.playerTwo.chooseCards([enemy]);
    expect(game.card(enemy).zone).toBe("trash");
    expect(game.card(own).zone).toBe("board");
  });
  it("Sabotage reveals the full hand only on resolution and recycles only a non-unit", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-156-298"], board: runeBoard(12) },
        p2: { hand: ["ogn-219-298", "ogn-095-298", "ogn-081-298"] },
      },
      fields,
    );
    const original = game.playerTwo.state.hand,
      deck = game.playerTwo.state.deck;
    play(game, "ogn-156-298");
    expect(game.state.events.some((e) => e.type === "revealed")).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "selectCards",
      player: "p1",
      options: original.slice(1),
    });
    expect(game.state.events.filter((e) => e.type === "revealed").map((e) => e.card)).toEqual(
      original,
    );
    expect(projectGame(game.state, "p1").choiceCards?.map((c) => c.id)).toEqual(original.slice(1));
    for (const viewer of ["p2", undefined] as const)
      expect(
        projectGame(game.state, viewer)
          .events.filter((e) => e.type === "revealed")
          .map((e) => e.cardId),
      ).toEqual(["ogn-219-298", "ogn-095-298", "ogn-081-298"]);
    expect(game.attempt("p1", { type: "chooseCards", cards: [original[0]] }).ok).toBe(false);
    expect(game.attempt("p1", { type: "chooseCards", cards: [] }).ok).toBe(false);
    game.act("p1", { type: "chooseCards", cards: [original[1]] });
    expect(game.state.players.p2.deck).toEqual([...deck, original[1]]);
    expect(game.state.players.p2.hand).toEqual([original[0], original[2]]);
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "selected", player: "p1", card: original[1] }),
    );
    expect(game.playerTwo.state.discardedThisTurn ?? 0).toBe(0);
    expect(projectGame(game.state, "p1").choiceCards).toBeUndefined();
  });
  it.each([{ hand: [] }, { hand: ["ogn-219-298"] }])(
    "Sabotage reveals but makes no selection without an eligible card ($hand)",
    ({ hand }) => {
      const game = new RiftboundTestEngine(
        { p1: { hand: ["ogn-156-298"], board: runeBoard(12) }, p2: { hand } },
        fields,
      );
      play(game, "ogn-156-298");
      game.settle({ triggerOrder: "listed" });
      expect(game.state.prompt).toBeUndefined();
      expect(game.playerTwo.state.hand).toHaveLength(hand.length);
      expect(game.state.events.filter((e) => e.type === "revealed")).toHaveLength(hand.length);
    },
  );
  it("Sabotage recycling triggers the card owner's Karma, not the caster's", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-156-298"], board: [...runeBoard(12), { cardId: "ogn-235-298" }] },
        p2: { hand: ["ogn-095-298"], board: [{ cardId: "ogn-235-298" }] },
      },
      fields,
    );
    play(game, "ogn-156-298");
    game.settle({ triggerOrder: "listed" });
    game.act("p1", { type: "chooseCards", cards: [game.id("p2", "ogn-095-298", "hand")] });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p2" });
    const karma = game.id("p2", "ogn-235-298");
    const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), "p2", {
      type: "chooseTargets",
      targets: [[karma]],
    });
    game.act("p2", { type: "chooseTargets", targets: [[karma]] });
    expect(JSON.parse(JSON.stringify(resumed))).toEqual(
      JSON.parse(JSON.stringify({ ok: true, state: game.state })),
    );
    game.resolveChain();
    expect(game.state.cards[karma].buff).toBe(1);
    expect(game.state.cards[game.id("p1", "ogn-235-298")].buff).toBe(0);
    expect(game.state.events.filter((event) => event.type === "recycled").at(-1)).toMatchObject({
      player: "p2",
      card: undefined,
    });
  });
  it("Mindsplitter reveals and discards on its play trigger and attributes the discard to its owner", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-192-298"], board: runeBoard(12) },
        p2: {
          hand: ["ogn-219-298", "ogn-095-298"],
          board: [{ cardId: "ogn-202-298", ready: false }],
        },
      },
      fields,
    );
    const hand = game.playerTwo.state.hand,
      jinx = game.id("p2", "ogn-202-298");
    play(game, "ogn-192-298");
    expect(game.state.events.some((e) => e.type === "revealed")).toBe(false);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p1", options: hand });
    game.playerOne.chooseCards([hand[0]]);
    expect(game.card(hand[0]).zone).toBe("trash");
    expect(game.playerTwo.state.discardedThisTurn).toBe(1);
    expect(game.playerOne.state.discardedThisTurn ?? 0).toBe(0);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(jinx).ready).toBe(true);
  });
  it("serializes a paused selection and resumes with identical results", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-187-298"], board: [...runeBoard(12), { cardId: "ogn-219-298" }] } },
      fields,
    );
    play(game, "ogn-187-298");
    game.settle({ triggerOrder: "listed" });
    const state = JSON.parse(JSON.stringify(game.state));
    const action = { type: "chooseCards" as const, cards: [game.id("p1", "ogn-219-298", "board")] };
    const result = applyAction(state, "p2", action);
    game.act("p2", action);
    expect(result.ok && result.state).toEqual(game.state);
  });
});
