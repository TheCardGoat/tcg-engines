import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const quartermaster = "sfd-044-221",
  dais = "sfd-207-221",
  unit = "ogn-219-298",
  gear = "sfd-095-221",
  gold = "sfd-t03",
  soldier = "token:sand-soldier";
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
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}, field = "ogn-278-298") {
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    [field, "ogn-278-298"],
  );
}

function conquer(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  game.asPlayer(player).move([id], "battlefield:0");
  game.pass();
  game.pass();
}
function payDais(game: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  expect(game.state.prompt?.type).toBe("targets");
  game.asPlayer(player).chooseTargets([], { costs: [[id]], payCost: true });
}
function cast(game: RiftboundTestEngine, id: string, targets: string[][]) {
  const cost = getGameplayCard(id).cost;
  game.playerOne.energy(cost.energy);
  if (cost.power) game.playerOne.power(runes[cost.domains[0]], cost.power);
  game.playerOne.play(game.id("p1", id, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}
const soldiers = (game: RiftboundTestEngine) =>
  Object.values(game.state.cards).filter((c) => c.cardId === soldier && c.zone === "board");

describe("Legion Quartermaster's mandatory return cost", () => {
  it("queues Treasure Trove's leave-board trigger after returning it as payment", () => {
    const game = setup({
      hand: [quartermaster],
      runeDeck: [runes.chaos],
      board: [{ cardId: "ogn-186-298" }],
    });
    const payment = game.id("p1", "ogn-186-298"),
      played = game.id("p1", quartermaster);
    game.playerOne.energy(3);
    game.playerOne.play(played, { costs: [[payment]] });
    expect(game.card(played).zone).toBe("board");
    expect(game.card(payment).zone).toBe("hand");
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].source.id).toBe(payment);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(2);
    expect(game.state.events.filter((e) => e.type === "channel")).toHaveLength(1);
  });
  it("returns gear before entering and consumes exactly its printed Energy", () => {
    const game = setup({ hand: [quartermaster], board: [{ cardId: gear, ready: false }] });
    const id = game.id("p1", quartermaster),
      payment = game.id("p1", gear);
    game.playerOne.energy(3);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: id, costs: [[payment]] }),
    );
    game.playerOne.play(id, { costs: [[payment]] });
    expect(game.card(payment).zone).toBe("hand");
    expect(game.card(payment).attachedTo).toBeUndefined();
    expect(game.card(id)).toMatchObject({ zone: "board", ready: false });
    expect(game.playerOne.state.energy).toBe(0);
    expect(
      game.state.events.filter(
        (e) => e.card === payment && ["killed", "discarded", "targeted"].includes(e.type),
      ),
    ).toEqual([]);
  });
  it("rejects missing, repeated, excess, wrong-kind, enemy, and off-board payments atomically", () => {
    const game = setup(
      { hand: [quartermaster, gear], trash: [gear], board: [{ cardId: gear }, { cardId: unit }] },
      { board: [{ cardId: gear }] },
    );
    game.playerOne.energy(3);
    const id = game.id("p1", quartermaster),
      payment = game.id("p1", gear, "board"),
      before = game.state;
    for (const costs of [
      [],
      [[]],
      [[payment, payment]],
      [[payment, game.id("p1", unit)]],
      [[game.id("p2", gear)]],
      [[game.id("p1", gear, "hand")]],
      [[game.id("p1", gear, "trash")]],
      [[game.id("p1", runes.calm)]],
      [[id]],
    ])
      game.playerOne.expectFailure({ type: "play", card: id, costs });
    expect(game.state).toEqual(before);
  });
  it("cannot substitute a target choice for the return payment", () => {
    const game = setup({ hand: [quartermaster], board: [{ cardId: gear }] });
    game.playerOne.energy(3);
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", quartermaster),
      targets: [[game.id("p1", gear)]],
    });
  });
  it("does not return gear if there is insufficient Energy", () => {
    const game = setup({ hand: [quartermaster], board: [{ cardId: gear }] });
    game.playerOne.energy(2);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", quartermaster),
      costs: [[game.id("p1", gear)]],
    });
    expect(game.state).toEqual(before);
  });
  it("allows Gold tokens to pay; the token ceases to exist outside the board", () => {
    const game = setup({ hand: [quartermaster], board: [{ cardId: gold }] });
    game.playerOne.energy(3);
    const payment = game.id("p1", gold);
    game.playerOne.play(game.id("p1", quartermaster), { costs: [[payment]] });
    expect(game.card(payment).zone).toBe("removed");
    expect(game.playerOne.state.hand).toEqual([]);
  });
  it("returns a controlled but opponent-owned gear to its owner's hand", () => {
    const game = setup({ hand: [quartermaster], board: [{ cardId: gear, owner: "p2" }] });
    game.playerOne.energy(3);
    const payment = game.id("p1", gear);
    game.playerOne.play(game.id("p1", quartermaster), { costs: [[payment]] });
    expect(game.playerTwo.state.hand).toEqual([payment]);
    expect(game.card(payment).controller).toBe("p2");
  });
  it("can return attached Equipment, detaching it without returning its host", () => {
    const game = setup({ hand: [quartermaster], board: [{ cardId: unit }, { cardId: gear }] });
    const host = game.id("p1", unit),
      payment = game.id("p1", gear);
    game.playerOne.power(runes.body);
    game.playerOne.activate(payment, 0, { targets: [[host]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(3);
    game.playerOne.play(game.id("p1", quartermaster), { costs: [[payment]] });
    expect(game.card(payment).zone).toBe("hand");
    expect(game.card(payment).attachedTo).toBeUndefined();
    expect(game.card(host).zone).toBe("board");
  });
  it("still requires the return cost when Arcane Shift ignores the base cost", () => {
    const game = setup(
      { hand: ["sfd-200-221"], board: [{ cardId: quartermaster }, { cardId: gear }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    const id = game.id("p1", quartermaster),
      payment = game.id("p1", gear);
    cast(game, "sfd-200-221", [[id], [game.id("p2", unit)]]);
    expect(game.state.prompt?.type).toBe("finalizePlay");
    expect(game.card(id).zone).toBe("chain");
    expect(game.state.prompt).toMatchObject({ pending: { original: { zone: "banished" } } });
    game.playerOne.expectFailure({ type: "play", card: id });
    expect(game.playerOne.state.energy).toBe(0);
    game.playerOne.play(id, { costs: [[payment]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("board");
    expect(game.card(payment).zone).toBe("hand");
    expect(game.playerOne.state.energy).toBe(0);
  });
});

describe("Emperor's Dais charges its returned unit during finalization", () => {
  it("returns the unit before responses and plays its Sand Soldier only on resolution", () => {
    const game = setup({ board: [{ cardId: unit }] }, {}, dais);
    const id = game.id("p1", unit);
    game.playerOne.energy(1);
    conquer(game, id);
    expect(game.state.prompt).toMatchObject({ type: "targets", candidates: [] });
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "chooseTargets", targets: [], costs: [[id]] }),
    );
    payDais(game, id);
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.energy).toBe(0);
    expect(soldiers(game)).toEqual([]);
    expect(game.state.chain).toHaveLength(1);
    expect(game.state.chain[0].targets).toEqual([]);
    game.settle({ triggerOrder: "listed" });
    expect(soldiers(game)).toHaveLength(1);
    expect(soldiers(game)[0]).toMatchObject({
      location: "battlefield:0",
      ready: false,
      controller: "p1",
    });
    expect(game.state.battlefields[0].controller).toBe("p1");
    expect(game.playerOne.state.points).toBe(1);
  });
  it("requires exactly one friendly unit here and keeps failed payments atomic", () => {
    const game = setup(
      {
        board: [
          { cardId: unit },
          { cardId: "ogn-088-298", location: "battlefield:1" },
          { cardId: gear },
          { cardId: "ogn-044-298" },
        ],
      },
      { board: [{ cardId: unit }] },
      dais,
    );
    const id = game.id("p1", unit);
    game.playerOne.energy(1);
    conquer(game, id);
    const before = game.state;
    for (const costs of [
      [],
      [[]],
      [[id, id]],
      [[game.id("p1", "ogn-088-298")]],
      [[game.id("p1", "ogn-044-298")]],
      [[game.id("p1", gear)]],
      [[game.id("p2", unit)]],
    ])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [], costs, payCost: true });
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[id]],
      costs: [[id]],
      payCost: true,
    });
    expect(game.state).toEqual(before);
  });
  it("does not return its unit if the Energy payment fails", () => {
    const game = setup({ board: [{ cardId: unit }] }, {}, dais);
    const id = game.id("p1", unit);
    conquer(game, id);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [],
      costs: [[id]],
      payCost: true,
    });
    expect(game.state).toEqual(before);
  });
  it("can decline without Energy or a returned unit", () => {
    const game = setup({ board: [{ cardId: unit }] }, {}, dais);
    const id = game.id("p1", unit);
    conquer(game, id);
    game.playerOne.chooseTargets([], { payCost: false });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("board");
    expect(soldiers(game)).toEqual([]);
  });
  it("accepts a token as payment even though it cannot stay in hand", () => {
    const game = setup({ board: [{ cardId: soldier }] }, {}, dais);
    const id = game.id("p1", soldier);
    game.playerOne.energy(1);
    conquer(game, id);
    payDais(game, id);
    expect(game.card(id).zone).toBe("removed");
    game.settle({ triggerOrder: "listed" });
    expect(soldiers(game)).toHaveLength(1);
    expect(soldiers(game)[0].id).not.toBe(id);
  });
  it("uses control for eligibility and ownership for the returned unit's hand", () => {
    const game = setup({ board: [{ cardId: unit, owner: "p2" }] }, {}, dais);
    const id = game.id("p1", unit);
    game.playerOne.energy(1);
    conquer(game, id);
    payDais(game, id);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerTwo.state.hand).toEqual([id]);
    expect(game.playerOne.state.hand).toEqual([]);
    expect(soldiers(game)[0].owner).toBe("p1");
  });
  it("detaches the returned unit's Equipment and recalls it without moving it", () => {
    const game = setup({ board: [{ cardId: unit }, { cardId: gear }] }, {}, dais);
    const id = game.id("p1", unit),
      equipment = game.id("p1", gear);
    game.playerOne.power(runes.body);
    game.playerOne.activate(equipment, 0, { targets: [[id]] });
    game.settle({ triggerOrder: "listed" });
    game.playerOne.energy(1);
    conquer(game, id);
    payDais(game, id);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(equipment)).toMatchObject({ zone: "board", location: "p1:base" });
    expect(game.card(equipment).attachedTo).toBeUndefined();
    expect(game.state.events.filter((e) => e.type === "moved" && e.card === equipment)).toEqual([]);
  });
  it("does not refund its cost if an existing Warden prevents the token play here", () => {
    const game = setup(
      { board: [{ cardId: unit }] },
      { board: [{ cardId: "ogn-070-298", location: "battlefield:1" }] },
      dais,
    );
    const id = game.id("p1", unit);
    game.playerOne.energy(1);
    conquer(game, id);
    payDais(game, id);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(id).zone).toBe("hand");
    expect(game.playerOne.state.energy).toBe(0);
    expect(soldiers(game)).toEqual([]);
    expect(game.state.battlefields[0].controller).toBeUndefined();
  });
  it("supports the opponent conquering this battlefield and JSON continuation of payment", () => {
    const game = setup({}, { board: [{ cardId: unit }] }, dais);
    game.playerOne.endTurn();
    game.settle({ triggerOrder: "listed" });
    const id = game.id("p2", unit, "board");
    game.playerTwo.energy(1);
    conquer(game, id, "p2");
    const state = game.state,
      action = { type: "chooseTargets" as const, targets: [], costs: [[id]], payCost: true };
    const replay = applyAction(JSON.parse(JSON.stringify(state)), "p2", action);
    game.act("p2", action);
    expect(replay.ok).toBe(true);
    if (replay.ok)
      expect(JSON.parse(JSON.stringify(replay.state))).toEqual(
        JSON.parse(JSON.stringify(game.state)),
      );
    game.settle({ triggerOrder: "listed" });
    expect(soldiers(game)[0]).toMatchObject({ controller: "p2", location: "battlefield:0" });
    expect(game.playerTwo.state.hand).toContain(id);
  });
});
