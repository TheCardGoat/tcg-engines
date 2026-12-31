import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions, projectGame } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const legion = "unl-025-219",
  loyalty = "unl-168-219",
  poro = "ogn-013-298",
  discipline = "ogn-058-298",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  big = "ogn-088-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
const resources = () =>
  Object.values(runes).flatMap((cardId) => Array.from({ length: 8 }, () => ({ cardId })));
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-280-298"],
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

function fundLegion(game: RiftboundTestEngine) {
  game.playerOne.energy(3);
  game.playerOne.power(runes.fury);
}
function resurrect(game: RiftboundTestEngine, card: string, accelerate = false) {
  expect(game.state.prompt?.type).toBe("finalizePlay");
  game.playerOne.play(card, { accelerate });
  game.settle({ triggerOrder: "listed" });
}
describe("Undying Legion", () => {
  it("plays normally from hand without Legion or an additional Power cost", () => {
    const game = setup({ hand: [legion] });
    cast(game, legion);
    expect(game.card(game.id("p1", legion, "board"))).toMatchObject({
      location: "p1:base",
      ready: false,
    });
  });
  it("rejects direct trash play before another card finalizes", () => {
    const game = setup({ trash: [legion] });
    fundLegion(game);
    const action = { type: "play" as const, card: game.id("p1", legion, "trash") };
    game.playerOne.expectFailure(action);
    expect([...suggestedActions(game.state, "p1")]).not.toContainEqual(
      expect.objectContaining(action),
    );
  });
  it("requires three Energy and Fury Power after another card finalizes", () => {
    const game = setup({ hand: [small], trash: [legion] });
    cast(game, small);
    const card = game.id("p1", legion, "trash"),
      action = { type: "play" as const, card };
    game.playerOne.energy(3);
    game.playerOne.power(runes.calm);
    game.playerOne.expectFailure(action);
    game.playerOne.power(runes.fury);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    const result = applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(result.ok).toBe(true);
    expect(game.card(card)).toMatchObject({
      zone: "board",
      location: "p1:base",
      ready: false,
    });
    expect(game.playerOne.state.trash).not.toContain(card);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("counts a countered spell as the other finalized card", () => {
    const wall = "ogn-064-298";
    const game = setup(
      { hand: [discipline], trash: [legion], board: [{ cardId: unit }] },
      { hand: [wall] },
    );
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    const spell = game.id("p1", discipline);
    cast(game, wall, [[spell]], "p2");
    expect(game.playerOne.state.played).toBe(0);
    fundLegion(game);
    game.playerOne.play(game.id("p1", legion, "trash"));
    expect(game.ids("p1", legion, "board")).toHaveLength(1);
  });
  it("cannot use its own previous play as the other card", () => {
    const blade = "sfd-178-221";
    const game = setup({ hand: [legion], board: [{ cardId: blade }] });
    cast(game, legion);
    const card = game.id("p1", legion, "board");
    game.playerOne.power(runes.order);
    game.playerOne.activate(game.id("p1", blade, "board"), 0, {
      targets: [[card]],
      costs: [[card]],
    });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(card).zone).toBe("trash");
    fundLegion(game);
    game.playerOne.expectFailure({ type: "play", card });
  });
  it("retains normal timing and does not grant generic trash permissions", () => {
    const game = setup({ hand: [discipline], trash: [legion, small], board: [{ cardId: unit }] });
    start(game, discipline, [[game.id("p1", unit, "board")]]);
    fundLegion(game);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", legion, "trash") });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", small, "trash") });
    game.playerOne.play(game.id("p1", legion, "trash"));
  });
  it("resets Legion at turn boundaries and rejects another player's trash", () => {
    const game = setup({ hand: [small], trash: [legion] }, { trash: [legion] });
    cast(game, small);
    fundLegion(game);
    game.playerOne.expectFailure({ type: "play", card: game.id("p2", legion, "trash") });
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    game.playerTwo.endTurn();
    game.settle({ triggerOrder: "listed" });
    fundLegion(game);
    game.playerOne.expectFailure({ type: "play", card: game.id("p1", legion, "trash") });
  });
  it("can pay non-hand Accelerate independently of its trash cost", () => {
    const breacher = "sfd-029-221";
    const game = setup({ hand: [small], trash: [legion], board: [{ cardId: breacher }] });
    cast(game, small);
    fundLegion(game);
    const card = game.id("p1", legion, "trash"),
      action = { type: "play" as const, card, accelerate: true };
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    game.playerOne.power(runes.fury);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(card).ready).toBe(true);
  });
});

describe("Undying Loyalty", () => {
  it.each([poro, "ogn-216-298", "sfd-159-221", "unl-036-219", "unl-137-219"])(
    "discounts for the chosen %s and ignores the returned unit's base costs",
    (cardId) => {
      const game = setup({ hand: [loyalty], trash: [cardId] });
      const card = game.id("p1", cardId, "trash"),
        spell = game.id("p1", loyalty, "hand");
      game.playerOne.expectFailure({ type: "play", card: spell, targets: [[card]] });
      game.playerOne.power(runes.order);
      game.playerOne.play(spell, { targets: [[card]] });
      game.settle({ triggerOrder: "listed" });
      resurrect(game, card);
      expect(game.card(card)).toMatchObject({
        zone: "board",
        location: "p1:base",
        ready: false,
      });
      expect(game.playerOne.state.energy).toBe(0);
    },
  );
  it("requires the full spell Energy for a non-pet and still offers normal additional play costs", () => {
    const game = setup({ hand: [loyalty], trash: [small] });
    const card = game.id("p1", small, "trash"),
      spell = game.id("p1", loyalty, "hand");
    game.playerOne.power(runes.order);
    game.playerOne.energy(1);
    game.playerOne.expectFailure({ type: "play", card: spell, targets: [[card]] });
    game.playerOne.energy(1);
    game.playerOne.play(spell, { targets: [[card]] });
    game.settle({ triggerOrder: "listed" });
    resurrect(game, card);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("rejects cards in other zones, opposing trash, non-units and units above the printed cost cap", () => {
    const game = setup(
      { hand: [loyalty, poro], trash: [legion, "ogn-032-298", big], board: [{ cardId: poro }] },
      { trash: [poro] },
    );
    game.playerOne.energy(2);
    game.playerOne.power(runes.order);
    const spell = game.id("p1", loyalty, "hand"),
      invalid = [
        game.id("p1", poro, "hand"),
        game.id("p1", poro, "board"),
        game.id("p2", poro, "trash"),
        ...game.playerOne.state.trash,
      ];
    for (const target of invalid)
      game.playerOne.expectFailure({ type: "play", card: spell, targets: [[target]] });
  });
  it("ignores base Power but still charges separately for Accelerate", () => {
    const pet = "unl-137-219",
      breacher = "sfd-029-221";
    const game = setup({ hand: [loyalty], trash: [pet], board: [{ cardId: breacher }] });
    const card = game.id("p1", pet, "trash");
    game.playerOne.power(runes.order);
    game.playerOne.play(game.id("p1", loyalty, "hand"), { targets: [[card]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.expectFailure({ type: "play", card, accelerate: true });
    game.playerOne.energy(1);
    game.playerOne.power(runes.chaos);
    resurrect(game, card, true);
    expect(game.card(card).ready).toBe(true);
  });
  it("applies the tag discount once across repeated target choices", () => {
    const portal = "sfd-078-221";
    const game = setup({
      hand: [loyalty],
      trash: [poro, "sfd-159-221"],
      board: [{ cardId: portal }],
    });
    game.playerOne.power(runes.order);
    game.playerOne.activate(game.id("p1", portal, "board"), 0);
    game.settle({ triggerOrder: "listed" });
    const first = game.id("p1", poro, "trash"),
      second = game.id("p1", "sfd-159-221", "trash"),
      action = {
        type: "play" as const,
        card: game.id("p1", loyalty, "hand"),
        targets: [[first], [second]],
        repeat: [0],
      };
    game.playerOne.power(runes.order, 2);
    game.playerOne.energy(1);
    game.playerOne.expectFailure(action);
    game.playerOne.energy(1);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action).ok).toBe(true);
    game.act("p1", action);
    game.settle({ triggerOrder: "listed" });
    resurrect(game, first);
    resurrect(game, second);
    expect(game.playerOne.state.energy).toBe(0);
  });
});
