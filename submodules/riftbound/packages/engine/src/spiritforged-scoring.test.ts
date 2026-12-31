import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, projectGame, keyword } from "./index.ts";
import type { PlayerFixture, PlayerId, Location } from "./index.ts";
const tianna = "sfd-060-221",
  monument = "sfd-209-221",
  yordle = "sfd-055-221",
  unit = "ogn-219-298",
  kaisa = "ogn-039-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 16 }, () => ({ cardId })));
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-295-298"],
  );
}

function fund(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
}
function play(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  fund(game, id, player);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
function nextTurn(game: RiftboundTestEngine) {
  game.asPlayer(game.state.turnPlayer).endTurn();
  game.settle({ triggerOrder: "listed" });
}
function conquer(game: RiftboundTestEngine, id: string) {
  game.playerOne.move([id], "battlefield:0");
  game.pass();
  game.pass();
  game.settle({ triggerOrder: "listed" });
}
function draws(game: RiftboundTestEngine, player: PlayerId = "p1") {
  return game.state.events
    .filter((e) => e.type === "draw" && e.player === player)
    .reduce((n, e) => n + (e.amount ?? 0), 0);
}
describe("Tianna prevents point gains, not scoring", () => {
  it.each(["p2:base", "battlefield:1"] as const)(
    "checks whether Tianna is at a battlefield (%s)",
    (location) => {
      const game = setup({ board: [{ cardId: kaisa }] }, { board: [{ cardId: tianna, location }] });
      conquer(game, game.id("p1", kaisa));
      expect(game.playerOne.state.points).toBe(location === "p2:base" ? 1 : 0);
      expect(draws(game)).toBe(1);
      expect(game.playerOne.state.conqueredThisTurn).toEqual(["battlefield:0"]);
      expect(game.playerOne.state.scored).toEqual(["battlefield:0"]);
    },
  );
  it("preserves hold triggers but records no prevented hold point", () => {
    const game = setup(
      { board: [{ cardId: "sfd-027-221", location: "battlefield:0" }] },
      { board: [{ cardId: tianna, location: "battlefield:1" }] },
    );
    nextTurn(game);
    nextTurn(game);
    expect(game.playerOne.state.points).toBe(0);
    expect(game.playerOne.state.holdPointsThisTurn).toBe(0);
    expect(draws(game)).toBe(3);
    expect(game.state.events.some((e) => e.type === "hold" && e.player === "p1")).toBe(true);
  });
  it("prevents a direct point effect as well as the normal hold point", () => {
    const game = setup(
      { board: [{ cardId: "ogn-066-298", location: "battlefield:0" }] },
      { board: [{ cardId: tianna, location: "battlefield:1" }] },
    );
    nextTurn(game);
    nextTurn(game);
    expect(game.playerOne.state.points).toBe(0);
    expect(game.state.chain).toEqual([]);
  });
  it("rechecks prevention when a point effect resolves after Tianna leaves", () => {
    const game = setup(
      { board: [{ cardId: "ogn-066-298", location: "battlefield:0" }] },
      { hand: ["ogn-104-298"], board: [{ cardId: tianna, location: "battlefield:1" }] },
    );
    nextTurn(game);
    game.playerTwo.endTurn();
    expect(game.state.chain).toHaveLength(1);
    game.pass();
    play(game, "ogn-104-298", [[game.id("p2", tianna)]], "p2");
    expect(game.playerOne.state.points).toBe(1);
    expect(game.playerOne.state.holdPointsThisTurn).toBe(0);
  });
  it("preserves the final-point conquer replacement draw", () => {
    const game = setup(
      { points: 7, board: [{ cardId: unit }] },
      { board: [{ cardId: tianna, location: "battlefield:1" }] },
    );
    conquer(game, game.id("p1", unit));
    expect(game.playerOne.state.points).toBe(7);
    expect(draws(game)).toBe(1);
    expect(game.state.winner).toBeUndefined();
  });
  it("does not prevent its controller's points and uses control instead of ownership", () => {
    const game = setup({
      board: [{ cardId: unit }, { cardId: tianna, owner: "p2", location: "battlefield:1" }],
    });
    conquer(game, game.id("p1", unit));
    expect(game.playerOne.state.points).toBe(1);
    const enemy = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: tianna, owner: "p1", location: "battlefield:1" }] },
    );
    conquer(enemy, enemy.id("p1", unit));
    expect(enemy.playerOne.state.points).toBe(0);
  });
  it("prevents the first burnout point while still recycling and drawing", () => {
    const game = setup(
      { board: [] },
      { deck: [], trash: [unit], board: [{ cardId: tianna, location: "battlefield:1" }] },
    );
    nextTurn(game);
    expect(game.playerOne.state.points).toBe(0);
    expect(game.playerTwo.state.hand).toHaveLength(1);
    expect(game.state.events.filter((e) => e.type === "burnout")).toHaveLength(1);
  });
  it("cannot prevent later consecutive burnout points or their immediate victory", () => {
    const game = setup({}, { deck: [], board: [{ cardId: tianna, location: "battlefield:1" }] });
    game.playerOne.endTurn();
    expect(game.playerOne.state.points).toBe(8);
    expect(game.state.winner).toBe("p1");
    expect(game.state.events.filter((e) => e.type === "burnout")).toHaveLength(9);
  });
  it("retains Deflect against an enemy targeted spell", () => {
    const game = setup({ hand: ["ogn-058-298"] }, { board: [{ cardId: tianna }] });
    fund(game, "ogn-058-298");
    const action = {
      type: "play" as const,
      card: game.id("p1", "ogn-058-298"),
      targets: [[game.id("p2", tianna)]],
    };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.fury);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
  });
});
describe("Forgotten Monument prevents scoring before a player's third turn", () => {
  it("gives control without conquer points, history, or conquer triggers", () => {
    const game = setup({ board: [{ cardId: kaisa }] }, {}, monument);
    conquer(game, game.id("p1", kaisa));
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.playerOne.state.points).toBe(0);
    expect(game.playerOne.state.scored).toEqual([]);
    expect(game.playerOne.state.conqueredThisTurn ?? []).toEqual([]);
    expect(draws(game)).toBe(0);
    expect(game.state.events.some((e) => e.type === "conquer")).toBe(false);
  });
  it("also prevents a final-point draw and hold triggers before turn three", () => {
    const game = setup({ points: 7, board: [{ cardId: "sfd-027-221" }] }, {}, monument);
    conquer(game, game.id("p1", "sfd-027-221"));
    expect(draws(game)).toBe(0);
    nextTurn(game);
    nextTurn(game);
    expect(draws(game)).toBe(1);
    expect(game.playerOne.state.points).toBe(7);
    expect(game.state.events.some((e) => e.type === "hold" && e.player === "p1")).toBe(false);
    expect(game.state.winner).toBeUndefined();
  });
  it.each(["p1", "p2"] as const)("allows %s to hold on their own third turn", (player) => {
    const fixture = { board: [{ cardId: "sfd-027-221", location: "battlefield:0" as Location }] };
    const game = setup(player === "p1" ? fixture : {}, player === "p2" ? fixture : {}, monument);
    while (game.asPlayer(player).state.turns < 3) {
      nextTurn(game);
      if (game.asPlayer(player).state.turns < 3) expect(game.asPlayer(player).state.points).toBe(0);
    }
    expect(game.asPlayer(player).state.points).toBe(1);
    expect(game.asPlayer(player).state.holdPointsThisTurn).toBe(1);
    expect(draws(game, player)).toBe(4);
  });
  it("allows an unrelated direct point while still preventing conquest", () => {
    const game = setup(
      { hand: ["ogn-146-298", "ogn-146-298"], board: [{ cardId: "ogn-205-298" }] },
      {},
      monument,
    );
    const id = game.id("p1", "ogn-205-298");
    conquer(game, id);
    play(game, "ogn-146-298", [[id]]);
    game.playerOne.move([id], "p1:base");
    play(game, "ogn-146-298", [[id]]);
    conquer(game, id);
    expect(game.playerOne.state.points).toBe(1);
    expect(game.playerOne.state.conqueredThisTurn ?? []).toEqual([]);
  });
});
describe("Needlessly Large Yordle discounts actual hold points", () => {
  it.each([0, 1, 2])("reduces Energy and Calm Power for %i hold points", (count) => {
    const game = setup({
      hand: [yordle],
      board: Array.from({ length: count }, (_, i) => ({
        cardId: unit,
        location: `battlefield:${i}` as Location,
      })),
    });
    nextTurn(game);
    nextTurn(game);
    expect(game.playerOne.state.holdPointsThisTurn).toBe(count);
    const id = game.id("p1", yordle);
    game.playerOne.energy(10 - 2 * count);
    game.playerOne.power(runes.calm, 2 - count);
    game.playerOne.expectFailure({ type: "play", card: id });
    game.playerOne.power(runes.calm);
    game.playerOne.play(id);
    expect(game.playerOne.state.energy).toBe(0);
    expect(keyword(game.state, game.card(id), "tank")).toBe(1);
    expect(keyword(game.state, game.card(id), "shield")).toBe(5);
  });
  it("excludes bonus points from hold triggers", () => {
    const game = setup({
      hand: [yordle],
      board: [{ cardId: "ogn-066-298", location: "battlefield:0" }],
    });
    nextTurn(game);
    nextTurn(game);
    expect(game.playerOne.state.points).toBe(2);
    expect(game.playerOne.state.holdPointsThisTurn).toBe(1);
    game.playerOne.energy(8);
    game.playerOne.power(runes.calm, 2);
    game.playerOne.play(game.id("p1", yordle));
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("gets no discount for a point prevented by Tianna", () => {
    const game = setup(
      { hand: [yordle], board: [{ cardId: unit, location: "battlefield:0" }] },
      { board: [{ cardId: tianna, location: "battlefield:1" }] },
    );
    nextTurn(game);
    nextTurn(game);
    game.playerOne.energy(8);
    game.playerOne.power(runes.calm, 2);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", yordle) });
    game.playerOne.energy(2);
    game.playerOne.power(runes.calm);
    game.playerOne.play(game.id("p1", yordle));
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("clears hold history next turn and projects it publicly with JSON continuation", () => {
    const game = setup({ board: [{ cardId: unit, location: "battlefield:0" }] });
    nextTurn(game);
    nextTurn(game);
    expect(projectGame(game.state).players.p1.holdPointsThisTurn).toBe(1);
    const state = game.state,
      action = { type: "endTurn" as const };
    const replay = applyAction(JSON.parse(JSON.stringify(state)), "p1", action);
    game.act("p1", action);
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    expect(game.playerOne.state.holdPointsThisTurn).toBe(0);
  });
  it("has ten Might while defending, with Tank assignment priority", () => {
    const game = setup(
      { board: [{ cardId: "ogn-088-298" }] },
      {
        board: [
          { cardId: yordle, location: "battlefield:0" },
          { cardId: unit, location: "battlefield:0" },
        ],
      },
    );
    const id = game.id("p2", yordle),
      other = game.id("p2", unit);
    expect(game.might(id)).toBe(5);
    game.playerOne.move([game.id("p1", "ogn-088-298")], "battlefield:0");
    expect(game.might(id)).toBe(10);
    game.pass();
    game.pass();
    game.playerOne.expectFailure({ type: "assignDamage", order: [other, id] });
    game.playerOne.assignDamage([id, other]);
  });
});
