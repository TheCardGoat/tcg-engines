import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { expectDeflectPayment } from "../testing/keywords.ts";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  keyword,
  might,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const kato = "sfd-112-221",
  unit = "ogn-219-298",
  small = "ogn-044-298",
  dirk = "sfd-009-221",
  armor = "sfd-064-221",
  blade = "sfd-095-221";
const runes = testRunes;
function setup(p1: PlayerFixture, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-297-298"],
  );
}
function settle(game: RiftboundTestEngine) {
  game.settle({ triggerOrder: "listed", maxActions: 100 });
}
function play(
  game: RiftboundTestEngine,
  card: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const cost = getGameplayCard(card).cost;
  game.energy(player, cost.energy);
  if (cost.power) game.power(player, runes[cost.domains[0]], cost.power);
  game.asPlayer(player).play(game.id(player, card, "hand"), { targets });
  settle(game);
}

function start(game: RiftboundTestEngine, ids = [game.id("p1", kato)]) {
  game.playerOne.move(ids, "battlefield:0");
  settle(game);
}
function target(game: RiftboundTestEngine, id: string) {
  expect(game.state.prompt).toMatchObject({ type: "targets", player: "p1" });
  game.playerOne.chooseTargets([[id]]);
}
function equip(game: RiftboundTestEngine, card: string, host = game.id("p1", kato)) {
  const cost = getGameplayCard(card).behavior!.activated![0].cost!;
  if (cost.energy) game.energy("p1", cost.energy);
  if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
  game.playerOne.activate(game.id("p1", card), 0, { targets: [[host]] });
  settle(game);
}
function strength(game: RiftboundTestEngine, id: string) {
  return might(game.state, game.state.cards[id]);
}
function close(game: RiftboundTestEngine) {
  for (let i = 0; i < 10; i++) {
    settle(game);
    if (!game.state.showdown) return;
    game.pass();
  }
  throw new Error("Showdown did not finish");
}
describe("Kato the Arm", () => {
  it("requires extra Power for an enemy spell to target it", () => {
    expectDeflectPayment("sfd-112-221");
  });
  it("gives another friendly unit +3 Might and Deflect until the turn ends", () => {
    const game = setup({ board: [{ cardId: kato }, { cardId: unit }] });
    const source = game.id("p1", kato),
      chosen = game.id("p1", unit);
    start(game);
    target(game, chosen);
    settle(game);
    expect(strength(game, chosen)).toBe(7);
    expect(keyword(game.state, game.state.cards[chosen], "deflect")).toBe(1);
    expect(strength(game, source)).toBe(3);
    expect(keyword(game.state, game.state.cards[source], "deflect")).toBe(1);
    close(game);
    game.playerOne.endTurn();
    settle(game);
    expect(strength(game, chosen)).toBe(4);
    expect(keyword(game.state, game.state.cards[chosen], "deflect")).toBe(0);
  });
  it("enforces the erratum excluding Kato and also rejects enemy units and gear", () => {
    const game = setup(
      { board: [{ cardId: kato }, { cardId: unit }, { cardId: blade }] },
      { board: [{ cardId: unit }] },
    );
    start(game);
    const before = game.state;
    for (const id of [game.id("p1", kato), game.id("p2", unit), game.id("p1", blade)])
      game.playerOne.expectFailure({ type: "chooseTargets", targets: [[id]] });
    expect(game.state).toEqual(before);
    target(game, game.id("p1", unit));
    settle(game);
  });
  it("has no legal trigger when there is no other friendly unit", () => {
    const game = setup({ board: [{ cardId: kato }] });
    start(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
  });
  it("does not trigger on entering a battlefield or moving back to base", () => {
    const game = setup({
      hand: [kato, "ogs-011-024"],
      board: [{ cardId: unit, location: "battlefield:0" }],
    });
    game.energy("p1", 4);
    game.power("p1", runes.body);
    const source = game.id("p1", kato, "hand");
    game.playerOne.play(source, { location: "battlefield:0" });
    settle(game);
    expect(game.state.prompt).toBeUndefined();
    expect(game.state.chain).toHaveLength(0);
    play(game, "ogs-011-024", [[source]]);
    expect(game.state.cards[source].location).toBe("p1:base");
    expect(game.state.prompt).toBeUndefined();
    expect(strength(game, game.id("p1", unit))).toBe(4);
  });
  it("reads a temporary Might increase made in response, then keeps the resulting snapshot", () => {
    const game = setup({
      hand: ["ogn-058-298", "ogn-095-298"],
      board: [{ cardId: kato }, { cardId: unit }],
    });
    const source = game.id("p1", kato),
      chosen = game.id("p1", unit);
    start(game);
    target(game, chosen);
    play(game, "ogn-058-298", [[source]]);
    expect(strength(game, source)).toBe(5);
    expect(strength(game, chosen)).toBe(9);
    play(game, "ogn-095-298", [[source]]);
    expect(strength(game, source)).toBe(4);
    expect(strength(game, chosen)).toBe(9);
  });
  it("copies Equipment keyword values and does not lose them when that Equipment detaches later", () => {
    const game = setup({
      hand: ["sfd-011-221"],
      board: [{ cardId: kato }, { cardId: unit }, { cardId: armor }, { cardId: blade }],
    });
    const source = game.id("p1", kato),
      chosen = game.id("p1", unit);
    equip(game, armor);
    equip(game, blade);
    start(game);
    target(game, chosen);
    settle(game);
    expect(strength(game, chosen)).toBe(9);
    expect(keyword(game.state, game.state.cards[chosen], "shield")).toBe(2);
    play(game, "sfd-011-221", [[source], [game.id("p1", armor)]]);
    game.playerOne.chooseOption(1);
    settle(game);
    expect(keyword(game.state, game.state.cards[source], "shield")).toBe(0);
    expect(keyword(game.state, game.state.cards[chosen], "shield")).toBe(2);
  });
  it("snapshots before staged combat begins, then applies the copied Assault in combat", () => {
    const game = setup(
      { board: [{ cardId: kato }, { cardId: unit }, { cardId: dirk }] },
      { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    );
    const source = game.id("p1", kato),
      chosen = game.id("p1", unit);
    equip(game, dirk);
    start(game, [source, chosen]);
    target(game, chosen);
    settle(game);
    expect(strength(game, source)).toBe(5);
    expect(keyword(game.state, game.state.cards[chosen], "assault")).toBe(2);
    expect(strength(game, chosen)).toBe(9);
  });
  it("includes active Assault in the snapshot when moving into ongoing combat", () => {
    const wind = "ogn-173-298";
    const game = setup(
      { hand: [wind], board: [{ cardId: kato }, { cardId: unit }, { cardId: dirk }] },
      { board: [{ cardId: "ogn-088-298", location: "battlefield:0" }] },
    );
    const source = game.id("p1", kato),
      chosen = game.id("p1", unit);
    equip(game, dirk);
    start(game, [chosen]);
    expect(game.state.showdown?.combat).toBe(true);
    const cost = getGameplayCard(wind).cost;
    game.energy("p1", cost.energy);
    if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
    game.playerOne.play(game.id("p1", wind), {
      targets: [[source]],
      destinations: ["battlefield:0"],
    });
    settle(game);
    target(game, chosen);
    settle(game);
    expect(strength(game, source)).toBe(5);
    expect(keyword(game.state, game.state.cards[chosen], "assault")).toBe(2);
    expect(strength(game, chosen)).toBe(11);
  });
  it("adds copied numeric keywords to keywords the recipient already has", () => {
    const recipient = "ogn-161-298";
    const game = setup({ board: [{ cardId: kato }, { cardId: recipient }] });
    const chosen = game.id("p1", recipient);
    start(game);
    target(game, chosen);
    settle(game);
    expect(keyword(game.state, game.state.cards[chosen], "deflect")).toBe(2);
  });
  it("does not use printed or stale characteristics when Kato leaves before resolution", () => {
    const game = setup({
      hand: ["ogn-104-298"],
      board: [{ cardId: kato }, { cardId: unit }, { cardId: blade }],
    });
    const source = game.id("p1", kato),
      chosen = game.id("p1", unit);
    equip(game, blade);
    start(game);
    target(game, chosen);
    play(game, "ogn-104-298", [[source]]);
    expect(game.state.cards[source].zone).toBe("hand");
    expect(strength(game, chosen)).toBe(4);
    expect(keyword(game.state, game.state.cards[chosen], "deflect")).toBe(0);
  });
  it("still reads Kato after a response moves him to base", () => {
    const game = setup({ hand: ["ogs-011-024"], board: [{ cardId: kato }, { cardId: unit }] });
    const source = game.id("p1", kato),
      chosen = game.id("p1", unit);
    start(game);
    target(game, chosen);
    play(game, "ogs-011-024", [[source]]);
    expect(game.state.cards[source].location).toBe("p1:base");
    expect(strength(game, chosen)).toBe(7);
  });
  it("does not grant to a chosen unit that leaves in response", () => {
    const game = setup({ hand: ["ogn-104-298"], board: [{ cardId: kato }, { cardId: unit }] });
    const chosen = game.id("p1", unit);
    start(game);
    target(game, chosen);
    play(game, "ogn-104-298", [[chosen]]);
    expect(game.state.cards[chosen]).toMatchObject({ zone: "hand", modifiers: [], granted: {} });
  });
  it("stacks independent snapshots when another effect moves Kato to a second battlefield", () => {
    const wind = "ogn-173-298";
    const game = setup({ hand: [wind], board: [{ cardId: kato }, { cardId: unit }] });
    const source = game.id("p1", kato),
      chosen = game.id("p1", unit);
    start(game);
    target(game, chosen);
    settle(game);
    close(game);
    const cost = getGameplayCard(wind).cost;
    game.energy("p1", cost.energy);
    if (cost.power) game.power("p1", runes[cost.domains[0]], cost.power);
    game.playerOne.play(game.id("p1", wind), {
      targets: [[source]],
      destinations: ["battlefield:1"],
    });
    settle(game);
    target(game, chosen);
    settle(game);
    expect(strength(game, chosen)).toBe(10);
    expect(keyword(game.state, game.state.cards[chosen], "deflect")).toBe(2);
  });
  it("preserves choices and computed grants through JSON continuation", () => {
    const game = setup({ board: [{ cardId: kato, buff: 1 }, { cardId: small }] });
    const chosen = game.id("p1", small);
    start(game);
    const action = { type: "chooseTargets" as const, targets: [[chosen]] };
    expect([...suggestedActions(game.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), "p1", action)).toEqual(
      applyAction(game.state, "p1", action),
    );
    game.act("p1", action);
    game.pass();
    const pass = { type: "pass" as const };
    expect(applyAction(JSON.parse(JSON.stringify(game.state)), game.state.priority, pass)).toEqual(
      applyAction(game.state, game.state.priority, pass),
    );
    settle(game);
    expect(strength(game, chosen)).toBe(6);
  });
});
