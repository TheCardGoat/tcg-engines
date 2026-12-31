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
const technique = "rad-010-167",
  big = "ogn-088-298",
  unit = "ogn-219-298",
  gear = "ogn-077-298",
  retreat = "ogn-104-298",
  counter = "ogn-064-298";
const runes = testRunes;
function setup(
  p1: PlayerFixture = {},
  p2: PlayerFixture = {},
  fields = ["ogn-278-298", "ogn-278-298"],
) {
  const resources = () => runeBoard(12);
  return new RiftboundTestEngine(
    {
      p1: { ...p1, board: [...resources(), ...(p1.board ?? [])] },
      p2: { ...p2, board: [...resources(), ...(p2.board ?? [])] },
    },
    fields,
  );
}

function fund(g: RiftboundTestEngine, id: string, player: PlayerId = "p1") {
  const c = getGameplayCard(id).cost;
  g.asPlayer(player).energy(c.energy);
  if (c.power) g.asPlayer(player).power(runes[c.domains[0] ?? "fury"], c.power);
}
function cast(
  g: RiftboundTestEngine,
  id: string,
  targets: string[][] = [],
  player: PlayerId = "p1",
) {
  const card = g.id(player, id, "hand");
  fund(g, id, player);
  g.asPlayer(player).play(card, { targets });
  g.settle({ triggerOrder: "listed" });
  return card;
}
function accept(g: RiftboundTestEngine) {
  expect(g.state.prompt?.type).toBe("targets");
  g.playerOne.chooseTargets([]);
  g.settle({ triggerOrder: "listed" });
  expect(g.state.prompt).toMatchObject({
    type: "finalizePlay",
    pending: { cost: { energy: 1, power: 2, domains: ["fury"] }, banishAfter: true },
  });
}
function replay(g: RiftboundTestEngine, target: string) {
  const source = g.id("p1", technique, "chain");
  g.playerOne.energy(1);
  g.playerOne.power(runes.fury, 2);
  const action = { type: "play" as const, card: source, targets: [[target]] };
  expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
  expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
  g.act("p1", action);
  g.settle({ triggerOrder: "listed" });
  return source;
}
function basic() {
  return setup({ hand: [big], trash: [technique], board: [{ cardId: unit, ready: false }] });
}
describe("Forbidden Technique", () => {
  it.each(["p1", "p2"] as const)(
    "normally readies a %s unit for two Energy and goes to trash",
    (player) => {
      const g = setup(
          { hand: [technique], board: player === "p1" ? [{ cardId: unit, ready: false }] : [] },
          { board: player === "p2" ? [{ cardId: unit, ready: false }] : [] },
        ),
        target = g.id(player, unit, "board");
      const source = cast(g, technique, [[target]]);
      expect(g.card(target).ready).toBe(true);
      expect(g.card(source).zone).toBe("trash");
      expect(g.playerOne.state.energy).toBe(0);
      expect(g.card(source).banishOnChainExit).toBeUndefined();
    },
  );
  it("replays through a separate optional trash trigger, pays the replacement base cost, and banishes after readying", () => {
    const g = basic(),
      source = g.id("p1", technique, "trash"),
      target = g.id("p1", unit, "board");
    cast(g, big);
    expect(g.card(source).zone).toBe("trash");
    accept(g);
    const before = g.state;
    g.playerOne.expectFailure({ type: "play", card: source, targets: [[target]] });
    expect(g.state).toEqual(before);
    g.playerOne.energy(1);
    g.playerOne.power(runes.chaos, 2);
    const wrong = g.state;
    g.playerOne.expectFailure({ type: "play", card: source, targets: [[target]] });
    expect(g.state).toEqual(wrong);
    g.playerOne.power(runes.fury, 2);
    expect(projectGame(g.state, "p1").pendingPlays[0].banishAfter).toBe(true);
    g.playerOne.play(source, { targets: [[target]] });
    expect(g.card(source)).toMatchObject({ zone: "chain", banishOnChainExit: "p1" });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).ready).toBe(true);
    expect(g.card(source).zone).toBe("banished");
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.power.fury ?? 0).toBe(0);
    expect(g.playerOne.state.power.chaos).toBe(2);
  });
  it("declining leaves it in trash and does not banish or pay anything", () => {
    const g = basic(),
      source = g.id("p1", technique, "trash");
    cast(g, big);
    g.playerOne.chooseTargets([], { payCost: false });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source).zone).toBe("trash");
    expect(g.state.pendingPlays ?? []).toHaveLength(0);
    expect(g.playerOne.state.energy).toBe(0);
  });
  it("does not grant unrestricted trash play or trigger for a four-Energy card", () => {
    const g = setup({ hand: [unit], trash: [technique], board: [{ cardId: unit, ready: false }] }),
      source = g.id("p1", technique, "trash"),
      target = g.id("p1", unit, "board");
    g.playerOne.energy(2);
    g.playerOne.expectFailure({ type: "play", card: source, targets: [[target]] });
    cast(g, unit);
    expect(g.state.prompt).toBeUndefined();
    expect(g.card(source).zone).toBe("trash");
  });
  it("does not trigger for an opponent's seven-Energy play", () => {
    const g = setup({ trash: [technique] }, { hand: [big] });
    g.playerOne.endTurn();
    g.settle({ triggerOrder: "listed" });
    cast(g, big, [], "p2");
    expect(g.state.prompt).toBeUndefined();
    expect(g.ids("p1", technique, "trash")).toHaveLength(1);
  });
  it("uses printed Energy cost even when Hunters' Circle reduces the paid cost below seven", () => {
    const g = setup(
      { hand: [big], trash: [technique], board: [{ cardId: unit, location: "battlefield:0" }] },
      {},
      ["rad-163-167", "ogn-278-298"],
    );
    g.playerOne.energy(6);
    g.playerOne.play(g.id("p1", big, "hand"), { location: "battlefield:0" });
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.energy).toBe(0);
    accept(g);
    replay(g, g.id("p1", big, "board"));
    expect(g.ids("p1", technique, "banished")).toHaveLength(1);
  });
  it("can cancel an unpayable pending play without banishing the unfinalized card", () => {
    const g = basic(),
      source = g.id("p1", technique, "trash"),
      version = g.card(source).version;
    cast(g, big);
    accept(g);
    g.playerOne.cancelPlay();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(source)).toMatchObject({ zone: "trash", version });
    expect(g.card(source).banishOnChainExit).toBeUndefined();
  });
  it("banishes a finalized replay if a reaction counters it", () => {
    const g = setup(
        { hand: [big], trash: [technique], board: [{ cardId: unit, ready: false }] },
        { hand: [counter] },
      ),
      target = g.id("p1", unit, "board"),
      source = g.id("p1", technique, "trash");
    cast(g, big);
    accept(g);
    g.playerOne.energy(1);
    g.playerOne.power(runes.fury, 2);
    g.playerOne.play(source, { targets: [[target]] });
    if (g.state.priority !== "p2") g.pass();
    cast(g, counter, [[source]], "p2");
    expect(g.card(source).zone).toBe("banished");
    expect(g.card(target).ready).toBe(false);
  });
  it("banishes a replay that loses its only target before resolving", () => {
    const g = setup({
        hand: [big, retreat],
        trash: [technique],
        board: [{ cardId: unit, ready: false }],
      }),
      target = g.id("p1", unit, "board"),
      source = g.id("p1", technique, "trash");
    cast(g, big);
    accept(g);
    g.playerOne.energy(1);
    g.playerOne.power(runes.fury, 2);
    g.playerOne.play(source, { targets: [[target]] });
    cast(g, retreat, [[target]]);
    expect(g.card(target).zone).toBe("hand");
    expect(g.card(source).zone).toBe("banished");
  });
  it("rejects gear targets and preserves the pending play on rejection", () => {
    const g = setup({ hand: [big], trash: [technique], board: [{ cardId: gear, ready: false }] }),
      target = g.id("p1", gear, "board");
    cast(g, big);
    accept(g);
    g.playerOne.energy(1);
    g.playerOne.power(runes.fury, 2);
    const before = g.state;
    g.playerOne.expectFailure({
      type: "play",
      card: g.id("p1", technique, "chain"),
      targets: [[target]],
    });
    expect(g.state).toEqual(before);
  });
  it("still banishes when Warden prevents the ready effect", () => {
    const g = setup(
        {
          hand: [big],
          trash: [technique],
          board: [{ cardId: "ogn-070-298", location: "battlefield:0" }],
        },
        { board: [{ cardId: unit, ready: false }] },
      ),
      target = g.id("p2", unit, "board");
    cast(g, big);
    accept(g);
    const source = replay(g, target);
    expect(g.card(target).ready).toBe(false);
    expect(g.card(source).zone).toBe("banished");
  });
});
