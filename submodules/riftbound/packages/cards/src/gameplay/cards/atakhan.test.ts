import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const atakhan = "unl-170-219",
  sacrifice = "ogn-015-298",
  small = "ogn-044-298",
  unit = "unl-025-219";
const runes = testRunes;
const resources = () => runeBoard(8);
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function start(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  if (game.state.priority !== player) game.pass();
  const cost = getGameplayCard(id).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, id, "hand"), { targets });
}
function cast(
  game: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  start(game, id, targets, player);
  game.settle({ triggerOrder: "listed" });
}

function fund(game: RiftboundTestEngine, energy: number, power: number) {
  game.playerOne.energy(energy);
  if (power) game.playerOne.power(runes.order, power);
}
function action(game: RiftboundTestEngine, paid?: string) {
  return {
    type: "play" as const,
    card: game.id("p1", atakhan, "hand"),
    ...(paid ? { costs: [[paid]] } : {}),
  };
}
describe("Atakhan, Unleashed", () => {
  it("can pay its full printed cost without sacrificing a unit", () => {
    const game = setup({ hand: [atakhan], board: [{ cardId: sacrifice }] });
    fund(game, 10, 3);
    game.act("p1", action(game));
    expect(game.ids("p1", sacrifice, "board")).toHaveLength(1);
    expect(game.card(game.id("p1", atakhan, "board"))).toMatchObject({
      location: "p1:base",
      ready: false,
    });
  });
  it("reduces each component by the sacrificed unit's printed cost regardless of its domain or Might", () => {
    const game = setup({ hand: [atakhan], board: [{ cardId: sacrifice, buff: 1 }] });
    const paid = game.id("p1", sacrifice, "board"),
      play = action(game, paid);
    fund(game, 5, 1);
    game.playerOne.power(runes.fury);
    game.playerOne.expectFailure(play);
    game.playerOne.energy(1);
    game.playerOne.expectFailure(play);
    game.playerOne.power(runes.order);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(play));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", play).ok).toBe(true);
    game.act("p1", play);
    expect(game.card(paid).zone).toBe("trash");
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("can reduce both resource components to zero", () => {
    const game = setup({ hand: [atakhan], board: [{ cardId: atakhan }] });
    const paid = game.id("p1", atakhan, "board"),
      entering = game.id("p1", atakhan, "hand");
    game.act("p1", action(game, paid));
    expect(game.card(paid).zone).toBe("trash");
    expect(game.card(entering).zone).toBe("board");
  });
  it("uses printed cost rather than the discounted amount previously paid", () => {
    const hopeful = "ogn-012-298";
    const game = setup({ hand: [small, hopeful, atakhan] });
    cast(game, small);
    game.playerOne.energy(2);
    game.playerOne.play(game.id("p1", hopeful, "hand"));
    fund(game, 6, 3);
    game.act("p1", action(game, game.id("p1", hopeful, "board")));
    expect(game.ids("p1", atakhan, "board")).toHaveLength(1);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("does not trade excess Power discounts for missing Energy", () => {
    const highPower = "ogn-188-298";
    const game = setup({ hand: [atakhan], board: [{ cardId: highPower }] });
    fund(game, 5, 1);
    const play = action(game, game.id("p1", highPower, "board"));
    game.playerOne.expectFailure(play);
    game.playerOne.energy(1);
    game.act("p1", play);
  });
  it("rejects a non-unit, an opposing unit, a hand card, and multiple sacrifices atomically", () => {
    const gear = "ogn-032-298";
    const game = setup(
      { hand: [atakhan, sacrifice], board: [{ cardId: sacrifice }, { cardId: gear }] },
      { board: [{ cardId: sacrifice }] },
    );
    fund(game, 10, 3);
    for (const ids of [
      [game.id("p1", gear, "board")],
      [game.id("p2", sacrifice, "board")],
      [game.id("p1", sacrifice, "hand")],
      [game.id("p1", sacrifice, "board"), game.id("p1", sacrifice, "board")],
    ])
      game.playerOne.expectFailure({ ...action(game), costs: [ids] });
    expect(game.ids("p1", sacrifice, "board")).toHaveLength(1);
    expect(game.playerOne.state.energy).toBe(10);
  });
  it("retains the discount if Hourglass replaces the sacrifice", () => {
    const hourglass = "ogn-077-298";
    const game = setup({ hand: [atakhan], board: [{ cardId: sacrifice }, { cardId: hourglass }] });
    fund(game, 6, 2);
    game.act("p1", action(game, game.id("p1", sacrifice, "board")));
    expect(game.ids("p1", sacrifice, "board")).toHaveLength(1);
    expect(game.ids("p1", hourglass, "trash")).toHaveLength(1);
    expect(game.ids("p1", atakhan, "board")).toHaveLength(1);
  });
  it("keeps Accelerate's ready entry when its optional sacrifice kills the granting Breacher", () => {
    const resurrection = "unl-142-219",
      breacher = "sfd-029-221";
    const game = setup({
      hand: [resurrection],
      trash: [atakhan],
      board: [{ cardId: atakhan }, { cardId: breacher }],
    });
    const entering = game.id("p1", atakhan, "trash"),
      paid = game.id("p1", breacher, "board");
    game.playerOne.energy(2);
    game.playerOne.power(runes.chaos);
    game.playerOne.play(game.id("p1", resurrection), {
      targets: [[entering]],
      costs: [[game.id("p1", atakhan, "board")]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt?.type).toBe("finalizePlay");
    const play = { type: "play" as const, card: entering, accelerate: true, costs: [[paid]] };
    game.playerOne.expectFailure(play);
    game.playerOne.power(runes.order);
    game.act("p1", play);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(paid).zone).toBe("trash");
    expect(game.card(entering)).toMatchObject({ zone: "board", ready: true });
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("Ganks and lets the defender choose exactly one of their units here on resolution", () => {
    const game = setup(
      { board: [{ cardId: atakhan, location: "battlefield:0" }] },
      {
        board: [
          { cardId: small, location: "battlefield:1" },
          { cardId: unit, location: "battlefield:1" },
          { cardId: sacrifice },
        ],
      },
    );
    const attacker = game.id("p1", atakhan, "board"),
      a = game.id("p2", small, "board"),
      b = game.id("p2", unit, "board");
    game.playerOne.move([attacker], "battlefield:1");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.prompt).toMatchObject({ type: "selectCards", player: "p2", min: 1, max: 1 });
    if (game.state.prompt?.type !== "selectCards") throw new Error("Expected defender choice");
    expect(game.state.prompt.options.sort()).toEqual([a, b].sort());
    game.playerOne.expectFailure({ type: "chooseCards", cards: [a] });
    game.playerTwo.expectFailure({ type: "chooseCards", cards: [] });
    game.playerTwo.expectFailure({
      type: "chooseCards",
      cards: [game.id("p2", sacrifice, "board")],
    });
    game.playerTwo.chooseCards([a]);
    expect(game.card(a).zone).toBe("trash");
    expect(game.card(b).zone).toBe("board");
  });
  it("does not kill at the old battlefield when Atakhan returns to hand before its trigger resolves", () => {
    const retreat = "ogn-104-298";
    const game = setup(
      { hand: [retreat], board: [{ cardId: atakhan }] },
      { board: [{ cardId: small, location: "battlefield:0" }] },
    );
    const attacker = game.id("p1", atakhan, "board");
    game.playerOne.move([attacker], "battlefield:0");
    cast(game, retreat, [[attacker]]);
    expect(game.card(attacker).zone).toBe("hand");
    expect(game.ids("p2", small, "board")).toHaveLength(1);
    expect(game.state.prompt?.type).not.toBe("selectCards");
  });
  it("does nothing if all defending units leave before the attack trigger resolves", () => {
    const flash = "ogs-011-024";
    const game = setup(
      { board: [{ cardId: atakhan }] },
      { hand: [flash], board: [{ cardId: small, location: "battlefield:0" }] },
    );
    game.playerOne.move([game.id("p1", atakhan, "board")], "battlefield:0");
    const defender = game.id("p2", small, "board");
    cast(game, flash, [[defender]], "p2");
    expect(game.card(defender)).toMatchObject({ zone: "board", location: "p2:base" });
    expect(game.state.prompt?.type).not.toBe("selectCards");
  });
});
