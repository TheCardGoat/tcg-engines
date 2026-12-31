import { hostedReplacementHints } from "./hosted-replacement-hints";
import { act, cleanup, render, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { riftboundAutomatedViewerSchema } from "@tcg/riftbound-server-adapter/automated-view-contract";
import fixture from "./fixtures/hosted-automated.json";
import { hostedPresentationEvents } from "./hosted-presentation-events";
import { projectRiftboundHosted } from "./hosted-projection";
import { useHostedPresentation } from "./use-hosted-presentation";
import type { AutomatedFlightHints } from "./ManualCardFlights";

const { playCue } = vi.hoisted(() => ({ playCue: vi.fn() }));
vi.mock("../../simulator/audio", () => ({ useSimulatorAudio: () => ({ playCue }) }));
vi.mock("../../simulator/settings/SimulatorSettingsProvider", () => ({
  useSimulatorSettings: () => ({ settings: { animationSpeed: "off" } }),
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
function snapshot(version: number, sequence: number) {
  return {
    ...riftboundAutomatedViewerSchema.parse(fixture.view),
    stateVersion: version,
    presentation: {
      lastEventSequence: sequence,
      events: [] as {
        sequence: number;
        type: string;
        player?: "p1" | "p2";
        card?: string;
        cardId?: string;
        amount?: number;
      }[],
    },
  };
}

it("baselines joins, resyncs and cursor resets and ignores duplicate deliveries", () => {
  const before = snapshot(10, 8),
    after = snapshot(11, 11);
  after.presentation.events = [
    { sequence: 10, type: "draw", player: "p1" },
    { sequence: 8, type: "draw", player: "p1" },
    { sequence: 10, type: "draw", player: "p1" },
    { sequence: 9, type: "draw", player: "p2" },
  ];
  expect(
    hostedPresentationEvents(before, after, "state_update").map((event) => event.sequence),
  ).toEqual([9, 10]);
  for (const kind of ["game_joined", "state_sync"] as const)
    expect(hostedPresentationEvents(before, after, kind)).toEqual([]);
  expect(hostedPresentationEvents(null, after, "state_update")).toEqual([]);
  expect(hostedPresentationEvents(after, after, "state_update")).toEqual([]);
  expect(hostedPresentationEvents(after, snapshot(12, 1), "state_update")).toEqual([]);
  const changedSeats = { ...after, actorIdsByPlayer: { p1: "charlie", p2: "bob" } };
  expect(hostedPresentationEvents(before, changedSeats, "state_update")).toEqual([]);
});

it("plays each new accepted action once and keeps sync silent", () => {
  const before = snapshot(1, 1),
    after = snapshot(2, 3);
  after.presentation.events = [
    { sequence: 2, type: "draw", player: "p1" },
    { sequence: 3, type: "draw", player: "p1" },
  ];
  const { result } = renderHook(() => useHostedPresentation("p1"));
  act(() => result.current.accept(before, after, "state_sync"));
  expect(playCue).not.toHaveBeenCalled();
  act(() => result.current.accept(before, after, "state_update"));
  expect(playCue.mock.calls).toEqual([
    ["card.draw", expect.any(AbortSignal)],
    ["card.draw", expect.any(AbortSignal)],
  ]);
  act(() => result.current.accept(after, after, "state_update"));
  expect(playCue).toHaveBeenCalledTimes(2);
});

it("owns draw audio at departure from the deck and cancels obsolete contacts", () => {
  const before = snapshot(1, 1),
    after = snapshot(2, 2);
  after.game.players.p2.handCount += 1;
  after.presentation.events = [{ sequence: 2, type: "draw", player: "p2" }];
  const { result } = renderHook(() => useHostedPresentation("p1"));
  let hints: AutomatedFlightHints | undefined;
  result.current.captureTransitionRef.current = (value) => {
    hints = value;
  };
  act(() => result.current.accept(before, after, "state_update"));
  expect(playCue).not.toHaveBeenCalled();
  expect(hints?.signal?.aborted).toBe(false);
  const arriving = projectRiftboundHosted(after, "p1").zoneOrder["p2:hand"]!.at(-1)!;
  hints?.onReady?.([arriving]);
  expect(playCue).not.toHaveBeenCalled();
  hints?.onDrawStart?.(arriving);
  hints?.onLand?.(arriving);
  expect(playCue.mock.calls).toEqual([["card.draw", hints?.signal]]);
  playCue.mockClear();
  // A later batch that is superseded must never emit its delayed arrival cue.
  const later = structuredClone(after);
  later.stateVersion = 3;
  later.presentation.lastEventSequence = 3;
  later.presentation.events = [{ sequence: 3, type: "draw", player: "p2" }];
  later.game.players.p2.handCount += 1;
  act(() => result.current.accept(after, later, "state_update"));
  act(() => result.current.accept(later, snapshot(4, 3), "state_sync"));
  expect(hints?.signal?.aborted).toBe(true);
  hints?.onReady?.([]);
  expect(playCue).not.toHaveBeenCalled();
});

it("orders public draws using concealed hand slots and keeps duplicate deliveries silent", () => {
  const before = snapshot(1, 1);
  const after = snapshot(2, 6);
  const publicCards = [
    { card: "selection:1", cardId: "ogn-219-298", player: "p2" },
    { card: "selection:2", cardId: "ogn-088-298", player: "p2" },
  ] as const;
  after.game.players.p2.handCount += 3;
  after.presentation.events = [
    { sequence: 2, type: "revealed", ...publicCards[0] },
    { sequence: 3, type: "draw", ...publicCards[0] },
    { sequence: 4, type: "draw", player: "p2" },
    { sequence: 5, type: "revealed", ...publicCards[1] },
    { sequence: 6, type: "draw", ...publicCards[1] },
    { sequence: 6, type: "draw", ...publicCards[1] },
  ];
  const { result } = renderHook(() => useHostedPresentation("p1"));
  const capture = vi.fn<(hints?: AutomatedFlightHints) => void>();
  result.current.captureTransitionRef.current = capture;
  const board = projectRiftboundHosted(after, "p1");
  const [first, privateSlot, last] = board.zoneOrder["p2:hand"]!.slice(-3);
  act(() => result.current.accept(before, after, "state_update"));
  const hints = capture.mock.calls[0]?.[0];
  expect(hints?.publicDraws).toEqual({
    [first!]: { card: publicCards[0].card, cardId: publicCards[0].cardId, sequence: 3 },
    [last!]: { card: publicCards[1].card, cardId: publicCards[1].cardId, sequence: 6 },
  });
  for (const id of [first!, privateSlot!, last!])
    expect(board.cards[id]).toMatchObject({ cardId: "", face: "down" });

  act(() => result.current.accept(after, after, "state_update"));
  expect(capture).toHaveBeenCalledOnce();
  expect(hints?.signal?.aborted).toBe(false);
  act(() => result.current.accept(after, snapshot(3, 6), "state_sync"));
  expect(hints?.signal?.aborted).toBe(true);
});

it("holds the damaged board and emits hits at impact before releasing transfers", async () => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  const before = snapshot(1, 1),
    after = snapshot(2, 3);
  const card = before.game.cards[0]!;
  after.presentation.events = [
    { sequence: 2, type: "damage", card: card.id, amount: 2 },
    { sequence: 3, type: "damage", card: card.id, amount: 1 },
  ];
  const anchor = document.createElement("div");
  anchor.dataset.riftboundCard = card.id;
  document.body.append(anchor);
  const capture = vi.fn();
  const { result } = renderHook(() => useHostedPresentation("p1"));
  result.current.captureTransitionRef.current = capture;
  act(() => result.current.accept(before, after, "state_update"));
  expect(result.current.heldBoard).toBeDefined();
  expect(capture).not.toHaveBeenCalled();
  expect(playCue).not.toHaveBeenCalled();
  await act(async () => {
    render(result.current.overlay);
  });
  expect(playCue.mock.calls).toEqual([["combat.hit"], ["combat.hit"]]);
  expect(result.current.heldBoard).toBeUndefined();
  expect(capture).toHaveBeenCalledOnce();
});

it("sounds public resource and turn changes even without semantic events, but not on resync", () => {
  const before = snapshot(1, 1),
    after = snapshot(2, 1);
  before.game.players.p1.energy = 1;
  after.game.players.p1.energy = 0;
  after.game.players.p1.power = { body: 1 };
  after.game.turn = before.game.turn + 1;
  after.game.phase = "main";
  const { result } = renderHook(() => useHostedPresentation("p1"));
  act(() => result.current.accept(before, after, "state_sync"));
  expect(playCue).not.toHaveBeenCalled();
  act(() => result.current.accept(before, after, "state_update"));
  expect(playCue.mock.calls).toEqual([
    ["resource.spend"],
    ["resource.gain"],
    ["turn.change"],
    ["phase.change"],
  ]);
  act(() => result.current.accept(after, after, "state_update"));
  expect(playCue).toHaveBeenCalledTimes(4);
});

it("does not duplicate a resource gain already owned by its action", () => {
  const before = snapshot(1, 1),
    after = snapshot(2, 2);
  after.game.players.p1.energy += 1;
  after.presentation.events = [{ sequence: 2, type: "channel", player: "p1" }];
  const { result } = renderHook(() => useHostedPresentation("p1"));
  act(() => result.current.accept(before, after, "state_update"));
  expect(playCue.mock.calls).toEqual([["resource.gain", expect.any(AbortSignal)]]);
});

it("sounds a score change once on an accepted update and stays silent on resync", () => {
  const before = snapshot(1, 1),
    after = snapshot(2, 1);
  after.game.players.p2.points = before.game.players.p2.points + 1;
  const { result } = renderHook(() => useHostedPresentation("p1"));
  act(() => result.current.accept(before, after, "state_sync"));
  expect(playCue).not.toHaveBeenCalled();
  act(() => result.current.accept(before, after, "state_update"));
  expect(playCue.mock.calls).toEqual([["counter.land"]]);
  act(() => result.current.accept(after, after, "state_update"));
  expect(playCue).toHaveBeenCalledTimes(1);
});

it("animates concealed hand replacement with distinct departure and arrival contacts", () => {
  const before = snapshot(1, 1),
    after = snapshot(2, 4);
  after.presentation.events = [
    { sequence: 2, type: "draw", player: "p2" },
    { sequence: 3, type: "draw", player: "p2" },
    { sequence: 4, type: "handReplaced", player: "p2", amount: 2 },
  ];
  const { result } = renderHook(() => useHostedPresentation("p1"));
  let hints: AutomatedFlightHints | undefined;
  result.current.captureTransitionRef.current = (value) => {
    hints = value;
  };
  act(() => result.current.accept(before, after, "state_update"));
  const slots = projectRiftboundHosted(before, "p1").zoneOrder["p2:hand"]!.slice(-2);
  expect(hints?.replaceHand).toBe(true);
  expect(hints?.arrivals).toEqual(slots);
  expect(hints?.departures).toEqual(slots.map((id) => ({ id, owner: "p2", zone: "deck" })));
  hints?.onReady?.([...slots, ...slots.map((id) => `departure:${id}`)]);
  expect(playCue).not.toHaveBeenCalled();
  for (const id of slots) hints?.onLand?.(`departure:${id}`);
  expect(playCue.mock.calls).toEqual([
    ["card.move", hints?.signal],
    ["card.move", hints?.signal],
  ]);
  for (const id of slots) hints?.onLand?.(id);
  expect(playCue.mock.calls).toEqual([
    ["card.move", hints?.signal],
    ["card.move", hints?.signal],
    ["card.draw", hints?.signal],
    ["card.draw", hints?.signal],
  ]);
});

it("uses only the local player's actual replaced cards and leaves kept cards stationary", () => {
  const before = snapshot(1, 1),
    after = snapshot(2, 4);
  const hand = before.game.players.p1.hand!;
  after.game.players.p1.hand = hand.map((card, index) =>
    index < 2 ? { ...card, id: `replacement:${index}` } : card,
  );
  const events = [{ sequence: 4, type: "handReplaced", player: "p1" as const, amount: 2 }];
  const value = hostedReplacementHints(
    events,
    projectRiftboundHosted(before, "p1"),
    projectRiftboundHosted(after, "p1"),
    "p1",
  );
  expect(value?.hints.departures.map((card) => card.id)).toEqual(
    hand.slice(0, 2).map((card) => card.id),
  );
  expect(value?.hints.arrivals).toEqual(["replacement:0", "replacement:1"]);
  expect(
    hostedReplacementHints(
      [{ ...events[0]!, amount: 0 }],
      projectRiftboundHosted(before, "p1"),
      projectRiftboundHosted(after, "p1"),
      "p1",
    ),
  ).toBeUndefined();
});

it.each([false, true])(
  "waits for a pre-hit discard contact and cancels it on sync (sync=%s)",
  async (sync) => {
    vi.stubGlobal("CSS", { escape: (value: string) => value });
    const before = snapshot(1, 1),
      after = snapshot(2, 3);
    const card = before.game.cards[0]!;
    const payment = { ...card, id: "fixture:discard", zone: "hand" as const };
    before.game.cards.push(payment);
    after.game.cards.push(payment);
    after.game.cards = after.game.cards.map((entry) =>
      entry.id === payment.id ? { ...entry, zone: "trash" } : entry,
    );
    after.presentation.events = [
      { sequence: 2, type: "discarded", card: payment.id, player: "p1" },
      { sequence: 3, type: "damage", card: card.id, amount: 2 },
    ];
    const anchor = document.createElement("div");
    anchor.dataset.riftboundCard = card.id;
    document.body.append(anchor);
    let hints: AutomatedFlightHints | undefined;
    const capture = vi.fn((value?: AutomatedFlightHints) => {
      hints = value;
    });
    const { result } = renderHook(() => useHostedPresentation("p1"));
    result.current.captureTransitionRef.current = capture;
    act(() => result.current.accept(before, after, "state_update"));
    expect(capture).toHaveBeenCalledOnce();
    expect(result.current.heldBoard?.cards[payment.id]?.zone).toBe("discard");
    act(() => hints!.onReady!([payment.id]));
    await act(async () => {
      render(result.current.overlay);
    });
    expect(playCue).not.toHaveBeenCalled();
    const first = hints!;
    if (sync) act(() => result.current.accept(after, after, "state_sync"));
    act(() => first.onLand!(payment.id));
    if (sync) {
      expect(playCue).not.toHaveBeenCalled();
      expect(result.current.heldBoard).toBeUndefined();
    } else {
      expect(playCue.mock.calls).toEqual([["card.discard"]]);
      await act(async () => {
        render(result.current.overlay);
      });
      expect(playCue.mock.calls).toEqual([["card.discard"], ["combat.hit"]]);
      expect(capture).toHaveBeenCalledTimes(2);
      act(() => hints!.onReady!([]));
      expect(playCue.mock.calls).toEqual([["card.discard"], ["combat.hit"]]);
    }
  },
);

it.each(["duplicate", "seats", "cursor"] as const)(
  "handles equal-version %s updates without stale arrival audio",
  (change) => {
    const before = snapshot(1, 1),
      after = snapshot(2, 2);
    after.game.players.p2.handCount += 1;
    after.presentation.events = [{ sequence: 2, type: "draw", player: "p2" }];
    const { result } = renderHook(() => useHostedPresentation("p1"));
    let hints: AutomatedFlightHints | undefined;
    result.current.captureTransitionRef.current = (value) => {
      hints = value;
    };
    act(() => result.current.accept(before, after, "state_update"));
    const accepted = hints!;
    const arrival = projectRiftboundHosted(after, "p1").zoneOrder["p2:hand"]!.at(-1)!;
    act(() => accepted.onReady!([arrival]));
    const update = structuredClone(after);
    if (change === "seats") update.actorIdsByPlayer.p1 = "replacement-actor";
    if (change === "cursor") update.presentation.lastEventSequence = 0;
    act(() => result.current.accept(after, update, "state_update"));
    expect(accepted.signal!.aborted).toBe(change !== "duplicate");
    act(() => accepted.onLand!(arrival));
    expect(playCue.mock.calls).toEqual(
      change === "duplicate" ? [["card.draw", accepted.signal]] : [],
    );
  },
);
