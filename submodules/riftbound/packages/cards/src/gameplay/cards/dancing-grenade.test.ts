import { testRunes, runeBoard } from "../../../../engine/src/index.ts";
import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
  projectGame,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture, PlayerId } from "../../../../engine/src/index.ts";
const grenade = "unl-020-219",
  unit = "ogn-088-298",
  portal = "sfd-078-221",
  protect = "sfd-194-221",
  counter = "ogn-064-298";
const runes = testRunes;
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: {
        hand: [grenade],
        ...p1,
        board: [...resources(), { cardId: unit, buff: 30 }, ...(p1.board ?? [])],
      },
      p2: { ...p2, board: [...resources(), { cardId: unit, buff: 30 }, ...(p2.board ?? [])] },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, cardId: string, player: PlayerId = "p1") {
  if (g.state.priority !== player) g.pass();
  const c = getGameplayCard(cardId).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0]], c.power);
}
function start(g: RiftboundTestEngine, target = g.id("p2", unit, "board")) {
  const id = g.id("p1", grenade, "hand");
  fund(g, grenade);
  g.playerOne.play(id, { targets: [[target]] });
  g.settle({ triggerOrder: "listed" });
  return id;
}
function offer(g: RiftboundTestEngine, player: PlayerId, accept = true) {
  expect(g.state.prompt).toMatchObject({ type: "choice", player });
  const action = { type: "chooseOption" as const, option: accept ? 0 : 1 };
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), player, action).ok).toBe(true);
  g.act(player, action);
  g.settle({ triggerOrder: "listed" });
}
function replay(
  g: RiftboundTestEngine,
  player: PlayerId,
  id: string,
  target: string,
  rune = runes.mind,
) {
  expect(g.state.prompt).toMatchObject({
    type: "finalizePlay",
    player,
    pending: { card: id, spellReplay: true, cost: { energy: 0, power: 1, domains: [] } },
  });
  g.asPlayer(player).power(rune, 1);
  const action = { type: "play" as const, card: id, targets: [[target]] };
  expect([...suggestedActions(g.state, player)]).toContainEqual(expect.objectContaining(action));
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), player, action).ok).toBe(true);
  g.act(player, action);
  g.settle({ triggerOrder: "listed" });
}
describe("Dancing Grenade", () => {
  it("passes the same owned spell between controllers and grows by prior successful hits", () => {
    const g = setup(),
      a = g.id("p1", unit, "board"),
      b = g.id("p2", unit, "board"),
      id = start(g);
    expect(g.card(b).damage).toBe(2);
    offer(g, "p2");
    expect(projectGame(g.state, "p2").pendingPlays[0]).toMatchObject({ spellReplay: true });
    replay(g, "p2", id, a);
    expect(g.card(a).damage).toBe(3);
    offer(g, "p1");
    replay(g, "p1", id, b, runes.calm);
    expect(g.card(b).damage).toBe(6);
    offer(g, "p2", false);
    expect(g.card(id)).toMatchObject({
      owner: "p1",
      controller: "p1",
      zone: "trash",
      spellDamageHistory: { turn: 1, count: 3 },
    });
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerTwo.state.energy).toBe(0);
  });
  it("can be replayed onto the same controller's own unit", () => {
    const g = setup(),
      b = g.id("p2", unit, "board"),
      id = start(g);
    offer(g, "p2");
    replay(g, "p2", id, b);
    expect(g.card(b).damage).toBe(5);
    offer(g, "p2", false);
    expect(g.card(id).zone).toBe("trash");
  });
  it("requires the universal Power and restores the owner's trash on impossible finalization", () => {
    const g = setup(),
      id = start(g);
    offer(g, "p2");
    const before = g.state;
    g.playerTwo.expectFailure({ type: "play", card: id, targets: [[g.id("p1", unit, "board")]] });
    expect(g.state).toEqual(before);
    g.playerTwo.cancelPlay();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id)).toMatchObject({ owner: "p1", zone: "trash", controller: "p1" });
  });
  it("rejects wrong-player answers and invalid targets without mutation", () => {
    const g = setup(),
      id = start(g);
    let before = g.state;
    g.playerOne.expectFailure({ type: "chooseOption", option: 0 });
    expect(g.state).toEqual(before);
    offer(g, "p2");
    g.playerTwo.power(runes.order);
    before = g.state;
    g.playerOne.expectFailure({ type: "play", card: id, targets: [[g.id("p2", unit, "board")]] });
    g.playerTwo.expectFailure({
      type: "play",
      card: id,
      targets: [[g.id("p2", runes.order, "board")]],
    });
    expect(g.state).toEqual(before);
  });
  it("offers the replay even when all damage is prevented, without incrementing its hit count", () => {
    const g = setup({ hand: [grenade, protect] }),
      b = g.id("p2", unit, "board");
    fund(g, protect);
    g.playerOne.play(g.id("p1", protect, "hand"), { targets: [[b]] });
    g.settle({ triggerOrder: "listed" });
    const id = start(g);
    expect(g.card(b).damage).toBe(0);
    expect(g.card(id).spellDamageHistory).toBeUndefined();
    offer(g, "p2");
    replay(g, "p2", id, g.id("p1", unit, "board"));
    expect(g.card(g.id("p1", unit, "board")).damage).toBe(2);
    offer(g, "p1", false);
  });
  it("retains the target controller's offer after lethal damage", () => {
    const tiny = "ogn-219-298",
      g = setup({}, { board: [{ cardId: tiny, damage: 3 }] }),
      target = g.id("p2", tiny, "board"),
      id = start(g, target);
    expect(g.state.prompt).toMatchObject({ type: "choice", player: "p2" });
    offer(g, "p2");
    expect(g.card(target).zone).toBe("board");
    replay(g, "p2", id, g.id("p1", unit, "board"));
    expect(g.card(target).zone).toBe("trash");
    offer(g, "p1", false);
  });
  it("does not offer a replay or record damage from a mistargeted spell", () => {
    const retreat = "ogn-104-298",
      g = setup({}, { hand: [retreat] }),
      b = g.id("p2", unit, "board"),
      id = g.id("p1", grenade, "hand");
    fund(g, grenade);
    g.playerOne.play(id, { targets: [[b]] });
    g.pass();
    fund(g, retreat, "p2");
    g.playerTwo.play(g.id("p2", retreat, "hand"), { targets: [[b]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(id)).toMatchObject({ zone: "trash" });
    expect(g.card(id).spellDamageHistory).toBeUndefined();
  });
  it("can be countered during an opponent's replay", () => {
    const g = setup({ hand: [grenade, counter] }),
      id = start(g);
    offer(g, "p2");
    g.playerTwo.power(runes.mind);
    g.playerTwo.play(id, { targets: [[g.id("p1", unit, "board")]] });
    g.pass();
    fund(g, counter);
    g.playerOne.play(g.id("p1", counter, "hand"), { targets: [[id]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(id)).toMatchObject({
      zone: "trash",
      owner: "p1",
      spellDamageHistory: { turn: 1, count: 1 },
    });
    expect(g.card(g.id("p1", unit, "board")).damage).toBe(0);
  });
  it("declining the first repeated instruction allows the second to execute and offer again", () => {
    const g = setup({ board: [{ cardId: portal }] }),
      b = g.id("p2", unit, "board");
    g.playerOne.power(runes.mind);
    g.playerOne.activate(g.id("p1", portal, "board"), 0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(4);
    g.playerOne.power(runes.fury, 2);
    const id = g.id("p1", grenade, "hand");
    g.playerOne.play(id, { targets: [[b], [b]], repeat: [0] });
    g.settle({ triggerOrder: "listed" });
    offer(g, "p2", false);
    expect(g.card(b).damage).toBe(4);
    offer(g, "p2");
    replay(g, "p2", id, g.id("p1", unit, "board"));
    expect(g.card(g.id("p1", unit, "board")).damage).toBe(4);
    offer(g, "p1", false);
  });
  it("accepting replay stops the previous spell's later Repeat instructions", () => {
    const g = setup({ board: [{ cardId: portal }] }),
      b = g.id("p2", unit, "board"),
      a = g.id("p1", unit, "board");
    g.playerOne.power(runes.mind);
    g.playerOne.activate(g.id("p1", portal, "board"), 0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(4);
    g.playerOne.power(runes.fury, 2);
    const id = g.id("p1", grenade, "hand");
    g.playerOne.play(id, { targets: [[b], [a]], repeat: [0] });
    g.settle({ triggerOrder: "listed" });
    offer(g, "p2");
    expect(g.card(a).damage).toBe(0);
    replay(g, "p2", id, a);
    expect(g.card(a).damage).toBe(3);
    offer(g, "p1", false);
  });
  it("restarts the hit count on a later turn after burnout draws the same physical card", () => {
    const g = setup({ deck: [] }),
      a = g.id("p1", unit, "board"),
      b = g.id("p2", unit, "board"),
      id = start(g);
    offer(g, "p2");
    replay(g, "p2", id, a);
    offer(g, "p1", false);
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    g.playerTwo.endTurn();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(id).zone).toBe("hand");
    expect(start(g, b)).toBe(id);
    offer(g, "p2");
    replay(g, "p2", id, a);
    expect(g.card(a).damage).toBe(3);
    expect(g.card(id).spellDamageHistory).toEqual({ turn: 3, count: 2 });
    offer(g, "p1", false);
  });
  it("still requires Deflect in addition to the universal replay cost", () => {
    const bird = "unl-t02",
      g = setup({ board: [{ cardId: bird }] }),
      id = start(g),
      target = g.id("p1", bird, "board");
    offer(g, "p2");
    g.playerTwo.power(runes.calm);
    const action = { type: "play" as const, card: id, targets: [[target]] },
      before = g.state;
    g.playerTwo.expectFailure(action);
    expect(g.state).toEqual(before);
    g.playerTwo.power(runes.mind);
    g.act("p2", action);
    g.settle({ triggerOrder: "listed" });
    offer(g, "p1", false);
    expect(g.card(target).zone).toBe("removed");
  });
  it("resumes the original Repeat after a replay fails finalization", () => {
    const g = setup({ board: [{ cardId: portal }] }),
      b = g.id("p2", unit, "board"),
      a = g.id("p1", unit, "board");
    g.playerOne.power(runes.mind);
    g.playerOne.activate(g.id("p1", portal, "board"), 0);
    g.settle({ triggerOrder: "listed" });
    g.playerOne.energy(4);
    g.playerOne.power(runes.fury, 2);
    const id = g.id("p1", grenade, "hand");
    g.playerOne.play(id, { targets: [[b], [a]], repeat: [0] });
    g.settle({ triggerOrder: "listed" });
    offer(g, "p2");
    g.playerTwo.cancelPlay();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(a).damage).toBe(2);
    offer(g, "p1", false);
    expect(g.card(id).zone).toBe("trash");
    expect(g.card(id).spellDamageHistory?.count).toBe(2);
  });
  it("keeps separate physical copies' damage histories", () => {
    const g = setup({ hand: [grenade, grenade] }),
      b = g.id("p2", unit, "board");
    const first = start(g);
    offer(g, "p2", false);
    const second = start(g);
    offer(g, "p2");
    replay(g, "p2", second, g.id("p1", unit, "board"));
    expect(g.card(g.id("p1", unit, "board")).damage).toBe(3);
    offer(g, "p1", false);
    expect(g.card(first).spellDamageHistory?.count).toBe(1);
    expect(g.card(second).spellDamageHistory?.count).toBe(2);
    expect(g.card(b).damage).toBe(4);
  });
});
