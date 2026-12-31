import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  testRunes,
  runeBoard,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const unit = "ogn-219-298",
  retreat = "ogn-104-298",
  flash = "ogs-011-024";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(16);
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

const isolate = "unl-124-219",
  portal = "sfd-078-221";
describe("Isolate", () => {
  for (const count of [1, 2, 3])
    it(`checks the original battlefield after moving one of ${count} enemies`, () => {
      const game = setup(
        { hand: [isolate] },
        {
          board: [
            ...Array.from({ length: count }, () => ({
              cardId: unit,
              location: "battlefield:0" as const,
            })),
            { cardId: unit, location: "battlefield:1" },
            { cardId: unit },
          ],
        },
      );
      const target = game.ids("p2", unit, "board")[0];
      cast(game, isolate, [[target]]);
      expect(game.card(target)).toMatchObject({ location: "p2:base", ready: true });
      expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(count === 2 ? 1 : 0);
    });
  it("rejects friendly units and enemy units in base", () => {
    const game = setup(
      { hand: [isolate], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: unit }] },
    );
    fund(game, isolate);
    const card = game.id("p1", isolate, "hand");
    for (const target of [game.id("p1", unit, "board"), game.id("p2", unit, "board")])
      game.playerOne.expectFailure({ type: "play", card, targets: [[target]] });
  });
  for (const response of [retreat, flash])
    it(`does not draw when ${response} invalidates the target before resolution`, () => {
      const game = setup(
        { hand: [isolate] },
        {
          hand: [response],
          board: [
            { cardId: unit, location: "battlefield:0" },
            { cardId: unit, location: "battlefield:0" },
          ],
        },
      );
      const target = game.ids("p2", unit, "board")[0];
      start(game, isolate, [[target]]);
      cast(game, response, [[target]], "p2");
      expect(game.playerOne.state.cardsDrawnThisTurn ?? 0).toBe(0);
    });
  it("still draws when the move is prohibited and the enemy is already alone", () => {
    const game = setup(
      { hand: [isolate] },
      { board: [{ cardId: "unl-111-219", location: "battlefield:0" }] },
    );
    const target = game.id("p2", "unl-111-219", "board");
    cast(game, isolate, [[target]]);
    expect(game.card(target).location).toBe("battlefield:0");
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
  it("does not count gear at the battlefield as a second unit", () => {
    const game = setup(
      { hand: [isolate] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: "ogn-032-298", location: "battlefield:0" },
        ],
      },
    );
    cast(game, isolate, [[game.ids("p2", unit, "board")[0]]]);
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
  it("keeps the two original locations separate when repeated", () => {
    const game = setup(
      { hand: [isolate], board: [{ cardId: portal }] },
      {
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:1" },
          { cardId: unit, location: "battlefield:1" },
          { cardId: unit, location: "battlefield:1" },
        ],
      },
    );
    game.playerOne.power(runes.mind, 1);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    game.settle({ triggerOrder: "listed" });
    const targets = game.ids("p2", unit, "board");
    game.playerOne.energy(4);
    const action = {
      type: "play" as const,
      card: game.id("p1", isolate, "hand"),
      repeat: [0],
      targets: [[targets[0]], [targets[2]]],
    };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    expect(
      game.playerOne.hasSuggestedAction(
        (suggestion) =>
          suggestion.type === "play" &&
          suggestion.card === action.card &&
          JSON.stringify(suggestion.repeat) === JSON.stringify(action.repeat) &&
          JSON.stringify(suggestion.targets) === JSON.stringify(action.targets),
      ),
    ).toBe(true);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(targets[0]).location).toBe("p2:base");
    expect(game.card(targets[2]).location).toBe("p2:base");
    expect(game.playerOne.state.cardsDrawnThisTurn).toBe(1);
  });
});
