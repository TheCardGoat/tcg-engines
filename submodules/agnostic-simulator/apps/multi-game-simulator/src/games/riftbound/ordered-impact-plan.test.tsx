import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
import { projectRiftboundPractice } from "./practice-projection";
import { orderedImpactPlan } from "./ordered-impact-plan";
import { useOrderedImpacts } from "./use-ordered-impacts";
import type { AutomatedFlightHints } from "./ManualCardFlights";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
function fixture() {
  const game = new RiftboundTestEngine({ p1: { board: [{ cardId: "ogn-088-298" }] } });
  const id = game.id("p1", "ogn-088-298");
  const before = projectRiftboundPractice(game.state, "p1");
  const after = structuredClone(before);
  after.cards[id]!.counters.damage = 3;
  const plan = orderedImpactPlan(
    "p1",
    [
      { sequence: 1, type: "damage", card: id, amount: 1 },
      { sequence: 2, type: "moved", card: id, location: "battlefield:0" },
      { sequence: 3, type: "damage", card: id, amount: 1 },
      { sequence: 4, type: "recalled", card: id, location: "p1:base" },
      { sequence: 5, type: "damage", card: id, amount: 1 },
    ],
    before,
    after,
    8,
  )!;
  return { plan, id, before, after };
}

it("retains every intermediate move and only damage that has already landed", () => {
  const { plan, id, before, after } = fixture();
  expect(plan.stages.map((stage) => stage.kind)).toEqual([
    "impact",
    "transfer",
    "impact",
    "transfer",
    "impact",
  ]);
  const poses = plan.stages.map(
    (stage) => (stage.kind === "transfer" ? stage.plan.board : stage.board).cards[id]!,
  );
  expect(poses.map((card) => card.zone)).toEqual(["base", "play", "play", "base", "base"]);
  expect(poses.map((card) => card.counters.damage ?? 0)).toEqual([0, 1, 1, 2, 2]);
  expect([...plan.ownedIds]).toEqual(["8:2", "8:4"]);
  expect(before.cards[id]!.counters.damage).toBeUndefined();
  expect(after.cards[id]!.counters.damage).toBe(3);
});

it.each([false, true])(
  "waits for real movement contact and cancels remaining stages=%s",
  (cancel) => {
    vi.stubGlobal("CSS", { escape: (value: string) => value });
    const { plan, id } = fixture();
    const anchor = document.createElement("div");
    anchor.dataset.riftboundCard = id;
    document.body.append(anchor);
    const captured: AutomatedFlightHints[] = [];
    const capture = {
      current: (hints?: AutomatedFlightHints) => {
        if (hints) captured.push(hints);
      },
    };
    const play = vi.fn(),
      done = vi.fn(),
      controller = new AbortController();
    const { result } = renderHook(() => useOrderedImpacts(capture, play));
    act(() => result.current.run(plan, 8, controller.signal, done));
    expect(result.current.board!.cards[id]!.zone).toBe("base");
    // Settle the displayed first impact through the same callback used by the renderer.
    act(() => {
      result.current.overlay!.props.onDone();
    });
    expect(captured).toHaveLength(1);
    expect(result.current.overlay).toBeNull();
    act(() => captured[0]!.board!.onReady([id]));
    expect(result.current.overlay).toBeNull();
    if (cancel) controller.abort();
    act(() => captured[0]!.board!.onLand(id));
    if (cancel) {
      expect(result.current.overlay).toBeNull();
      expect(play).not.toHaveBeenCalled();
      expect(done).not.toHaveBeenCalled();
      return;
    }
    expect(play.mock.calls).toEqual([["card.move"]]);
    expect(result.current.overlay!.props.strike.targets).toHaveLength(1);
    expect(result.current.board!.cards[id]!.counters.damage).toBe(1);
    act(() => {
      result.current.overlay!.props.onDone();
    });
    act(() => {
      captured[1]!.board!.onReady([id]);
      captured[1]!.board!.onLand(id);
    });
    expect(result.current.board!.cards[id]!.zone).toBe("base");
    act(() => {
      result.current.overlay!.props.onDone();
    });
    expect(done).toHaveBeenCalledOnce();
    expect(result.current.busy).toBe(false);
    expect(play.mock.calls).toEqual([["card.move"], ["card.move"]]);
  },
);

it("applies heal, buff, debuff and status stages before later hits without double-counting Buff Might", () => {
  const { id, before, after } = fixture();
  const events = [
    { sequence: 1, type: "damage", card: id, amount: 3 },
    { sequence: 2, type: "healed", card: id, amount: 2 },
    { sequence: 3, type: "buffed", card: id, amount: 1 },
    { sequence: 4, type: "mightChanged", card: id, amount: 1 },
    { sequence: 5, type: "stunned", card: id },
    { sequence: 6, type: "empowered", card: id },
    { sequence: 7, type: "disempowered", card: id },
    { sequence: 8, type: "mightChanged", card: id, amount: -2 },
    { sequence: 9, type: "damage", card: id, amount: 1 },
  ];
  const plan = orderedImpactPlan("p1", events, before, after, 9)!;
  expect(plan.stages.map((stage) => stage.kind)).toEqual([
    "impact",
    "feedback",
    "feedback",
    "feedback",
    "feedback",
    "feedback",
    "feedback",
    "impact",
  ]);
  const last = plan.stages.at(-1)!;
  if (last.kind !== "impact") throw new Error("Expected final impact");
  expect(last.board.cards[id]).toMatchObject({
    buff: 1,
    mightOverride: 6,
    counters: { damage: 1, stunned: 1, empowered: 0, might: -2 },
  });
  expect([...plan.ownedIds]).toEqual(["9:2", "9:3", "9:4", "9:5", "9:6", "9:7", "9:8"]);
  expect(before.cards[id]!.buff).toBe(0);
});

it("holds the next impact until shared stat feedback settles", () => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  const { id, before, after } = fixture();
  const anchor = document.createElement("div");
  anchor.dataset.riftboundCard = id;
  anchor.getBoundingClientRect = () => new DOMRect(10, 10, 90, 130);
  document.body.append(anchor);
  const plan = orderedImpactPlan(
    "p1",
    [
      { sequence: 1, type: "damage", card: id, amount: 2 },
      { sequence: 2, type: "healed", card: id, amount: 1 },
      { sequence: 3, type: "damage", card: id, amount: 1 },
    ],
    before,
    after,
    2,
  )!;
  const play = vi.fn(),
    done = vi.fn();
  const { result } = renderHook(() => useOrderedImpacts({ current: null }, play));
  act(() => result.current.run(plan, 2, new AbortController().signal, done));
  act(() => {
    result.current.overlay!.props.onDone();
  });
  expect(result.current.overlay!.props.entries).toMatchObject([{ id: "2:2", action: "heal" }]);
  expect(result.current.board!.cards[id]!.counters.damage).toBe(1);
  expect(done).not.toHaveBeenCalled();
  act(() => {
    result.current.overlay!.props.onDone();
  });
  expect(result.current.overlay!.props.strike.targets).toHaveLength(1);
  act(() => {
    result.current.overlay!.props.onDone();
  });
  expect(done).toHaveBeenCalledOnce();
});

it("carries pre-hit movement, Buff and stun into the first impact", () => {
  const { id, before, after } = fixture();
  const plan = orderedImpactPlan(
    "p1",
    [
      { sequence: 1, type: "moved", card: id, location: "battlefield:0" },
      { sequence: 2, type: "buffed", card: id, amount: 1 },
      { sequence: 3, type: "mightChanged", card: id, amount: 1 },
      { sequence: 4, type: "stunned", card: id },
      { sequence: 5, type: "damage", card: id, amount: 2 },
    ],
    before,
    after,
    4,
  )!;
  expect(plan.stages.map((stage) => stage.kind)).toEqual([
    "transfer",
    "feedback",
    "feedback",
    "impact",
  ]);
  const impact = plan.stages.at(-1)!;
  if (impact.kind !== "impact") throw new Error("Expected impact");
  expect(impact.board.cards[id]).toMatchObject({
    zone: "play",
    buff: 1,
    mightOverride: 8,
    counters: { stunned: 1 },
  });
  expect(impact.board.cards[id]!.counters.damage ?? 0).toBe(0);
  expect([...plan.ownedIds]).toEqual(["4:1", "4:2", "4:3", "4:4"]);
});

it("preserves repeated pre-hit movement even when the final position matches the initial position", () => {
  const { id, before, after } = fixture();
  const plan = orderedImpactPlan(
    "p1",
    [
      { sequence: 1, type: "moved", card: id, location: "battlefield:0" },
      { sequence: 2, type: "recalled", card: id, location: "p1:base" },
      { sequence: 3, type: "damage", card: id, amount: 2 },
    ],
    before,
    after,
    4,
  )!;
  expect(plan.stages.map((stage) => stage.kind)).toEqual(["transfer", "transfer", "impact"]);
});

it.each(["base", "play"] as const)(
  "retains intermediate control and correct %s row before later hits",
  (zone) => {
    const { id, before, after } = fixture();
    before.cards[id]!.zone = zone;
    after.cards[id]!.zone = zone;
    before.zoneOrder = { [`p1:${zone}`]: [id] };
    const plan = orderedImpactPlan(
      "p1",
      [
        { sequence: 1, type: "controlChanged", card: id, player: "p2" },
        { sequence: 2, type: "damage", card: id, amount: 1 },
        { sequence: 3, type: "controlChanged", card: id, player: "p1" },
        { sequence: 4, type: "damage", card: id, amount: 1 },
      ],
      before,
      after,
      10,
    )!;
    expect(plan.stages.map((stage) => stage.kind)).toEqual([
      "feedback",
      "impact",
      "feedback",
      "impact",
    ]);
    const hits = plan.stages.filter((stage) => stage.kind === "impact");
    expect(hits.map((stage) => stage.board.cards[id]!.controllerId)).toEqual(["p2", "p1"]);
    expect(hits[0]!.board.zoneOrder[`${zone === "base" ? "p1" : "p2"}:${zone}`]).toEqual([id]);
    expect(hits[1]!.board.zoneOrder[`p1:${zone}`]).toEqual([id]);
    expect([...plan.ownedIds]).toEqual(["10:1", "10:3"]);
    expect(before.cards[id]!.controllerId).toBe("p1");
  },
);

it("retains each public attachment and detachment before subsequent damage", () => {
  const { id, before, after } = fixture();
  before.cards.gear = { ...before.cards[id]!, id: "gear", attachedTo: undefined };
  before.cards.host = { ...before.cards[id]!, id: "host", zone: "play" };
  before.zoneOrder["p1:base"] = [id, "gear"];
  before.zoneOrder["p1:play"] = ["host"];
  const plan = orderedImpactPlan(
    "p1",
    [
      { sequence: 1, type: "damage", card: id, amount: 1 },
      { sequence: 2, type: "attached", card: "gear", source: "host", location: "battlefield:0" },
      { sequence: 3, type: "damage", card: "host", amount: 1 },
      { sequence: 4, type: "detached", card: "gear", source: "host", location: "battlefield:0" },
      { sequence: 5, type: "damage", card: "host", amount: 1 },
    ],
    before,
    after,
    11,
  )!;
  const hits = plan.stages.filter((stage) => stage.kind === "impact");
  expect(hits.map((stage) => stage.board.cards.gear!.attachedTo)).toEqual([
    undefined,
    "host",
    undefined,
  ]);
  expect(hits[1]!.board.zoneOrder["p1:base"]).toEqual([id]);
  expect(hits[1]!.board.zoneOrder["p1:play"]).toEqual(["host", "gear"]);
  expect(hits[2]!.board.cards.gear!.zone).toBe("play");
  expect(hits[2]!.board.cards.host!.counters.damage).toBe(1);
  expect([...plan.ownedIds]).toEqual(["11:2", "11:4"]);
  expect(before.cards.gear!.attachedTo).toBeUndefined();
});

it("pulses the old public relation anchor before committing the new controller for the next hit", () => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  const { id, before, after } = fixture();
  const anchor = document.createElement("div");
  anchor.dataset.riftboundCard = id;
  anchor.getBoundingClientRect = () => new DOMRect(20, 30, 80, 110);
  document.body.append(anchor);
  const plan = orderedImpactPlan(
    "p1",
    [
      { sequence: 1, type: "controlChanged", card: id, player: "p2" },
      { sequence: 2, type: "damage", card: id, amount: 1 },
    ],
    before,
    after,
    12,
  )!;
  const play = vi.fn();
  const done = vi.fn();
  const controller = new AbortController();
  const { result } = renderHook(() => useOrderedImpacts({ current: null }, play));
  act(() => result.current.run(plan, 12, controller.signal, done));
  expect(result.current.board!.cards[id]!.controllerId).toBe("p1");
  expect(result.current.overlay!.props.entries).toMatchObject([{ action: "ownership" }]);
  expect(play).not.toHaveBeenCalled();
  act(() => {
    result.current.overlay!.props.onDone();
  });
  expect(result.current.board!.cards[id]!.controllerId).toBe("p2");
  expect(result.current.overlay!.props.strike.targets).toHaveLength(1);
  act(() => {
    result.current.overlay!.props.onDone();
  });
  expect(done).toHaveBeenCalledOnce();
});

it.each([false, true])(
  "waits for relation pose contacts before the next impact, cancel=%s",
  (cancel) => {
    vi.stubGlobal("CSS", { escape: (value: string) => value });
    const { id, before, after } = fixture();
    const anchor = document.createElement("div");
    anchor.dataset.riftboundCard = id;
    anchor.getBoundingClientRect = () => new DOMRect(20, 30, 80, 110);
    document.body.append(anchor);
    const plan = orderedImpactPlan(
      "p1",
      [
        { sequence: 1, type: "controlChanged", card: id, player: "p2" },
        { sequence: 2, type: "damage", card: id, amount: 1 },
      ],
      before,
      after,
      13,
    )!;
    const captures: AutomatedFlightHints[] = [];
    const play = vi.fn(),
      done = vi.fn(),
      controller = new AbortController();
    const { result } = renderHook(() =>
      useOrderedImpacts(
        {
          current: (hints) => {
            if (hints) captures.push(hints);
          },
        },
        play,
      ),
    );
    act(() => result.current.run(plan, 13, controller.signal, done));
    act(() => {
      result.current.overlay!.props.onDone();
    });
    expect(result.current.overlay).toBeNull();
    expect(captures).toHaveLength(1);
    act(() => captures[0]!.board!.onReady([id]));
    expect(result.current.overlay).toBeNull();
    if (cancel) controller.abort();
    act(() => captures[0]!.board!.onLand(id));
    if (cancel) expect(result.current.overlay).toBeNull();
    else expect(result.current.overlay!.props.strike.targets).toHaveLength(1);
    expect(play).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
  },
);

it("releases an unmeasurable relation pose without waiting for a nonexistent landing", () => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  const { id, before, after } = fixture();
  const plan = orderedImpactPlan(
    "p1",
    [
      { sequence: 1, type: "controlChanged", card: id, player: "p2" },
      { sequence: 2, type: "damage", card: id, amount: 1 },
    ],
    before,
    after,
    14,
  )!;
  const captures: AutomatedFlightHints[] = [];
  const play = vi.fn(),
    done = vi.fn();
  const { result } = renderHook(() =>
    useOrderedImpacts(
      {
        current: (hints) => {
          if (hints) captures.push(hints);
        },
      },
      play,
    ),
  );
  act(() => result.current.run(plan, 14, new AbortController().signal, done));
  expect(captures).toHaveLength(1);
  expect(result.current.busy).toBe(true);
  act(() => captures[0]!.board!.onReady([]));
  expect(done).toHaveBeenCalledOnce();
  expect(result.current.busy).toBe(false);
  expect(play.mock.calls).toEqual([["relation.change"]]);
});

it("retains both opposite orientation actions before the first hit", () => {
  const { id, before, after } = fixture();
  const plan = orderedImpactPlan(
    "p1",
    [
      { sequence: 1, type: "exhausted", card: id },
      { sequence: 2, type: "readied", card: id },
      { sequence: 3, type: "damage", card: id, amount: 1 },
    ],
    before,
    after,
    15,
  )!;
  expect(plan.stages.map((stage) => stage.kind)).toEqual(["transfer", "transfer", "impact"]);
  expect(
    plan.stages.map(
      (stage) => (stage.kind === "transfer" ? stage.plan.board : stage.board).cards[id]!.rotation,
    ),
  ).toEqual([90, 0, 0]);
  expect([...plan.ownedIds]).toEqual(["15:1", "15:2"]);
});

it("reconciles interrupted Buff observations with the engine net Might delta", () => {
  const { id, before, after } = fixture();
  const base = before.cards[id]!.mightOverride ?? 0;
  const plan = orderedImpactPlan(
    "p1",
    [
      { sequence: 1, type: "buffed", card: id, amount: 1 },
      { sequence: 2, type: "damage", card: id, amount: 1 },
      { sequence: 3, type: "mightChanged", card: id, amount: 2 },
      { sequence: 4, type: "damage", card: id, amount: 1 },
    ],
    before,
    after,
    16,
  )!;
  expect(plan.stages.map((stage) => stage.kind)).toEqual([
    "feedback",
    "impact",
    "feedback",
    "impact",
  ]);
  const hits = plan.stages.filter((stage) => stage.kind === "impact");
  expect(hits[0]!.board.cards[id]!.buff).toBe(1);
  expect(hits[1]!.board.cards[id]!.buff).toBe(1);
  expect(hits[1]!.board.cards[id]!.mightOverride! + hits[1]!.board.cards[id]!.buff!).toBe(base + 2);
});

it("consumes the anonymous return slot on a later public play in the same sequence", () => {
  const { id, before, after } = fixture();
  const plan = orderedImpactPlan(
    "p2",
    [
      { sequence: 1, type: "returned", card: id, player: "p1" },
      { sequence: 2, type: "played", card: id, player: "p1", location: "p1:base" },
      { sequence: 3, type: "damage", card: id, amount: 1 },
    ],
    before,
    after,
    24,
  )!;
  expect(plan.stages.map((stage) => stage.kind)).toEqual(["transfer", "transfer", "impact"]);
  const returned = plan.stages[0]!;
  const played = plan.stages[1]!;
  if (returned.kind !== "transfer" || played.kind !== "transfer")
    throw new Error("Expected transfers");
  const hidden = returned.plan.board.zoneOrder["p1:hand"]![0]!;
  expect(returned.plan.board.cards[hidden]!.cardId).toBe("");
  expect(played.plan.board.cards[hidden]).toBeUndefined();
  expect(played.plan.board.zoneOrder["p1:hand"]).toEqual([]);
  expect(played.plan.sources[id]).toBe(hidden);
  expect(played.plan.board.zoneOrder["p1:base"]).toContain(id);
});

it("does not reveal later damage in a re-entering card's arrival pose", () => {
  const { id, before, after } = fixture();
  const plan = orderedImpactPlan(
    "p2",
    [
      { sequence: 1, type: "returned", card: id, player: "p1" },
      {
        sequence: 2,
        type: "played",
        arrival: { damage: 0, buff: 0, ready: false, stunned: false, empowered: 0 },
        card: id,
        player: "p1",
        location: "p1:base",
      },
      { sequence: 3, type: "damage", card: id, amount: 3 },
    ],
    before,
    after,
    25,
  )!;
  const arrival = plan.stages[1]!;
  if (arrival.kind !== "transfer") throw new Error("Expected arrival");
  expect(arrival.plan.board.cards[id]!.counters.damage ?? 0).toBe(0);
});

it.each([false, true])(
  "keeps canonical-first Buff values exact at the next hit, clamp=%s",
  (clamp) => {
    const { id, before, after } = fixture();
    if (clamp) before.cards[id]!.mightOverride = -1;
    const base = clamp ? 0 : before.cards[id]!.mightOverride!;
    const plan = orderedImpactPlan(
      "p1",
      [
        { sequence: 1, type: "mightChanged", card: id, amount: 2 },
        { sequence: 2, type: "buffed", card: id, amount: 1 },
        { sequence: 3, type: "damage", card: id, amount: 1 },
      ],
      before,
      after,
      30,
    )!;
    const stage = plan.stages.at(-1)!;
    if (stage.kind !== "impact") throw new Error("Expected impact");
    expect(stage.board.cards[id]!.mightOverride! + stage.board.cards[id]!.buff!).toBe(base + 2);
  },
);

it("does not apply a canonical-first reduction twice", () => {
  const { id, before, after } = fixture();
  const base = before.cards[id]!.mightOverride!;
  const plan = orderedImpactPlan(
    "p1",
    [
      { sequence: 1, type: "mightChanged", card: id, amount: -2 },
      { sequence: 2, type: "mightReduced", card: id, amount: 2 },
      { sequence: 3, type: "damage", card: id, amount: 1 },
    ],
    before,
    after,
    31,
  )!;
  expect(plan.stages.map((stage) => stage.kind)).toEqual(["feedback", "impact"]);
  const last = plan.stages.at(-1)!;
  if (last.kind !== "impact") throw new Error("Expected impact");
  expect(last.board.cards[id]!.mightOverride).toBe(base - 2);
});
