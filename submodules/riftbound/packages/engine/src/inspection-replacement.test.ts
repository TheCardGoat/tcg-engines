import { testRunes as runeIds, runeBoard } from "./test-fixtures.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, projectGame, applyAction } from "./index.ts";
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

describe("Nocturne inspection replacement", () => {
  it("keeps looked-at cards private and may leave Nocturne available to Stacked Deck", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-183-298"],
          board: runeBoard(12),
          deck: ["ogn-194-298", "ogn-219-298", "ogn-049-298"],
        },
      },
      fields,
    );
    const original = game.playerOne.state.deck,
      nocturne = original[0];
    play(game, "ogn-183-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({
      type: "inspectReplacement",
      player: "p1",
      cards: [nocturne],
    });
    expect(projectGame(game.state, "p1").choiceCards?.map((card) => card.id)).toEqual(original);
    for (const viewer of ["p2", undefined] as const) {
      const view = projectGame(game.state, viewer);
      expect(view.prompt).toMatchObject({ type: "inspectDeck", player: "p1" });
      expect(JSON.stringify(view)).not.toContain("ogn-194-298");
      expect(JSON.stringify(view)).not.toContain(`"${nocturne}"`);
    }
    const before = game.state;
    game.playerTwo.expectFailure({ type: "inspectReplacement", card: nocturne, decision: "play" });
    game.playerOne.expectFailure({
      type: "inspectReplacement",
      card: original[1],
      decision: "play",
    });
    game.playerOne.expectFailure({
      type: "rune",
      card: game.id("p1", runeIds.fury, "board"),
      mode: "power",
    });
    expect(game.state).toEqual(before);
    game.playerOne.inspectReplacement(nocturne, "keep");
    expect(game.state.prompt?.type).toBe("inspectDeck");
    game.playerOne.chooseCards([nocturne]);
    expect(game.playerOne.state.hand).toEqual([nocturne]);
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });

  it("queues the replacement play before the parent finishes and charges one Power of any domain afterward", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-183-298"],
          board: runeBoard(12),
          deck: ["ogn-194-298", "ogn-219-298", "ogn-049-298"],
        },
      },
      fields,
    );
    const [nocturne, chosen, recycled] = game.playerOne.state.deck;
    play(game, "ogn-183-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.inspectReplacement(nocturne, "play");
    expect(game.state.prompt).toMatchObject({ type: "inspectDeck", cards: [chosen, recycled] });
    expect(game.card(nocturne).zone).toBe("chain");
    expect(game.state.pendingPlays?.[0]).toMatchObject({
      card: nocturne,
      cost: { energy: 0, power: 1, domains: [] },
      original: { zone: "banished" },
    });
    expect(game.playerOne.state.played).toBe(0);
    game.playerOne.expectFailure({ type: "play", card: nocturne });
    game.playerOne.chooseCards([chosen]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.playerOne.state.played).toBe(1);
    expect(game.playerOne.state.hand).toEqual([chosen]);
    expect(game.playerOne.state.deck).toEqual([recycled]);
    game.playerOne.expectFailure({ type: "play", card: nocturne });
    game.playerOne.power(runeIds.fury);
    game.playerOne.play(nocturne);
    expect(game.card(nocturne)).toMatchObject({ zone: "board", ready: false });
    expect(game.playerOne.state.power.fury).toBe(0);
    expect(game.playerOne.state.energy).toBe(0);
  });

  it("can banish Nocturne without choosing to play it", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-183-298"], board: runeBoard(12), deck: ["ogn-194-298"] } },
      fields,
    );
    const nocturne = game.playerOne.state.deck[0];
    play(game, "ogn-183-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.inspectReplacement(nocturne, "banish");
    expect(game.card(nocturne).zone).toBe("banished");
    expect(game.state.pendingPlays ?? []).toEqual([]);
    expect(game.playerOne.state.hand).toEqual([]);
    expect(game.state.events.some((event) => event.type === "burnout")).toBe(false);
  });

  it("allows the owner to order multiple replacements without drawing replacement cards", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-183-298"],
          board: runeBoard(12),
          deck: ["ogn-194-298", "ogn-194-298", "ogn-194-298", "ogn-219-298"],
        },
      },
      fields,
    );
    const original = game.playerOne.state.deck,
      order = original.slice(0, 3).reverse();
    play(game, "ogn-183-298");
    game.settle({ triggerOrder: "listed" });
    for (const card of order) game.playerOne.inspectReplacement(card, "play");
    expect(game.state.pendingPlays?.map((play) => play.card)).toEqual(order);
    expect(game.playerOne.state.deck).toEqual([original[3]]);
    expect(game.playerOne.state.hand).toEqual([]);
    for (const card of order) {
      game.playerOne.power(runeIds.calm);
      game.playerOne.play(card);
    }
    expect(order.every((id) => game.card(id).zone === "board")).toBe(true);
    expect(game.playerOne.state.played).toBe(4);
  });

  it("Predict offers Nocturne's replacement and does not inspect a new top card after banishment", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-174-298"], board: runeBoard(12), deck: ["ogn-194-298", "ogn-219-298"] } },
      fields,
    );
    const [nocturne, next] = game.playerOne.state.deck;
    play(game, "ogn-174-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("inspectReplacement");
    expect(projectGame(game.state, "p2").prompt).toMatchObject({ type: "cards", player: "p1" });
    game.playerOne.inspectReplacement(nocturne, "banish");
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerOne.state.deck).toEqual([next]);
    expect(game.card(nocturne).zone).toBe("banished");
  });

  it("declining the replacement preserves Predict's normal recycle choice", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-174-298"], board: runeBoard(12), deck: ["ogn-194-298", "ogn-219-298"] } },
      fields,
    );
    const [nocturne, next] = game.playerOne.state.deck;
    play(game, "ogn-174-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.inspectReplacement(nocturne, "keep");
    expect(game.state.prompt).toMatchObject({
      type: "cards",
      reason: "predict",
      options: [nocturne],
    });
    game.playerOne.chooseCards([nocturne]);
    expect(game.playerOne.state.deck).toEqual([next, nocturne]);
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });

  for (const replace of [false, true])
    it(`Dazzling Aurora stops at Nocturne whether its replacement is used (${replace})`, () => {
      const game = new RiftboundTestEngine(
        {
          p1: {
            board: [...runeBoard(12), { cardId: "ogn-160-298" }],
            deck: ["ogn-095-298", "ogn-194-298", "ogn-219-298"],
          },
        },
        fields,
      );
      const [spell, nocturne, next] = game.playerOne.state.deck;
      game.playerOne.endTurn();
      game.settle({ triggerOrder: "listed" });
      expect(
        game.state.events.filter((event) => event.type === "revealed").map((event) => event.card),
      ).toEqual([spell, nocturne]);
      game.playerOne.inspectReplacement(nocturne, replace ? "play" : "keep");
      expect(game.playerOne.state.deck).toEqual([next, spell]);
      expect(game.state.pendingPlays).toHaveLength(1);
      if (replace) {
        game.playerOne.expectFailure({ type: "play", card: nocturne });
        game.playerOne.power(runeIds.order);
      }
      game.playerOne.play(nocturne);
      expect(game.card(nocturne).zone).toBe("board");
      expect(game.card(next).zone).toBe("deck");
    });

  it("Nocturne's owner can replace the reveal caused by an opponent's Blind Fury", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-025-298"], board: runeBoard(12) },
        p2: { board: runeBoard(12), deck: ["ogn-194-298", "ogn-219-298"] },
      },
      fields,
    );
    const nocturne = game.playerTwo.state.deck[0];
    play(game, "ogn-025-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "inspectReplacement", player: "p2" });
    game.playerTwo.inspectReplacement(nocturne, "play");
    expect(game.state.prompt).toMatchObject({ type: "finalizePlay", player: "p2" });
    game.playerTwo.power(runeIds.body);
    game.playerTwo.play(nocturne);
    expect(game.card(nocturne)).toMatchObject({
      controller: "p2",
      owner: "p2",
      location: "p2:base",
    });
  });

  it("a replacement play that cannot be paid leaves Nocturne banished", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-183-298"], board: runeBoard(12), deck: ["ogn-194-298"] } },
      fields,
    );
    const nocturne = game.playerOne.state.deck[0];
    play(game, "ogn-183-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.inspectReplacement(nocturne, "play");
    game.playerOne.cancelPlay();
    expect(game.card(nocturne).zone).toBe("banished");
    expect(game.playerOne.state.deck).toEqual([]);
    expect(game.playerOne.state.hand).toEqual([]);
  });

  it("drawing Nocturne does not offer an inspection replacement", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-095-298"],
          board: [...runeBoard(12), { cardId: "ogn-219-298" }],
          deck: ["ogn-194-298"],
        },
      },
      fields,
    );
    const nocturne = game.playerOne.state.deck[0];
    play(game, "ogn-095-298", [[game.id("p1", "ogn-219-298", "board")]]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toEqual([nocturne]);
    expect(game.state.prompt).toBeUndefined();
  });

  it("an inspection replacement can be serialized and resumed through the public action API", () => {
    const game = new RiftboundTestEngine(
      { p1: { hand: ["ogn-183-298"], board: runeBoard(12), deck: ["ogn-194-298", "ogn-219-298"] } },
      fields,
    );
    play(game, "ogn-183-298");
    game.settle({ triggerOrder: "listed" });
    const action = game.playerOne.findSuggestedAction(
      (action) => action.type === "inspectReplacement" && action.decision === "play",
    );
    expect(action).toBeDefined();
    if (!action) throw new Error("Missing replacement suggestion");
    const restored = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    const original = game.attempt("p1", action);
    expect(restored.ok).toBe(true);
    expect(JSON.stringify(restored)).toBe(JSON.stringify(original));
  });
  it("Promising Future queues both players' Nocturnes before its ordinary selected-card plays", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-115-298"], board: runeBoard(12), deck: ["ogn-194-298", "ogn-219-298"] },
        p2: { board: runeBoard(12), deck: ["ogn-194-298", "ogn-219-298"] },
      },
      fields,
    );
    const [firstNocturne, firstUnit] = game.playerOne.state.deck;
    const [secondNocturne, secondUnit] = game.playerTwo.state.deck;
    play(game, "ogn-115-298");
    game.settle({ triggerOrder: "listed" });
    game.playerOne.inspectReplacement(firstNocturne, "play");
    expect(game.state.prompt).toMatchObject({ type: "inspectReplacement", player: "p2" });
    expect(game.card(firstUnit).zone).toBe("banished");
    game.playerTwo.inspectReplacement(secondNocturne, "play");
    expect(game.state.pendingPlays?.map((play) => play.card)).toEqual([
      firstNocturne,
      secondNocturne,
      secondUnit,
      firstUnit,
    ]);
    game.playerOne.power(runeIds.body);
    game.playerOne.play(firstNocturne);
    game.playerTwo.power(runeIds.fury);
    game.playerTwo.play(secondNocturne);
    game.playerTwo.play(secondUnit);
    game.playerOne.play(firstUnit);
    expect(
      [firstNocturne, firstUnit, secondNocturne, secondUnit].every(
        (id) => game.card(id).zone === "board",
      ),
    ).toBe(true);
  });

  it("a play prohibition still permits Nocturne's banishment but prevents its pending play", () => {
    const game = new RiftboundTestEngine(
      {
        p1: { hand: ["ogn-026-298", "ogn-025-298"], board: runeBoard(12) },
        p2: { board: runeBoard(12), deck: ["ogn-194-298"] },
      },
      fields,
    );
    const nocturne = game.playerTwo.state.deck[0];
    play(game, "ogn-026-298");
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.cannotPlay).toBe(true);
    play(game, "ogn-025-298");
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.inspectReplacement(nocturne, "play");
    expect(game.card(nocturne)).toMatchObject({ zone: "banished", controller: "p2" });
    expect(game.state.pendingPlays ?? []).toEqual([]);
  });

  it("normal plays retain Nocturne's printed cost and Ganking permits battlefield movement", () => {
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: ["ogn-194-298"],
          board: [...runeBoard(12), { cardId: "ogn-194-298", location: "battlefield:0" }],
        },
      },
      fields,
    );
    const inHand = game.id("p1", "ogn-194-298", "hand"),
      onBoard = game.id("p1", "ogn-194-298", "board");
    game.playerOne.power(runeIds.fury);
    game.playerOne.expectFailure({ type: "play", card: inHand });
    game.playerOne.energy(4);
    game.playerOne.expectFailure({ type: "play", card: inHand });
    game.playerOne.power(runeIds.chaos);
    game.playerOne.play(inHand);
    expect(game.playerOne.state.power.fury).toBe(1);
    game.playerOne.move([onBoard], "battlefield:1");
    expect(game.card(onBoard).location).toBe("battlefield:1");
  });
});
