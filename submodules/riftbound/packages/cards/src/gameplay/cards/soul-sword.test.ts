import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  keyword,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerId } from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/test-engine.ts";

const sword = "unl-039-219",
  unit = "ogn-219-298",
  keeper = "unl-203-219";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(6);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-297-298", "ogn-278-298"],
  );
}
function equip(game: RiftboundTestEngine, gear: string, host: string, player: PlayerId = "p1") {
  game.asPlayer(player).power(runes.calm);
  game.asPlayer(player).activate(gear, 0, { targets: [[host]] });
  game.resolveChain();
}
function cast(
  game: RiftboundTestEngine,
  cardId: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(cardId).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, cardId, "hand"), { targets });
  game.resolveChain();
}
function strength(game: RiftboundTestEngine, id: string) {
  return game.might(id);
}

describe("Soul Sword's Level Effect Text", () => {
  it.each([0, 2, 3, 4])("grants its separate printed and Level bonuses at %i XP", (xp) => {
    const game = setup({ xp, board: [{ cardId: sword }, { cardId: unit }] });
    const gear = game.id("p1", sword, "board"),
      host = game.id("p1", unit, "board");
    expect(strength(game, host)).toBe(4);
    expect(keyword(game.state, game.card(gear), "level")).toBe(0);
    equip(game, gear, host);
    expect(strength(game, host)).toBe(xp >= 3 ? 6 : 5);
    expect(keyword(game.state, game.card(host), "level")).toBe(1);
  });
  it("updates immediately when gaining and spending XP crosses the threshold", () => {
    const heirloom = "unl-158-219";
    const game = setup({
      xp: 2,
      legend: keeper,
      hand: [heirloom],
      board: [{ cardId: sword }, { cardId: unit }],
    });
    const host = game.id("p1", unit, "board");
    equip(game, game.id("p1", sword, "board"), host);
    expect(strength(game, host)).toBe(5);
    cast(game, heirloom);
    expect(game.playerOne.state.xp).toBe(3);
    expect(strength(game, host)).toBe(6);
    game.playerOne.activate(game.id("p1", keeper), 0);
    expect(game.playerOne.state.xp).toBe(0);
    expect(strength(game, host)).toBe(5);
    game.resolveChain();
  });
  it("stacks multiple copies of both bonuses", () => {
    const game = setup({ xp: 3, board: [{ cardId: sword }, { cardId: sword }, { cardId: unit }] });
    const host = game.id("p1", unit, "board");
    for (const gear of game.ids("p1", sword, "board")) equip(game, gear, host);
    expect(strength(game, host)).toBe(8);
  });
  it("Gearhead doubles only the base Might Bonus", () => {
    const gearhead = "sfd-068-221";
    const game = setup({ xp: 3, board: [{ cardId: sword }, { cardId: gearhead }] });
    const host = game.id("p1", gearhead, "board");
    equip(game, game.id("p1", sword, "board"), host);
    expect(strength(game, host)).toBe(6); // Printed 3 + doubled base bonus 2 + Effect Text 1.
  });
  it("removes both bonuses when the host leaves and grants them to a new host", () => {
    const retreat = "ogn-104-298";
    const game = setup({
      xp: 3,
      hand: [retreat],
      board: [{ cardId: sword }, { cardId: unit }, { cardId: unit }],
    });
    const gear = game.id("p1", sword, "board"),
      [host, next] = game.ids("p1", unit, "board");
    equip(game, gear, host);
    cast(game, retreat, [[host]]);
    expect(game.card(gear)).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.card(gear).attachedTo).toBeUndefined();
    expect(strength(game, host)).toBe(4);
    expect(keyword(game.state, game.card(host), "level")).toBe(0);
    equip(game, gear, next);
    expect(strength(game, next)).toBe(6);
  });
  it.each([
    [3, 0],
    [0, 3],
  ])(
    "uses the new host controller's XP rather than gear controller's (%i to %i)",
    (originalXp, newXp) => {
      const steal = "ogn-203-298";
      const game = setup(
        { xp: originalXp, board: [{ cardId: sword }, { cardId: unit, location: "battlefield:0" }] },
        { xp: newXp, hand: [steal] },
      );
      const gear = game.id("p1", sword, "board"),
        host = game.id("p1", unit, "board");
      equip(game, gear, host);
      expect(strength(game, host)).toBe(originalXp >= 3 ? 6 : 5);
      game.playerOne.endTurn();
      game.resolveChain();
      cast(game, steal, [[host]], "p2");
      expect(game.card(host).controller).toBe("p2");
      expect(game.card(gear)).toMatchObject({ controller: "p1", attachedTo: { id: host } });
      expect(strength(game, host)).toBe(newXp >= 3 ? 6 : 5);
    },
  );
  it("requires Calm Power and a friendly host and preserves suggested serialized actions", () => {
    const game = setup(
      { xp: 3, board: [{ cardId: sword }, { cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    const gear = game.id("p1", sword, "board"),
      host = game.id("p1", unit, "board");
    const action = { type: "activate" as const, card: gear, ability: 0, targets: [[host]] };
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.body);
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.calm);
    game.playerOne.expectFailure({ ...action, targets: [[game.id("p2", unit, "board")]] });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const resumed = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    expect(JSON.parse(JSON.stringify(resumed.state))).toEqual(
      JSON.parse(JSON.stringify(game.state)),
    );
    game.resolveChain();
    expect(strength(game, host)).toBe(6);
  });
});
