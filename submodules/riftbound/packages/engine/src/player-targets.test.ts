import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const unit = "ogn-219-298",
  retreat = "ogn-104-298",
  flash = "ogs-011-024";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 16 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function fund(game: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function start(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  fund(game, cardId, player);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, cardId, targets, player);
  game.settle({ triggerOrder: "listed" });
}
function end(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}

const spirit = "unl-121-219",
  twirler = "ven-002-166",
  wallop = "ogn-146-298";
function choose(game: RiftboundTestEngine, player: PlayerId) {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(game.state.prompt!.player).chooseTargets([[player]]);
  game.settle({ triggerOrder: "listed" });
}
function discard(game: RiftboundTestEngine, player: PlayerId, card: string) {
  expect(game.state.prompt).toMatchObject({ type: "cards", reason: "discard", player });
  game.asPlayer(player).chooseCards([card]);
  game.settle({ triggerOrder: "listed" });
}
function move(
  game: RiftboundTestEngine,
  card: string,
  destination: "battlefield:0" | "p1:base" = "battlefield:0",
) {
  game.playerOne.move([card], destination);
  game.settle({ triggerOrder: "listed" });
}

describe("Bewitching Spirit player targets", () => {
  for (const target of ["p1", "p2"] as const)
    it(`lets ${target} choose its own discard`, () => {
      const game = setup({ hand: [spirit, unit, flash] }, { hand: [unit, retreat] });
      const chosen = game.id(target, unit, "hand");
      cast(game, spirit);
      const choices = [...suggestedActions(game.state, "p1")];
      for (const player of ["p1", "p2"])
        expect(choices).toContainEqual(
          expect.objectContaining({ type: "chooseTargets", targets: [[player]] }),
        );
      const action = { type: "chooseTargets" as const, targets: [[target]] };
      expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
      choose(game, target);
      const other = target === "p1" ? "p2" : "p1";
      game.asPlayer(other).expectFailure({ type: "chooseCards", cards: [chosen] });
      expect(projectGame(game.state, other).prompt).toEqual({ type: "cards", player: target });
      expect(JSON.stringify(projectGame(game.state, other))).not.toContain(`"${chosen}"`);
      discard(game, target, chosen);
      expect(game.card(chosen).zone).toBe("trash");
      expect(game.state.events).toContainEqual(
        expect.objectContaining({ type: "targeted", card: target }),
      );
      expect(game.asPlayer(target).state.discardedThisTurn).toBe(1);
      expect(game.asPlayer(other).state.discardedThisTurn ?? 0).toBe(0);
    });
  it("requires exactly one existing player and rejects card and battlefield targets", () => {
    const game = setup({ hand: [spirit], board: [{ cardId: unit }] });
    cast(game, spirit);
    for (const targets of [
      [],
      [[]],
      [["p1", "p2"]],
      [["p3"]],
      [[game.id("p1", unit, "board")]],
      [["battlefield:0"]],
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", targets });
    choose(game, "p1");
    expect(game.state.prompt).toBeUndefined();
  });
  for (const target of ["p1", "p2"] as const)
    it(`can choose empty-handed ${target}`, () => {
      const game = setup({ hand: [spirit] });
      cast(game, spirit);
      choose(game, target);
      expect(game.state.prompt).toBeUndefined();
      expect(game.state.events.filter((e) => e.type === "discarded")).toHaveLength(0);
    });
  it("retains the chosen player when Spirit leaves before resolution", () => {
    const game = setup({ hand: [spirit, retreat] }, { hand: [unit] });
    cast(game, spirit);
    game.playerOne.chooseTargets([["p2"]]);
    const source = game.id("p1", spirit, "board");
    cast(game, retreat, [[source]]);
    discard(game, "p2", game.id("p2", unit, "hand"));
    expect(game.card(source).zone).toBe("hand");
  });
  it("checks the chosen player's hand on resolution, including a returned unit", () => {
    const game = setup({ hand: [spirit] }, { hand: [retreat], board: [{ cardId: unit }] });
    cast(game, spirit);
    game.playerOne.chooseTargets([["p2"]]);
    const target = game.id("p2", unit, "board");
    cast(game, retreat, [[target]], "p2");
    expect(game.state.prompt).toMatchObject({ type: "cards", player: "p2", options: [target] });
    discard(game, "p2", target);
  });
  it("does not discard if a response empties the chosen hand", () => {
    const game = setup(
      { hand: [spirit] },
      { hand: [flash], board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    cast(game, spirit);
    game.playerOne.chooseTargets([["p2"]]);
    cast(game, flash, [[game.id("p2", unit, "board")]], "p2");
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerTwo.state.discardedThisTurn ?? 0).toBe(0);
  });
  it("resolves independent player choices across successive Spirit plays", () => {
    const game = setup({ hand: [spirit, spirit, unit] }, { hand: [unit] });
    // Each ordinary play closes and resolves before the next; target choices remain independent.
    cast(game, spirit);
    choose(game, "p1");
    discard(game, "p1", game.id("p1", unit, "hand"));
    cast(game, spirit);
    choose(game, "p2");
    discard(game, "p2", game.id("p2", unit, "hand"));
    expect(game.playerOne.state.discardedThisTurn).toBe(1);
    expect(game.playerTwo.state.discardedThisTurn).toBe(1);
  });
});

describe("Blade Twirler player-targeted burn", () => {
  it("keeps independent player choices for two simultaneous movement triggers", () => {
    const game = setup({
      board: [
        { cardId: twirler },
        { cardId: twirler },
        { cardId: unit, location: "battlefield:0" },
      ],
    });
    const top1 = game.playerOne.state.deck[0],
      top2 = game.playerTwo.state.deck[0];
    game.playerOne.move(game.ids("p1", twirler, "board"), "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    choose(game, "p1");
    choose(game, "p2");
    expect(game.card(top1).zone).toBe("trash");
    expect(game.card(top2).zone).toBe("trash");
  });
  for (const target of ["p1", "p2"] as const)
    it(`burns the chosen ${target} deck's top card`, () => {
      const game = setup(
        {
          deck: [unit, flash],
          board: [{ cardId: twirler }, { cardId: unit, location: "battlefield:0" }],
        },
        { deck: [retreat, unit] },
      );
      const top = game.asPlayer(target).state.deck[0];
      move(game, game.id("p1", twirler, "board"));
      choose(game, target);
      expect(game.card(top).zone).toBe("trash");
      expect(game.asPlayer(target).state.deck).toHaveLength(1);
      expect(game.asPlayer(target).state.discardedThisTurn ?? 0).toBe(0);
      expect(game.asPlayer(target).state.cardsDrawnThisTurn ?? 0).toBe(0);
    });
  it("triggers on only the first move of a turn, then resets next turn", () => {
    const game = setup(
      { hand: [wallop], board: [{ cardId: twirler }, { cardId: unit, location: "battlefield:0" }] },
      { deck: [unit, unit, unit, unit] },
    );
    const card = game.id("p1", twirler, "board");
    move(game, card);
    choose(game, "p2");
    cast(game, wallop, [[card]]);
    move(game, card, "p1:base");
    expect(game.state.prompt).toBeUndefined();
    expect(game.playerTwo.state.trash).toHaveLength(1);
    end(game);
    end(game);
    move(game, card);
    choose(game, "p2");
    expect(game.playerTwo.state.trash).toHaveLength(2);
  });
  it("preserves the chosen player after the moving source returns to hand", () => {
    const game = setup({
      hand: [retreat],
      board: [{ cardId: twirler }, { cardId: unit, location: "battlefield:0" }],
    });
    const card = game.id("p1", twirler, "board"),
      top = game.playerTwo.state.deck[0];
    move(game, card);
    game.playerOne.chooseTargets([["p2"]]);
    cast(game, retreat, [[card]]);
    expect(game.card(card).zone).toBe("hand");
    expect(game.card(top).zone).toBe("trash");
  });
  it("keeps the ability controlled by Twirler's controller when an enemy moves it", () => {
    const game = setup(
      { board: [{ cardId: twirler, location: "battlefield:0" }] },
      { hand: ["ogn-043-298"] },
    );
    end(game);
    fund(game, "ogn-043-298", "p2");
    game.playerTwo.play(game.id("p2", "ogn-043-298", "hand"), {
      targets: [[game.id("p1", twirler, "board")]],
      destinations: ["p1:base"],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
    const top = game.playerTwo.state.deck[0];
    choose(game, "p2");
    expect(game.card(top).zone).toBe("trash");
  });
  it("burns out the selected player before transferring a recycled card", () => {
    const game = setup(
      { board: [{ cardId: twirler }, { cardId: unit, location: "battlefield:0" }] },
      { deck: [], trash: [unit] },
    );
    const card = game.id("p2", unit, "trash");
    move(game, game.id("p1", twirler, "board"));
    choose(game, "p2");
    expect(game.playerOne.state.points).toBe(1);
    expect(game.card(card).zone).toBe("trash");
    expect(game.state.events).toContainEqual(
      expect.objectContaining({ type: "burnout", player: "p2" }),
    );
  });
});
