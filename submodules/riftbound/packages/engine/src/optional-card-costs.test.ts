import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { RiftboundTestEngine, applyAction, suggestedActions } from "./index.ts";
import type { PlayerFixture, PlayerId } from "./index.ts";
const bard = "sfd-079-221",
  punk = "sfd-160-221",
  gold = "sfd-t03",
  legend = "ogn-247-298",
  gear = "sfd-095-221",
  unit = "ogn-219-298";
const runes = {
  fury: "ogn-007-298",
  calm: "ogn-042-298",
  mind: "ogn-089-298",
  body: "ogn-126-298",
  chaos: "ogn-166-298",
  order: "ogn-214-298",
};
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () =>
    Object.values(runes).flatMap((cardId) => Array.from({ length: 12 }, () => ({ cardId })));
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}

function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(card).cost;
  game.asPlayer(player).energy(cost.energy);
  if (cost.power) game.asPlayer(player).power(runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  game.settle({ triggerOrder: "listed" });
}

function paidPlay(game: RiftboundTestEngine, card: string, payment?: string) {
  const cost = getGameplayCard(card).cost;
  game.playerOne.energy(cost.energy);
  if (cost.power) game.playerOne.power(runes[cost.domains[0]], cost.power);
  game.playerOne.play(game.id("p1", card, "hand"), { costs: payment ? [[payment]] : [] });
  game.settle({ triggerOrder: "listed" });
}
function target(
  game: RiftboundTestEngine,
  ids: string[],
  destination?: "battlefield:0" | "battlefield:1",
) {
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  game.act("p1", {
    type: "chooseTargets",
    targets: [ids],
    ...(destination ? { destinations: [destination] } : {}),
  });
}
describe("Bard, Mercurial", () => {
  it("pays with the legend before entering, then moves any chosen friendly units together", () => {
    const game = setup({
      hand: [bard],
      legend,
      board: [{ cardId: unit }, { cardId: "ogn-044-298", location: "battlefield:1", ready: false }],
    });
    const payment = game.id("p1", legend),
      source = game.id("p1", bard),
      own = game.id("p1", unit),
      other = game.id("p1", "ogn-044-298");
    paidPlay(game, bard, payment);
    expect(game.card(payment).ready).toBe(false);
    expect(game.card(source).zone).toBe("board");
    expect(game.card(source).ready).toBe(false);
    expect(game.playerOne.state.energy).toBe(0);
    expect(
      game.state.events.filter((e) => e.type === "targeted" && e.card === payment),
    ).toHaveLength(0);
    target(game, [source, own, other], "battlefield:0");
    expect(game.card(own).location).toBe("p1:base");
    game.settle({ triggerOrder: "listed" });
    for (const id of [source, own, other]) expect(game.card(id).location).toBe("battlefield:0");
    expect(game.card(own).ready).toBe(true);
    expect(game.card(source).ready).toBe(false);
    expect(game.card(other).ready).toBe(false);
    expect(game.state.events.filter((e) => e.type === "moved")).toHaveLength(3);
  });
  it("can decline the payment without a ready legend and produces no movement trigger", () => {
    const game = setup({ hand: [bard], legend });
    const payment = game.id("p1", legend);
    game.playerOne.activate(payment, 0);
    paidPlay(game, bard);
    expect(game.card(payment).ready).toBe(false);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(game.id("p1", bard)).location).toBe("p1:base");
  });
  it("rejects enemy legends, runes, gear, duplicate payments, and exhausted legends atomically", () => {
    const game = setup({ hand: [bard], legend, board: [{ cardId: gear }] }, { legend });
    game.playerOne.energy(4);
    game.playerOne.power(runes.mind);
    const source = game.id("p1", bard),
      payment = game.id("p1", legend),
      before = game.state;
    for (const ids of [
      [game.id("p2", legend)],
      [game.id("p1", gear)],
      [game.id("p1", runes.mind)],
      [payment, payment],
    ])
      game.playerOne.expectFailure({ type: "play", card: source, costs: [ids] });
    expect(game.state).toEqual(before);
    game.playerOne.activate(payment, 0);
    game.playerOne.expectFailure({ type: "play", card: source, costs: [[payment]] });
  });
  it("does not exhaust the legend if the base cost cannot be paid", () => {
    const game = setup({ hand: [bard], legend });
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", bard),
      costs: [[game.id("p1", legend)]],
    });
    expect(game.state).toEqual(before);
  });
  it("rejects a base and occupied battlefields as destinations without spending the trigger", () => {
    const game = setup(
      { hand: [bard], legend, board: [{ cardId: unit, location: "battlefield:1" }] },
      { board: [{ cardId: unit, location: "battlefield:0" }] },
    );
    paidPlay(game, bard, game.id("p1", legend));
    const source = game.id("p1", bard),
      before = game.state;
    for (const destination of ["p1:base", "p2:base", "battlefield:0", "battlefield:1"] as const)
      game.playerOne.expectFailure({
        type: "chooseTargets",
        targets: [[source]],
        destinations: [destination],
      });
    expect(game.state).toEqual(before);
  });
  it("can choose no units after paying the cost", () => {
    const game = setup({ hand: [bard], legend });
    paidPlay(game, bard, game.id("p1", legend));
    target(game, [], "battlefield:0");
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.some((e) => e.type === "moved")).toBe(false);
    expect(game.card(game.id("p1", legend)).ready).toBe(false);
  });
  it("rejects enemy units and preserves a live target after another returns in response", () => {
    const game = setup(
      { hand: [bard, "ogn-104-298"], legend, board: [{ cardId: unit }] },
      { board: [{ cardId: unit }] },
    );
    paidPlay(game, bard, game.id("p1", legend));
    const source = game.id("p1", bard),
      own = game.id("p1", unit);
    game.playerOne.expectFailure({
      type: "chooseTargets",
      targets: [[game.id("p2", unit)]],
      destinations: ["battlefield:0"],
    });
    target(game, [source, own], "battlefield:0");
    play(game, "ogn-104-298", [[source]]);
    expect(game.card(source).zone).toBe("hand");
    expect(game.card(own).location).toBe("battlefield:0");
  });
  it("suggests the optional payment and serializes the resulting destination choice", () => {
    const game = setup({ hand: [bard], legend });
    game.playerOne.energy(4);
    game.playerOne.power(runes.mind);
    const source = game.id("p1", bard),
      payment = game.id("p1", legend);
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(
      expect.objectContaining({ type: "play", card: source, costs: [[payment]] }),
    );
    game.playerOne.play(source, { costs: [[payment]] });
    const action = {
      type: "chooseTargets" as const,
      targets: [[source]],
      destinations: ["battlefield:0" as const],
    };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
  });
});
describe("Zaun Punk", () => {
  it("can sacrifice attached Equipment without killing its host", () => {
    const game = setup(
      { hand: [punk], board: [{ cardId: gear }, { cardId: unit }] },
      { board: [{ cardId: gold }] },
    );
    const payment = game.id("p1", gear),
      host = game.id("p1", unit);
    game.playerOne.power(runes.body);
    game.playerOne.activate(payment, 0, { targets: [[host]] });
    game.settle({ triggerOrder: "listed" });
    expect(game.card(payment).attachedTo?.id).toBe(host);
    paidPlay(game, punk, payment);
    expect(game.card(payment).zone).toBe("trash");
    expect(game.card(payment).attachedTo).toBeUndefined();
    expect(game.card(host).zone).toBe("board");
    target(game, [game.id("p2", gold)]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(host).zone).toBe("board");
  });
  it("queues a sacrificed Treasure Trove's trigger along with Zaun Punk's play trigger", () => {
    const trove = "ogn-186-298";
    const game = setup(
      { hand: [punk], board: [{ cardId: trove }], runeDeck: [runes.order] },
      { board: [{ cardId: gear }] },
    );
    const payment = game.id("p1", trove),
      victim = game.id("p2", gear);
    paidPlay(game, punk, payment);
    expect(game.card(payment).zone).toBe("trash");
    target(game, [victim]);
    game.settle({ triggerOrder: "listed" });
    expect(game.playerOne.state.hand).toHaveLength(1);
    expect(game.state.events.filter((e) => e.type === "channel")).toHaveLength(1);
    expect(game.card(victim).zone).toBe("trash");
  });

  it("kills its payment before entering and chooses a separate gear for its play trigger", () => {
    const game = setup(
      { hand: [punk], board: [{ cardId: gear, ready: false }] },
      { board: [{ cardId: gear }] },
    );
    const payment = game.id("p1", gear),
      victim = game.id("p2", gear);
    paidPlay(game, punk, payment);
    expect(game.card(payment).zone).toBe("trash");
    expect(game.card(victim).zone).toBe("board");
    expect(game.state.events.some((e) => e.type === "targeted" && e.card === payment)).toBe(false);
    game.playerOne.expectFailure({ type: "chooseTargets", targets: [[payment]] });
    target(game, [victim]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
    expect(game.card(game.id("p1", punk)).zone).toBe("board");
  });
  it("can play without paying, even with no friendly gear", () => {
    const game = setup({ hand: [punk] }, { board: [{ cardId: gear }] });
    paidPlay(game, punk);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.card(game.id("p2", gear)).zone).toBe("board");
  });
  it("can pay a Gold token and kill another friendly gear", () => {
    const game = setup({ hand: [punk], board: [{ cardId: gold }, { cardId: gear }] });
    const payment = game.id("p1", gold),
      victim = game.id("p1", gear);
    paidPlay(game, punk, payment);
    expect(game.card(payment).zone).toBe("removed");
    target(game, [victim]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(victim).zone).toBe("trash");
  });
  it("can pay a controlled gear owned by the opponent", () => {
    const game = setup(
      { hand: [punk], board: [{ cardId: gear, owner: "p2" }] },
      { board: [{ cardId: gold }] },
    );
    const payment = game.id("p1", gear);
    paidPlay(game, punk, payment);
    expect(game.playerTwo.state.trash).toContain(payment);
    target(game, [game.id("p2", gold)]);
    game.settle({ triggerOrder: "listed" });
    expect(game.card(game.id("p2", gold)).zone).toBe("removed");
  });
  it("does not refund its payment when there are no gears left to choose", () => {
    const game = setup({ hand: [punk], board: [{ cardId: gear }] });
    const payment = game.id("p1", gear);
    paidPlay(game, punk, payment);
    expect(game.card(payment).zone).toBe("trash");
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    expect(game.playerOne.state.energy).toBe(0);
  });
  it("rejects enemy, off-board, wrong-kind, and repeated payments atomically", () => {
    const game = setup(
      { hand: [punk, gear], trash: [gear], board: [{ cardId: gear }, { cardId: unit }] },
      { board: [{ cardId: gear }] },
    );
    game.playerOne.energy(3);
    const source = game.id("p1", punk),
      payment = game.id("p1", gear, "board"),
      before = game.state;
    for (const ids of [
      [game.id("p2", gear)],
      [game.id("p1", unit)],
      [game.id("p1", gear, "hand")],
      [game.id("p1", gear, "trash")],
      [payment, payment],
    ])
      game.playerOne.expectFailure({ type: "play", card: source, costs: [ids] });
    expect(game.state).toEqual(before);
  });
  it("does not kill its payment when the printed cost cannot be paid", () => {
    const game = setup({ hand: [punk], board: [{ cardId: gear }] });
    game.playerOne.energy(2);
    const before = game.state;
    game.playerOne.expectFailure({
      type: "play",
      card: game.id("p1", punk),
      costs: [[game.id("p1", gear)]],
    });
    expect(game.state).toEqual(before);
  });
  it("keeps the kill trigger when Zaun Punk leaves in response", () => {
    const game = setup(
      { hand: [punk, "ogn-104-298"], board: [{ cardId: gear }] },
      { board: [{ cardId: gear }] },
    );
    paidPlay(game, punk, game.id("p1", gear));
    const source = game.id("p1", punk),
      victim = game.id("p2", gear);
    target(game, [victim]);
    play(game, "ogn-104-298", [[source]]);
    expect(game.card(source).zone).toBe("hand");
    expect(game.card(victim).zone).toBe("trash");
  });
  it("serializes payment and play-trigger finalization without killing the payment twice", () => {
    const game = setup({ hand: [punk], board: [{ cardId: gear }] }, { board: [{ cardId: gear }] });
    game.playerOne.energy(3);
    const payment = game.id("p1", gear),
      source = game.id("p1", punk);
    const action = { type: "play" as const, card: source, costs: [[payment]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    game.act("p1", action);
    const choose = { type: "chooseTargets" as const, targets: [[game.id("p2", gear)]] };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", choose)).toEqual(
      applyAction(game.state, "p1", choose),
    );
    game.act("p1", choose);
    game.settle({ triggerOrder: "listed" });
    expect(game.state.events.filter((e) => e.type === "killed" && e.card === payment)).toHaveLength(
      1,
    );
  });
});
