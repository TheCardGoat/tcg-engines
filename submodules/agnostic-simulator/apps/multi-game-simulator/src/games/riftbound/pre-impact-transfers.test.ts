import { expect, it, vi } from "vitest";
import { riftboundAutomatedPresentationSchema } from "@tcg/riftbound-server-adapter/automated-view-contract";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import {
  preImpactTransfers,
  capturePreImpactTransfers,
  projectTransferPrefix,
} from "./pre-impact-transfers";
import { projectRiftboundPractice } from "./practice-projection";
import type { AutomatedFlightHints } from "./ManualCardFlights";

it.each(["p1", "p2"] as const)(
  "stages the confirmed discard before damage for viewer %s",
  (viewer) => {
    const spell = "ogn-008-298",
      payment = "ogn-229-298",
      unit = "ogn-088-298";
    const game = new RiftboundTestEngine(
      {
        p1: {
          hand: [spell, payment],
          board: Array.from({ length: 6 }, () => ({ cardId: "ogn-007-298" })),
        },
        p2: { board: [{ cardId: unit, location: "battlefield:0" }] },
      },
      ["ogn-278-298", "ogn-278-298"],
    );
    const target = game.id("p2", unit),
      discarded = game.id("p1", payment);
    const cost = getGameplayCard(spell).cost;
    game.playerOne
      .energy(cost.energy)
      .power("ogn-007-298", cost.power)
      .play(spell, { targets: [[target]] });
    game.resolveChain();
    const before = projectRiftboundPractice(game.state, viewer);
    const start = game.state.events.length;
    game.playerOne.chooseCards([discarded]);
    const after = projectRiftboundPractice(game.state, viewer);
    const plan = preImpactTransfers(viewer, game.state.events.slice(start), before, after, 1)!;
    expect(plan).not.toBeNull();
    expect(plan.board.zoneOrder["p1:hand"]).toEqual([]);
    expect(plan.board.cards[discarded]?.zone).toBe("discard");
    expect(plan.board.cards[target]?.counters.damage ?? 0).toBe(0);
    expect(after.cards[target]?.counters.damage).toBeGreaterThan(0);
    const play = vi.fn(),
      done = vi.fn(),
      abort = new AbortController();
    let hints: AutomatedFlightHints | undefined;
    capturePreImpactTransfers(
      plan,
      (value) => {
        hints = value;
      },
      play,
      abort.signal,
      done,
    );
    hints!.onReady!([discarded]);
    expect(play).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
    hints!.onLand!(discarded);
    expect(play.mock.calls).toEqual([["card.discard"]]);
    expect(done).toHaveBeenCalledOnce();
    expect(before.zoneOrder["p1:hand"]).toHaveLength(1);
  },
);

it.each([false, true])("retains the pre-hit card after movement, including lethal=%s", (lethal) => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
  const id = game.id("p1", "ogn-088-298");
  const before = projectRiftboundPractice(game.state, "p1");
  const after = structuredClone(before);
  after.cards[id] = {
    ...after.cards[id]!,
    zone: lethal ? "discard" : "play",
    counters: { damage: 8 },
  };
  after.zoneOrder["p1:base"] = [];
  after.zoneOrder[lethal ? "p1:discard" : "p1:play"] = [id];
  const plan = preImpactTransfers(
    "p1",
    riftboundAutomatedPresentationSchema.parse({
      lastEventSequence: lethal ? 3 : 2,
      events: [
        { sequence: 1, type: "moved", card: id, location: "battlefield:0" },
        { sequence: 2, type: "damage", card: id, amount: 8 },
        ...(lethal ? [{ sequence: 3, type: "killed", card: id }] : []),
      ],
    }).events,
    before,
    after,
    4,
  )!;
  expect(plan.board.cards[id]).toMatchObject({
    zone: "play",
    counters: before.cards[id]!.counters,
  });
  expect(plan.board.zoneOrder["p1:play"]).toContain(id);
  expect(plan.board.zoneOrder["p1:discard"] ?? []).not.toContain(id);
  expect(plan.contacts).toMatchObject([{ target: id, renderer: "board", cue: "card.move" }]);
  expect(before.cards[id]!.zone).toBe("base");
  expect(after.cards[id]!.counters.damage).toBe(8);
});

it("uses the pre-hit exhaust event even if the final snapshot is ready and damaged", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
  const id = game.id("p1", "ogn-088-298");
  const before = projectRiftboundPractice(game.state, "p1");
  const after = structuredClone(before);
  after.cards[id]!.counters.damage = 3;
  const plan = preImpactTransfers(
    "p1",
    [
      { sequence: 1, type: "exhausted", card: id },
      { sequence: 2, type: "damage", card: id, amount: 3 },
      { sequence: 3, type: "readied", card: id },
    ],
    before,
    after,
    5,
  )!;
  expect(plan.board.cards[id]).toMatchObject({
    rotation: 90,
    counters: before.cards[id]!.counters,
  });
  expect(plan.board.zoneOrder["p1:base"]?.filter((card) => card === id)).toHaveLength(1);
  expect(plan.contacts).toMatchObject([{ target: id, renderer: "board", cue: "card.exhaust" }]);
  expect(after.cards[id]!.rotation).toBe(0);
});

it("settles an unmeasurable transfer stage without waiting for a renderer", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
  const board = projectRiftboundPractice(game.state, "p1");
  const done = vi.fn(),
    capture = vi.fn(),
    play = vi.fn();
  capturePreImpactTransfers(
    { board, contacts: [], ids: new Set(), sources: {} },
    capture,
    play,
    new AbortController().signal,
    done,
  );
  expect(done).toHaveBeenCalledOnce();
  expect(capture).not.toHaveBeenCalled();
  expect(play).not.toHaveBeenCalled();
});

it("places a controlled opponent-owned unit in its actual destination row", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
  const id = game.id("p1", "ogn-088-298");
  const before = projectRiftboundPractice(game.state, "p1");
  before.cards[id] = { ...before.cards[id]!, controllerId: "p2", locationId: "p2" };
  before.zoneOrder["p1:base"] = [];
  before.zoneOrder["p2:base"] = [id];
  const after = structuredClone(before);
  after.cards[id]!.zone = "play";
  after.zoneOrder["p2:base"] = [];
  after.zoneOrder["p2:play"] = [id];
  const plan = preImpactTransfers(
    "p1",
    [
      { sequence: 1, type: "moved", card: id, location: "battlefield:0" },
      { sequence: 2, type: "damage", card: id, amount: 1 },
    ],
    before,
    after,
    1,
  )!;
  expect(plan.board.zoneOrder["p2:play"]).toEqual([id]);
  expect(plan.board.zoneOrder["p1:play"] ?? []).not.toContain(id);
  expect(plan.board.zoneOrder["p2:base"]).toEqual([]);
});

it("stages an owner's return to hand even when the card is back on board in the final snapshot", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
  const id = game.id("p1", "ogn-088-298");
  const before = projectRiftboundPractice(game.state, "p1");
  const after = structuredClone(before);
  const plan = projectTransferPrefix(
    "p1",
    [{ sequence: 1, type: "returned", card: id, player: "p1" }],
    before,
    after,
    20,
  )!;
  expect(plan.board.cards[id]!.zone).toBe("hand");
  expect(plan.board.zoneOrder["p1:hand"]).toContain(id);
  expect(plan.board.zoneOrder["p1:base"] ?? []).not.toContain(id);
});

it("conceals an opponent's intermediate return instead of copying its later public re-entry", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
  const id = game.id("p1", "ogn-088-298");
  const before = projectRiftboundPractice(game.state, "p2");
  const after = structuredClone(before);
  const plan = projectTransferPrefix(
    "p2",
    [{ sequence: 1, type: "returned", card: id, player: "p1" }],
    before,
    after,
    21,
  )!;
  expect(plan.board.cards[id]).toBeUndefined();
  const hand = plan.board.zoneOrder["p1:hand"] ?? [];
  expect(hand).toHaveLength(1);
  expect(hand.map((cardId) => plan.board.cards[cardId]!.face)).toEqual(["down"]);
});

it("allocates distinct anonymous slots for multiple public returns", () => {
  const game = new RiftboundTestEngine({
    p1: { board: [{ cardId: "ogn-088-298" }, { cardId: "ogn-088-298" }] },
  });
  const ids = game.ids("p1", "ogn-088-298", "board");
  const before = projectRiftboundPractice(game.state, "p2");
  const plan = projectTransferPrefix(
    "p2",
    ids.map((card, index) => ({ sequence: index + 1, type: "returned", card, player: "p1" })),
    before,
    before,
    22,
  )!;
  const hand = plan.board.zoneOrder["p1:hand"]!;
  expect(hand).toHaveLength(2);
  expect(new Set(hand).size).toBe(2);
  expect(hand.map((id) => plan.board.cards[id]!.cardId)).toEqual(["", ""]);
  expect(ids.map((id) => plan.board.cards[id])).toEqual([undefined, undefined]);
  expect(before.zoneOrder["p1:base"]).toHaveLength(2);
});

it("waits on the anonymous arrival and carries its public source only in transient flight hints", () => {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
  const id = game.id("p1", "ogn-088-298");
  const before = projectRiftboundPractice(game.state, "p2");
  const plan = projectTransferPrefix(
    "p2",
    [{ sequence: 1, type: "returned", card: id, player: "p1" }],
    before,
    before,
    23,
  )!;
  const target = plan.board.zoneOrder["p1:hand"]![0]!;
  expect(plan.contacts).toMatchObject([{ target, renderer: "cards" }]);
  expect(plan.board.cards[target]!.cardId).toBe("");
  expect(plan.board.cards[id]).toBeUndefined();
  const play = vi.fn(),
    done = vi.fn();
  let hints: AutomatedFlightHints | undefined;
  capturePreImpactTransfers(
    plan,
    (value) => {
      hints = value;
    },
    play,
    new AbortController().signal,
    done,
  );
  expect(hints!.sources).toEqual({ [target]: id });
  hints!.onReady!([target]);
  expect(play).not.toHaveBeenCalled();
  expect(done).not.toHaveBeenCalled();
  hints!.onLand!(target);
  expect(play.mock.calls).toEqual([["card.move"]]);
  expect(done).toHaveBeenCalledOnce();
});

it.each(["p1", "p2"] as const)(
  "keeps draw and return destinations distinct for viewer %s",
  (viewer) => {
    const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
    const id = game.id("p1", "ogn-088-298");
    const before = projectRiftboundPractice(game.state, viewer);
    const after = structuredClone(before);
    const drawn = viewer === "p1" ? "drawn" : "p1:hand:1";
    const returned = viewer === "p1" ? id : "p1:hand:0";
    after.cards[drawn] = {
      ...before.cards[id]!,
      id: drawn,
      zone: "hand",
      face: viewer === "p1" ? "up" : "down",
      cardId: viewer === "p1" ? before.cards[id]!.cardId : "",
    };
    after.cards[returned] = { ...after.cards[drawn]!, id: returned };
    if (viewer !== "p1") delete after.cards[id];
    after.zoneOrder["p1:hand"] = [returned, drawn];
    after.zoneOrder["p1:base"] = [];
    const plan = projectTransferPrefix(
      viewer,
      [
        { sequence: 1, type: "returned", player: "p1", card: id },
        { sequence: 2, type: "draw", player: "p1", amount: 1 },
      ],
      before,
      after,
      26,
    )!;
    expect(plan.board.zoneOrder["p1:hand"]).toEqual(after.zoneOrder["p1:hand"]);
    expect(new Set(plan.contacts.map((entry) => entry.target)).size).toBe(2);
    expect(plan.contacts.find((entry) => entry.cue === "card.draw")!.target).toBe(drawn);
  },
);
