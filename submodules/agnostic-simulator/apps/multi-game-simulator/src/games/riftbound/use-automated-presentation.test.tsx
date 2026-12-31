import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import type { AutomatedFlightHints } from "./ManualCardFlights";
import { observeSimulatorAudioDebug } from "@tcg/simulator-presentation/audio/debug";
import { renderToString } from "react-dom/server";
import { MantineProvider } from "@mantine/core";
import { RiftboundAutomatedPracticePage } from "./AutomatedPractice.page";
import * as practice from "./practice";
import { act, cleanup, renderHook, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { simulatorAudioDebug } from "@tcg/simulator-presentation/audio/debug";
import { createRecordedAutomatedMatch, advanceRecordedAutomatedMatch } from "./bot-match";
import { reportManualMotion } from "./manual-motion-diagnostics";
import { useAutomatedPresentation } from "./use-automated-presentation";
import { BotImpact } from "./BotImpact";

vi.mock("../../simulator/audio", () => ({
  useSimulatorAudio: () => ({
    playCue: (cue: string) => simulatorAudioDebug("started", { cue }),
  }),
}));
vi.mock("./RiftboundTabletop", () => ({
  RiftboundTabletop: (props: {
    animateReadOnly?: boolean;
    sidebarExtra?: import("react").ReactNode;
  }) => (
    <div data-testid="animated-board" data-animated={props.animateReadOnly}>
      <div hidden>{props.sidebarExtra}</div>
    </div>
  ),
}));
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Worker", undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
const opening = () => createRecordedAutomatedMatch("human-vs-bot", 17);

it("presents damage before automatic cleanup and does not leave its combat cue waiting", async () => {
  const match = opening();
  const frame = match.frames[0]!;
  const next = {
    ...match,
    cursor: 2,
    presentationFrom: 0,
    frames: [
      frame,
      { ...frame, events: [{ type: "combatDamage", card: "target", amount: 3, sequence: 1 }] },
      { ...frame, events: [] },
    ],
  };
  const anchor = document.createElement("div");
  anchor.dataset.riftboundCard = "target";
  document.body.append(anchor);
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  const { result, rerender } = renderHook(useAutomatedPresentation, { initialProps: match });
  act(() => result.current.begin(next));
  rerender(next);
  const impact = result.current.overlay.props.children[2];
  expect(impact.type).toBe(BotImpact);
  expect(impact.props.strike.targets).toMatchObject([{ x: 0, y: 0, amount: 3 }]);
  expect(result.current.cues).not.toContain("combat.hit");
  expect(result.current.busy).toBe(true);
  act(() => {
    reportManualMotion("impact:2", "combat-impact", "started");
    simulatorAudioDebug("started", { cue: "combat.hit" });
    reportManualMotion("impact:2", "combat-impact", "settled");
    impact.props.onDone();
  });
  await act(() => vi.advanceTimersByTimeAsync(8000));
  expect(result.current.busy).toBe(false);
  expect(result.current.issue).toBeUndefined();
  anchor.remove();
});

it("tracks cosmetic settlement without blocking input", async () => {
  const match = opening();
  const next = advanceRecordedAutomatedMatch(match, "human", { type: "mulligan", cards: [] }, 0);
  const { result, rerender } = renderHook(useAutomatedPresentation, { initialProps: match });
  act(() => result.current.begin(next, 125));
  rerender(next);
  act(() => reportManualMotion("rune", "rune-transfer", "started"));
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(result.current.busy).toBe(true);
  expect(result.current.inputBlocked).toBe(false);
  act(() => reportManualMotion("rune", "rune-transfer", "settled"));
  await act(() => vi.advanceTimersByTimeAsync(249));
  expect(result.current.busy).toBe(true);
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(result.current.busy).toBe(false);
  expect(result.current.review.steps[0]?.motion).toHaveLength(2);
  expect(result.current.review.steps[0]?.decisionDurationMs).toBe(125);
  expect(result.current.review.steps[0]?.issue).toBeUndefined();
});

it("retains an unfinished-motion failure and requires reset before another transition", async () => {
  const match = opening();
  const next = advanceRecordedAutomatedMatch(match, "human", { type: "mulligan", cards: [] }, 0);
  const { result } = renderHook(useAutomatedPresentation, { initialProps: match });
  act(() => {
    result.current.begin(next);
    reportManualMotion("flight", "card-transfer", "started");
  });
  await act(() => vi.advanceTimersByTimeAsync(8000));
  expect(result.current.issue).toContain("8 seconds");
  expect(() => result.current.begin(next)).toThrow("8 seconds");
  act(() => result.current.reset());
  expect(result.current.review.steps).toHaveLength(0);
  expect(result.current.issue).toBeUndefined();
});

it("defers the result and loss sound until board motion settles", async () => {
  const match = opening();
  const next = advanceRecordedAutomatedMatch(match, "human", { type: "concede" }, 0);
  const { result, rerender } = renderHook(useAutomatedPresentation, { initialProps: match });
  act(() => result.current.begin(next));
  rerender(next);
  act(() => reportManualMotion("board", "board-pose", "started"));
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(result.current.resultVisible).toBe(false);
  expect(result.current.review.steps[0]?.audio).toHaveLength(0);
  act(() => reportManualMotion("board", "board-pose", "settled"));
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(result.current.resultVisible).toBe(true);
  expect(result.current.cues).not.toContain("game.loss");
  expect(result.current.review.steps[0]?.audio).toEqual([
    expect.objectContaining({ label: "started", payload: { cue: "game.loss" } }),
  ]);
});

it("stops scheduling when hidden and cleans pending timers on unmount", () => {
  const match = opening();
  const next = advanceRecordedAutomatedMatch(match, "human", { type: "mulligan", cards: [] }, 0);
  const { result, unmount } = renderHook(useAutomatedPresentation, { initialProps: match });
  vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(result.current.visible).toBe(false);
  act(() => result.current.begin(next));
  const review = result.current.review;
  unmount();
  expect(review.steps[0]?.issue).toContain("interrupted");
  expect(vi.getTimerCount()).toBe(0);
});

it("gates actual page controls and bot scheduling while a transition is active", async () => {
  vi.spyOn(crypto, "getRandomValues").mockImplementation((array) => {
    if (array instanceof Uint32Array) array.fill(16);
    return array;
  });
  const decide = vi
    .spyOn(practice, "decideRiftboundExpertBot")
    .mockImplementation(practice.decideRiftboundBot);
  render(
    <MantineProvider env="test">
      <RiftboundAutomatedPracticePage />
    </MantineProvider>,
  );
  expect(screen.getByTestId("animated-board").getAttribute("data-animated")).toBe("true");
  await act(() => vi.advanceTimersByTimeAsync(3000));
  await act(() => vi.advanceTimersByTimeAsync(3000));
  await act(() => vi.advanceTimersByTimeAsync(2000));
  const first = screen.queryByRole("button", { name: "Play first" });
  if (first) fireEvent.click(first);
  await act(() => vi.advanceTimersByTimeAsync(3000));
  fireEvent.click(screen.getByRole("button", { name: "Confirm deck" }));
  await act(() => vi.advanceTimersByTimeAsync(120));
  await act(() => vi.advanceTimersByTimeAsync(3000));
  await act(() => vi.advanceTimersByTimeAsync(550));
  await act(() => vi.advanceTimersByTimeAsync(850));
  fireEvent.click(screen.getByRole("button", { name: "Keep opening hand" }));
  act(() => reportManualMotion("opening", "card-transfer", "started"));
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(decide).not.toHaveBeenCalled();
  expect(
    screen.getAllByRole("status").some((node) => node.textContent?.includes("Preparing your hand")),
  ).toBe(true);
  expect(screen.queryByRole("button", { name: "Concede" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Confirm action" })).toBeNull();
  act(() => reportManualMotion("opening", "card-transfer", "settled"));
  await act(() => vi.advanceTimersByTimeAsync(249));
  expect(decide).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(1));
  await act(() => vi.advanceTimersByTimeAsync(500));
  expect(decide).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/Action 2 ·/)).toBeTruthy();
});

it("preserves unfinished motion across a hidden interval without expiring its visible-time budget", async () => {
  const match = opening();
  const next = advanceRecordedAutomatedMatch(match, "human", { type: "mulligan", cards: [] }, 0);
  const { result } = renderHook(useAutomatedPresentation, { initialProps: match });
  act(() => {
    result.current.begin(next);
    reportManualMotion("flight", "card-transfer", "started");
  });
  await act(() => vi.advanceTimersByTimeAsync(1000));
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await act(() => vi.advanceTimersByTimeAsync(30000));
  expect(result.current.busy).toBe(true);
  expect(result.current.issue).toBeUndefined();
  hidden.mockReturnValue(false);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  act(() => reportManualMotion("flight", "card-transfer", "settled"));
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(result.current.busy).toBe(false);
  expect(result.current.issue).toBeUndefined();
});

it("renders automated practice on the server without browser globals", () => {
  vi.stubGlobal("document", undefined);
  vi.stubGlobal("window", undefined);
  try {
    const html = renderToString(
      <MantineProvider env="test">
        <RiftboundAutomatedPracticePage />
      </MantineProvider>,
    );
    expect(html).toContain("Preparing game…");
  } finally {
    vi.unstubAllGlobals();
  }
});

it("interrupts cosmetic playback for the next decision without retaining an error", () => {
  const match = opening();
  const next = advanceRecordedAutomatedMatch(match, "human", { type: "mulligan", cards: [] }, 0);
  const following = advanceRecordedAutomatedMatch(next, "bot", { type: "mulligan", cards: [] }, 1);
  const captures: import("./ManualCardFlights").AutomatedFlightHints[] = [];
  const { result, rerender } = renderHook(useAutomatedPresentation, { initialProps: match });
  result.current.captureTransitionRef.current = (hints) => {
    if (hints) captures.push(hints);
  };
  act(() => result.current.begin(next));
  rerender(next);
  expect(result.current.busy).toBe(true);
  expect(result.current.inputBlocked).toBe(false);
  act(() => result.current.begin(following));
  rerender(following);
  expect(captures[0]!.signal?.aborted).toBe(true);
  expect(captures[1]!.signal?.aborted).toBe(false);
  expect(result.current.review.steps[0]!.interruptedByDecision).toBe(true);
  expect(result.current.review.steps[0]!.issue).toBeUndefined();
  expect(result.current.issue).toBeUndefined();
});

it.each(["reset", "decision"])(
  "cancels a pre-hit discard on %s without reviving the impact",
  async (interrupt) => {
    const { createDecisionScene } = await import("./DecisionScenesFixture.page");
    const state = createDecisionScene("get-excited");
    const base = opening();
    const match: import("./bot-match").BotMatch = {
      ...base,
      session: { ...base.session, state },
      frames: [{ state, label: "Discard decision", events: [] }],
    };
    const payment = state.players.p1.hand[0]!;
    const next = advanceRecordedAutomatedMatch(
      match,
      "human",
      { type: "chooseCards", cards: [payment] },
      0,
    );
    const target = Object.values(state.cards).find(
      (card) => card.location === "battlefield:0" && card.zone === "board",
    )!;
    const anchor = document.createElement("div");
    anchor.dataset.riftboundCard = target.id;
    document.body.append(anchor);
    vi.stubGlobal("CSS", { escape: (value: string) => value });
    const { result, rerender } = renderHook(useAutomatedPresentation, { initialProps: match });
    let hints: import("./ManualCardFlights").AutomatedFlightHints | undefined;
    result.current.captureTransitionRef.current = (value) => {
      hints = value;
    };
    act(() => result.current.begin(next));
    rerender(next);
    const pending = hints!;
    act(() => pending.onReady!([payment]));
    expect(result.current.board.cards[payment]?.zone).toBe("discard");
    expect(result.current.board.cards[target.id]?.counters.damage ?? 0).toBe(0);
    expect(result.current.inputBlocked).toBe(false);
    expect(result.current.overlay.props.children[2]).toBeNull();
    if (interrupt === "reset") act(() => result.current.reset());
    else {
      const later = advanceRecordedAutomatedMatch(next, "human", { type: "endTurn" }, 1);
      act(() => result.current.begin(later));
      rerender(later);
    }
    expect(pending.signal?.aborted).toBe(true);
    act(() => pending.onLand!(payment));
    expect(result.current.overlay.props.children[2]).toBeNull();
    expect(result.current.inputBlocked).toBe(false);
    anchor.remove();
  },
);

it("native practice settles an ordered move before the next hit and never repeats its cue", () => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
  const id = game.id("p1", "ogn-088-298");
  const initial = opening();
  const frame = { ...initial.frames[0]!, state: game.state };
  const match = { ...initial, frames: [frame], session: { ...initial.session, state: game.state } };
  const state = structuredClone(game.state);
  state.cards[id]!.location = "battlefield:0";
  state.cards[id]!.damage = 2;
  const next = {
    ...match,
    cursor: 1,
    presentationFrom: 0,
    session: { ...match.session, state },
    frames: [
      frame,
      {
        ...frame,
        state,
        events: [
          { sequence: 1, type: "damage", card: id, amount: 1 },
          { sequence: 2, type: "moved", card: id, location: "battlefield:0" },
          { sequence: 3, type: "damage", card: id, amount: 1 },
        ] as const,
      },
    ],
  };
  const anchor = document.createElement("div");
  anchor.dataset.riftboundCard = id;
  document.body.append(anchor);
  const captures: AutomatedFlightHints[] = [];
  const cues: unknown[] = [];
  const stop = observeSimulatorAudioDebug((event) => {
    if (event.label === "started") cues.push(event.payload);
  });
  try {
    const { result, rerender } = renderHook(useAutomatedPresentation, { initialProps: match });
    result.current.captureTransitionRef.current = (hints) => {
      if (hints) captures.push(hints);
    };
    act(() => result.current.begin(next));
    rerender(next);
    const ordered = () => result.current.overlay.props.children.at(-1);
    expect(ordered().type).toBe(BotImpact);
    expect(result.current.inputBlocked).toBe(true);
    act(() => {
      ordered().props.onDone();
    });
    expect(ordered()).toBeNull();
    expect(captures).toHaveLength(1);
    act(() => captures[0]!.board!.onReady([id]));
    expect(ordered()).toBeNull();
    act(() => captures[0]!.board!.onLand(id));
    expect(ordered().type).toBe(BotImpact);
    act(() => {
      ordered().props.onDone();
    });
    expect(captures).toHaveLength(2);
    // Final-snapshot contacts must exclude the already-presented movement event.
    act(() => captures[1]!.board!.onReady([]));
    expect(
      cues.filter(
        (payload) =>
          payload !== null &&
          typeof payload === "object" &&
          "cue" in payload &&
          payload.cue === "card.move",
      ),
    ).toHaveLength(1);
    expect(ordered()).toBeNull();
  } finally {
    stop();
    anchor.remove();
  }
});

it("keeps one audio fallback for damage with no visible impact target", () => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  const match = opening(),
    frame = match.frames[0]!;
  const next = {
    ...match,
    cursor: 1,
    presentationFrom: 0,
    frames: [
      frame,
      { ...frame, events: [{ type: "damage", card: "departed", amount: 2, sequence: 1 }] },
    ],
  };
  const { result, rerender } = renderHook(useAutomatedPresentation, { initialProps: match });
  act(() => result.current.begin(next));
  rerender(next);
  expect(result.current.cues).toEqual(["combat.hit"]);
});
