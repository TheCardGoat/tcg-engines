import { describe, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  RiftboundTestEngine,
  applyAction,
  suggestedActions,
} from "../../../../engine/src/index.ts";
import type { PlayerFixture } from "../../../../engine/src/index.ts";
const chrono = "rad-140-167",
  unit = "ogn-219-298",
  big = "ogn-088-298",
  rune = "ogn-214-298";
function setup(p1: PlayerFixture = {}, p2: PlayerFixture = {}) {
  return new RiftboundTestEngine(
    {
      p1: {
        ...p1,
        hand: [chrono, ...(p1.hand ?? [])],
        board: [...Array.from({ length: 12 }, () => ({ cardId: rune })), ...(p1.board ?? [])],
      },
      p2,
    },
    ["ogn-278-298", "ogn-278-298"],
  );
}

function fund(g: RiftboundTestEngine, amount: number) {
  g.playerOne.energy(2);
  if (amount) g.playerOne.power(rune, amount);
}
function cast(g: RiftboundTestEngine, targets: string[], amount = targets.length) {
  fund(g, amount);
  g.playerOne.play(g.id("p1", chrono, "hand"), { targets: [targets], additionalPower: amount });
  g.settle({ triggerOrder: "listed" });
}
describe("Chronobreak", () => {
  it("allows zero additional Power and zero targets", () => {
    const g = setup();
    cast(g, []);
    expect(g.state.prompt).toBeUndefined();
    expect(g.ids("p1", chrono, "trash")).toHaveLength(1);
  });
  it("requires a nonnegative integer and exactly that many distinct friendly unit targets", () => {
    const g = setup({ board: [{ cardId: unit }, { cardId: big }] }, { board: [{ cardId: unit }] });
    fund(g, 3);
    const card = g.id("p1", chrono, "hand"),
      first = g.id("p1", unit, "board"),
      second = g.id("p1", big, "board"),
      enemy = g.id("p2", unit, "board");
    for (const [amount, targets] of [
      [-1, []],
      [1.5, [first]],
      [1, []],
      [1, [first, second]],
      [2, [first, first]],
      [1, [enemy]],
      [0, [first]],
    ] as const)
      g.playerOne.expectFailure({
        type: "play",
        card,
        additionalPower: amount,
        targets: [[...targets]],
      });
    expect(g.card(first).zone).toBe("board");
    expect(g.playerOne.state.energy).toBe(2);
  });
  it("pays universal additional Power during finalization before anyone can respond", () => {
    const g = setup({ board: [{ cardId: unit }] });
    g.playerOne.energy(2);
    const target = g.id("p1", unit, "board"),
      card = g.id("p1", chrono, "hand");
    const action = { type: "play" as const, card, additionalPower: 1, targets: [[target]] };
    g.playerOne.expectFailure(action);
    g.playerOne.power(rune, 2);
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    expect(g.card(target).zone).toBe("board");
    expect(g.playerOne.state.energy).toBe(0);
    expect(g.playerOne.state.power.order).toBe(1);
    expect(g.state.prompt).toBeUndefined();
  });
  it.each(["battlefield:0", "p1:base"] as const)(
    "replays to %s with a fresh incarnation and neither printed resource cost",
    (location) => {
      const g = setup({ board: [{ cardId: big, location: "battlefield:0", buff: 1, damage: 1 }] });
      const target = g.id("p1", big, "board"),
        version = g.card(target).version;
      cast(g, [target]);
      expect(g.state.prompt).toMatchObject({
        type: "finalizePlay",
        player: "p1",
        pending: { ignoreCost: "base" },
      });
      g.playerOne.expectFailure({ type: "play", card: target, location: "battlefield:1" });
      g.playerOne.expectFailure({ type: "cancelPlay" });
      const action = { type: "play" as const, card: target, location };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.card(target)).toMatchObject({
        zone: "board",
        ready: false,
        location,
        buff: 0,
        damage: 0,
      });
      expect(g.card(target).version).toBeGreaterThan(version);
    },
  );
  it.each(["p2:base", "battlefield:1"] as const)(
    "banishes every unit before owners replay in turn order: %s",
    (borrowedLocation) => {
      const g = setup({
        board: [
          { cardId: unit, location: "battlefield:0" },
          { cardId: big, location: "battlefield:1", owner: "p2" },
        ],
      });
      const first = g.id("p1", unit, "board"),
        borrowed = g.id("p1", big, "board");
      cast(g, [first, borrowed]);
      expect(g.state.prompt).toMatchObject({
        type: "finalizePlay",
        player: "p1",
        pending: { card: first },
      });
      expect(g.state.cards[first].zone).toBe("chain");
      expect(g.state.cards[borrowed].zone).toBe("chain");
      expect(g.state.pendingPlays?.map((pending) => pending.original.zone)).toEqual([
        "banished",
        "banished",
      ]);
      const action = { type: "play" as const, card: first, location: "battlefield:0" as const };
      expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
      g.act("p1", action);
      g.settle({ triggerOrder: "listed" });
      expect(g.state.prompt).toMatchObject({
        type: "finalizePlay",
        player: "p2",
        pending: { card: borrowed },
      });
      g.playerTwo.play(borrowed, { location: borrowedLocation });
      g.settle({ triggerOrder: "listed" });
      expect(g.state.cards[borrowed]).toMatchObject({
        owner: "p2",
        controller: "p2",
        location: borrowedLocation,
        zone: "board",
      });
      expect(g.card(first).location).toBe("battlefield:0");
    },
  );
  it("lets the owner of a unit borrowed in the other base replay it only to their own base", () => {
    const g = setup({ board: [{ cardId: unit, owner: "p2" }] });
    const target = g.id("p1", unit, "board");
    cast(g, [target]);
    g.playerTwo.expectFailure({ type: "play", card: target, location: "p1:base" });
    g.playerTwo.expectFailure({ type: "play", card: target, location: "battlefield:0" });
    g.playerTwo.play(target, { location: "p2:base" });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target)).toMatchObject({ controller: "p2", location: "p2:base" });
  });
  it("banishes tokens without replaying them or including them in the replay order", () => {
    const g = setup({ board: [{ cardId: unit }, { cardId: "ven-t04" }] });
    const target = g.id("p1", unit, "board"),
      token = g.id("p1", "ven-t04", "board");
    cast(g, [target, token]);
    expect(g.card(token).zone).toBe("removed");
    expect(g.state.prompt).toMatchObject({ type: "finalizePlay", pending: { card: target } });
    g.playerOne.play(target);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(token).zone).toBe("removed");
  });
  it("does not replace a target returned in response or refund its additional Power", () => {
    const g = setup({ hand: ["ogn-104-298"], board: [{ cardId: unit }] });
    const target = g.id("p1", unit, "board");
    fund(g, 1);
    g.playerOne.play(g.id("p1", chrono, "hand"), { additionalPower: 1, targets: [[target]] });
    g.playerOne.energy(1);
    g.playerOne.play(g.id("p1", "ogn-104-298", "hand"), { targets: [[target]] });
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("hand");
    expect(g.state.prompt).toBeUndefined();
    expect(g.playerOne.state.power.order ?? 0).toBe(0);
  });
  it("retains mandatory non-resource costs and permits cancellation when no replay can finalize", () => {
    const returning = "rad-061-167",
      g = setup({ board: [{ cardId: returning, location: "battlefield:0" }] });
    const target = g.id("p1", returning, "board");
    cast(g, [target]);
    g.playerOne.expectFailure({ type: "play", card: target, location: "p1:base" });
    g.playerOne.cancelPlay();
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("banished");
  });
  it("requires the additional Power even when another effect waives its printed Energy cost", () => {
    const fizz = "sfd-140-221",
      chaos = "ogn-166-298";
    const g = setup({
      hand: [fizz],
      trash: [chrono],
      board: [{ cardId: unit }, ...Array.from({ length: 4 }, () => ({ cardId: chaos }))],
    });
    const cost = getGameplayCard(fizz).cost,
      spell = g.id("p1", chrono, "trash"),
      target = g.id("p1", unit, "board");
    g.playerOne.energy(cost.energy);
    if (cost.power) g.playerOne.power(chaos, cost.power);
    g.playerOne.play(g.id("p1", fizz, "hand"));
    g.settle({ triggerOrder: "listed" });
    g.playerOne.chooseTargets([[spell]]);
    g.settle({ triggerOrder: "listed" });
    expect(g.state.prompt).toMatchObject({
      type: "finalizePlay",
      pending: { card: spell, ignoreCost: "energy" },
    });
    const action = { type: "play" as const, card: spell, additionalPower: 1, targets: [[target]] };
    g.playerOne.expectFailure(action);
    g.playerOne.power(rune);
    expect([...suggestedActions(g.state, "p1")]).toContainEqual(expect.objectContaining(action));
    expect(applyAction(JSON.parse(JSON.stringify(g.state)), "p1", action).ok).toBe(true);
    g.act("p1", action);
    g.settle({ triggerOrder: "listed" });
    expect(g.playerOne.state.power.order ?? 0).toBe(0);
    expect(g.state.prompt).toMatchObject({ type: "finalizePlay", pending: { card: target } });
    g.playerOne.play(target);
    g.settle({ triggerOrder: "listed" });
    expect(g.card(target).zone).toBe("board");
  });
});
