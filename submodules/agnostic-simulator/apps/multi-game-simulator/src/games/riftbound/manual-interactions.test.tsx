import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  type RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import { useManualInteractions } from "./manual-interactions";
import { manualFeedback } from "./manual-feedback";
vi.mock("../../simulator/audio", () => ({ useSimulatorAudio: () => ({ playCue: vi.fn() }) }));
beforeEach(() => {
  vi.spyOn(window.navigator, "platform", "get").mockReturnValue("MacIntel");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const inspect = vi.fn(),
  recover = vi.fn();

it("previews turn helpers without dispatch and rejects a stale preview", () => {
  const state = fixture(),
    dispatch = vi.fn();
  const { result, rerender } = renderHook(
    ({ state }) =>
      useManualInteractions({
        state,
        viewerId: "a",
        disabled: false,
        dispatch,
        selected: null,
        setSelected: vi.fn(),
        inspect,
      }),
    { initialProps: { state } },
  );
  act(() => result.current.advanceTurn());
  expect(dispatch).not.toHaveBeenCalled();
  expect(result.current.turnProposal?.details.join(" ")).toContain("Draw 1, channel 2");
  act(() => result.current.dismissTurnProposal());
  expect(dispatch).not.toHaveBeenCalled();
  act(() => result.current.advanceTurn());
  const changed = reduceRiftboundClientMatchStateV1(state, {
    type: "set_score",
    actorId: "b",
    value: 1,
    actionId: "score",
    at: 2,
  });
  rerender({ state: changed });
  expect(result.current.turnProposalCurrent).toBe(false);
  act(() => result.current.confirmTurnProposal());
  expect(dispatch).not.toHaveBeenCalled();
  act(() => result.current.dismissTurnProposal());
  act(() => result.current.advanceTurn());
  act(() => result.current.confirmTurnProposal());
  expect(dispatch).toHaveBeenCalledOnce();
  expect(dispatch.mock.calls[0]![0]).toMatchObject({
    expectedRevision: changed.manual!.revision,
    operations: [{ kind: "routine", command: "start" }],
  });
});
function fixture() {
  let s = createRiftboundClientMatchStateV1(
    ["a", "b"],
    {
      cardInstances: { unit: "unit", spell: "spell", gear: "gear", unknown: "unit", rune: "rune" },
      owners: { a: ["unit", "spell", "gear", "rune"], b: ["unknown"] },
    },
    {
      unit: { name: "Unit", cardType: "Unit", domains: [], might: 3 },
      spell: { name: "Spell", cardType: "Spell", domains: [] },
      gear: { name: "Gear", cardType: "Gear", domains: [] },
      rune: { name: "Body Rune", cardType: "Rune", domains: ["Body"] },
    },
  );
  for (const id of ["unit", "spell", "gear"])
    s = reduceRiftboundClientMatchStateV1(s, {
      type: "move_card",
      cardId: id,
      zone: "hand",
      actorId: "a",
      actionId: id,
      at: 0,
    });
  return s;
}

it("hides one assisted drop, keeps the next play face up and declares the hidden spell", () => {
  const state = fixture();
  state.cardDefinitions.spell!.keywords = ["Hidden"];
  const { result } = renderHook(() => {
    const [table, setTable] = useState(state);
    const ui = useManualInteractions({
      state: table,
      viewerId: "a",
      disabled: false,
      selected: null,
      setSelected: vi.fn(),
      inspect,
      dispatch: (input: RiftboundClientMatchActionInputV1) =>
        setTable((current) =>
          reduceRiftboundClientMatchStateV1(current, {
            ...input,
            actorId: "a",
            actionId: crypto.randomUUID(),
            at: 1,
          }),
        ),
    });
    return { ui, table };
  });
  expect(result.current.ui.dragOptions("unknown")).toBeUndefined();
  expect(result.current.ui.dragOptions("unit")?.split).toBeFalsy();
  const options = result.current.ui.dragOptions("spell");
  expect(options?.split).toBe(true);
  expect(options?.place("base", "hide")).toBe(false);
  act(() => {
    options?.place("play", "hide");
  });
  expect(result.current.table.cards.spell).toMatchObject({ zone: "play", face: "down" });
  act(() => {
    result.current.ui.move("unit", "play");
  });
  expect(result.current.table.cards.unit).toMatchObject({ zone: "play", face: "up" });
  act(() => {
    result.current.ui.dragOptions("spell")?.choices[0]?.run();
  });
  expect(result.current.table.cards.spell).toMatchObject({ zone: "chain", face: "up" });
  expect(result.current.table.manual?.chain.at(-1)?.physicalCardId).toBe("spell");
});

function Harness() {
  const [state, setState] = useState(fixture),
    [selected, setSelected] = useState<string | null>(null);
  const ui = useManualInteractions({
    state,
    viewerId: "a",
    disabled: false,
    selected,
    setSelected,
    inspect,
    recover,
    dispatch: (input) =>
      setState((s) =>
        reduceRiftboundClientMatchStateV1(s, {
          ...input,
          actorId: "a",
          actionId: crypto.randomUUID(),
          at: 1,
        }),
      ),
  });
  return (
    <>
      <input aria-label="Chat" />
      <button
        onClick={() =>
          setState((s) => {
            const top = s.manual?.chain.at(-1);
            return top
              ? reduceRiftboundClientMatchStateV1(s, {
                  type: "tabletop",
                  actorId: "b",
                  actionId: crypto.randomUUID(),
                  at: 1,
                  expectedRevision: s.manual?.revision ?? 0,
                  branchId: s.manual?.branchId ?? "initial",
                  operations: [{ kind: "chain_approve", id: top.id, approved: true }],
                })
              : s;
          })
        }
      >
        Approve other seat
      </button>
      <output data-testid="state">
        {JSON.stringify({
          cards: Object.fromEntries(
            Object.entries(state.cards).map(([id, c]) => [
              id,
              {
                zone: c.zone,
                rotation: c.rotation,
                damage: c.counters.damage,
                white: c.mightOverride,
                labels: c.labels,
              },
            ]),
          ),
          chain: state.manual?.chain.length ?? 0,
          tools: ui.toolsOpen,
          mode: ui.mode,
          die: state.manual?.lastRoll,
          replacement: ui.labelReplacement,
        })}
      </output>
      {ui.labelReplacement && (
        <button onClick={() => ui.replaceLabel(1)}>Replace second label</button>
      )}
      {Object.keys(state.cards).map((id) => (
        <button
          key={id}
          onWheel={(e) => ui.wheel(id, e.deltaY, e.ctrlKey)}
          onClick={(e) => ui.gesture(id, e)}
          onContextMenu={(e) => {
            e.preventDefault();
            ui.gesture(id, e, true);
          }}
        >
          {id}
        </button>
      ))}
    </>
  );
}
const text = () => screen.getByTestId("state").textContent ?? "";
it("keeps private inspection open across hosted saves and clears it when seats change", () => {
  const dispatch = vi.fn();
  const state = fixture();
  const { result, rerender } = renderHook(
    ({ pending, viewerId }) =>
      useManualInteractions({
        state,
        viewerId,
        disabled: pending,
        pending,
        selected: null,
        setSelected: vi.fn(),
        inspect,
        dispatch,
      }),
    { initialProps: { pending: false, viewerId: "a" } },
  );
  act(() => result.current.open("piles"));
  expect(result.current.peekOpen).toBe(true);
  rerender({ pending: true, viewerId: "a" });
  expect(result.current.peekOpen).toBe(true);
  act(() =>
    result.current.send([{ kind: "inspect", id: "look", zone: "deck", edge: "top", count: 1 }]),
  );
  expect(dispatch).not.toHaveBeenCalled();
  rerender({ pending: false, viewerId: "a" });
  expect(result.current.peekOpen).toBe(true);
  rerender({ pending: false, viewerId: "b" });
  expect(result.current.peekOpen).toBe(false);
});
it("preserves tools while saving, but dismisses them for a lock or recovery branch", () => {
  const state = fixture();
  const { result, rerender } = renderHook(
    ({ pending, locked, state }) =>
      useManualInteractions({
        state,
        viewerId: "a",
        disabled: pending || locked,
        pending,
        selected: null,
        setSelected: vi.fn(),
        inspect,
        dispatch: vi.fn(),
      }),
    { initialProps: { pending: false, locked: false, state } },
  );
  act(() => result.current.open("table"));
  rerender({ pending: true, locked: false, state });
  expect(result.current.toolsOpen).toBe(true);
  rerender({ pending: false, locked: false, state });
  expect(result.current.toolsOpen).toBe(true);
  rerender({ pending: false, locked: true, state });
  expect(result.current.toolsOpen).toBe(false);
  rerender({ pending: false, locked: false, state });
  act(() => result.current.open("piles"));
  const recovered = structuredClone(state);
  if (recovered.manual) recovered.manual.branchId = "recovered";
  rerender({ pending: false, locked: false, state: recovered });
  expect(result.current.peekOpen).toBe(false);
});
describe("familiar manual inputs at defaults", () => {
  it("plays units exhausted and gear ready, toggles a board card, then trashes once", () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("unit"));
    expect(text()).toContain('"unit":{"zone":"base","rotation":90}');
    fireEvent.click(screen.getByText("unit"));
    expect(text()).toContain('"unit":{"zone":"base","rotation":0}');
    fireEvent.contextMenu(screen.getByText("unit"));
    expect(text()).toContain('"unit":{"zone":"discard","rotation":0}');
    fireEvent.click(screen.getByText("gear"));
    expect(text()).toContain('"gear":{"zone":"base","rotation":0}');
  });
  it("puts a physical hand spell on chain, approves and resolves without a resolver", () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("spell"));
    expect(text()).toContain('"spell":{"zone":"chain"');
    expect(text()).toContain('"chain":1');
    fireEvent.keyDown(window, { key: "s" });
    expect(text()).toContain('"spell":{"zone":"chain"');
    expect(text()).toContain('"chain":1');
    fireEvent.click(screen.getByText("Approve other seat"));
    fireEvent.keyDown(window, { key: "a" });
    fireEvent.keyDown(window, { key: "s" });
    expect(text()).toContain('"spell":{"zone":"discard"');
    expect(text()).toContain('"chain":0');
  });
  it("uses modified chords before bare actions and ignores typing, held keys and composition", () => {
    recover.mockClear();
    render(<Harness />);
    fireEvent.contextMenu(screen.getByText("unit"), { metaKey: true });
    expect(text()).toContain('"unit":{"zone":"banished"');
    fireEvent.keyDown(window, { key: "R", shiftKey: true });
    expect(recover).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "Backspace", metaKey: true });
    expect(recover).toHaveBeenLastCalledWith("forward");
    const before = text();
    fireEvent.keyDown(screen.getByLabelText("Chat"), { key: "d" });
    fireEvent.keyDown(window, { key: "d", repeat: true });
    fireEvent.keyDown(window, { key: "d", isComposing: true });
    expect(text()).toBe(before);
  });
  it("adds an effect from a permanent without moving it and clears held modes on blur", () => {
    render(<Harness />);
    fireEvent.click(screen.getByText("unit"));
    fireEvent.click(screen.getByText("unit"), { shiftKey: true });
    expect(text()).toContain('"unit":{"zone":"base"');
    expect(text()).toContain('"chain":1');
    fireEvent.keyDown(window, { key: "c" });
    fireEvent.click(screen.getByText("unit"));
    expect(text()).toContain('"damage":1');
    fireEvent.wheel(screen.getByText("unit"), { deltaY: -100 });
    expect(text()).toContain('"damage":2');
    fireEvent.wheel(screen.getByText("unit"), { deltaY: 100 });
    expect(text()).toContain('"damage":1');
    fireEvent.blur(window);
    fireEvent.click(screen.getByText("unit"));
    expect(JSON.parse(text()).cards.unit).toMatchObject({ zone: "base", rotation: 0, damage: 1 });
  });
  it("does not duplicate feedback on reconciliation and keeps recovery quiet", () => {
    const before = fixture(),
      after = reduceRiftboundClientMatchStateV1(before, {
        type: "move_card",
        actorId: "a",
        actionId: "play",
        at: 1,
        cardId: "unit",
        zone: "base",
      });
    expect(manualFeedback(before, after)).toEqual(["card.play"]);
    expect(manualFeedback(after, after)).toEqual([]);
    const branch = structuredClone(after);
    if (branch.manual) branch.manual.branchId = "new";
    expect(manualFeedback(after, branch)).toEqual([]);
  });
  it("selects white from the held counter wheel without playing or exhausting its card", () => {
    render(<Harness />);
    fireEvent.keyDown(window, { key: "c" });
    fireEvent.keyDown(window, { key: "1", code: "Digit1" });
    fireEvent.click(screen.getByText("unit"));
    expect(text()).toContain('"white":4');
    expect(text()).toContain('"unit":{"zone":"hand","rotation":0');
    fireEvent.contextMenu(screen.getByText("unit"));
    expect(text()).toContain('"white":3');
    fireEvent.keyUp(window, { key: "c" });
    expect(text()).toContain('"mode":null');
  });
  it("uses the twelve-choice label wheel and requires a replacement for the fourth label", () => {
    render(<Harness />);
    fireEvent.keyDown(window, { key: "l" });
    for (const key of ["2", "3", "5"]) {
      fireEvent.keyDown(window, { key });
      fireEvent.click(screen.getByText("unit"));
    }
    fireEvent.keyDown(window, { key: "6" });
    fireEvent.click(screen.getByText("unit"));
    expect(text()).toContain('"replacement":{"cardId":"unit","label":{"text":"Stunned"}}');
    fireEvent.click(screen.getByText("Replace second label"));
    expect(text()).toContain(
      '"labels":[{"text":"Disarm","count":1},{"text":"Stunned"},{"text":"Shield","count":1}]',
    );
    expect(text()).toContain('"tools":false');
    fireEvent.keyUp(window, { key: "l" });
  });
  it("rolls the selected physical digit while Shift is held and clears the dice wheel", () => {
    render(<Harness />);
    fireEvent.keyDown(window, { key: "R", code: "KeyR", shiftKey: true });
    expect(text()).toContain('"mode":"dice"');
    fireEvent.keyDown(window, { key: "@", code: "Digit2", shiftKey: true });
    expect(text()).toContain('"sides":6');
    expect(text()).toContain('"mode":null');
    expect(text()).toContain('"tools":false');
  });
});

it("does not land a counter merely because a routine materialized an unchanged zero score", () => {
  const before = fixture();
  const after = reduceRiftboundClientMatchStateV1(before, {
    type: "tabletop",
    actorId: "a",
    actionId: "zero-score",
    at: 3,
    expectedRevision: before.manual?.revision ?? 0,
    branchId: before.manual?.branchId ?? "initial",
    operations: [
      {
        kind: "routine",
        command: "start",
        id: "routine",
        draw: 0,
        channel: 0,
        holdPoints: 0,
        clearBuffs: false,
      },
    ],
  });
  expect(manualFeedback(before, after)).toEqual(["turn.change"]);
});

it.each(["seat", "branch", "lock"])("discards an unconfirmed turn helper after %s", (change) => {
  const state = fixture(),
    dispatch = vi.fn();
  const { result, rerender } = renderHook(
    ({ state, viewerId, disabled }) =>
      useManualInteractions({
        state,
        viewerId,
        disabled,
        dispatch,
        selected: null,
        setSelected: vi.fn(),
        inspect,
      }),
    { initialProps: { state, viewerId: "a", disabled: false } },
  );
  act(() => result.current.advanceTurn());
  expect(result.current.turnProposal).not.toBeNull();
  const next = structuredClone(state);
  if (change === "branch") next.manual!.branchId = "recovered";
  rerender({ state: next, viewerId: change === "seat" ? "b" : "a", disabled: change === "lock" });
  expect(result.current.turnProposal).toBeNull();
  act(() => result.current.confirmTurnProposal());
  expect(dispatch).not.toHaveBeenCalled();
});

it("ignores board hotkeys inside helper dialogs", () => {
  const dispatch = vi.fn();
  function DialogHarness() {
    useManualInteractions({
      state: fixture(),
      viewerId: "a",
      disabled: false,
      dispatch,
      selected: null,
      setSelected: vi.fn(),
      inspect,
    });
    return (
      <div role="dialog">
        <button>Helper control</button>
      </div>
    );
  }
  render(<DialogHarness />);
  for (const key of ["d", "s", "a", " "])
    fireEvent.keyDown(screen.getByRole("button", { name: "Helper control" }), { key });
  expect(dispatch).not.toHaveBeenCalled();
});

it("plays manual card and result sounds once per accepted change", () => {
  const move = (state: ReturnType<typeof fixture>, cardId: string, zone: "base" | "deck") =>
    reduceRiftboundClientMatchStateV1(state, {
      type: "move_card",
      actorId: "a",
      actionId: cardId + zone,
      at: 1,
      cardId,
      zone,
    });
  const start = fixture();
  expect(manualFeedback(start, move(start, "unit", "deck"))).toEqual(["card.move"]);
  const board = ["unit", "gear"].reduce(
    (state, cardId) =>
      reduceRiftboundClientMatchStateV1(state, {
        type: "set_face",
        actorId: "a",
        actionId: "face" + cardId,
        cardId,
        face: "up",
        at: 1,
      }),
    move(move(start, "unit", "base"), "gear", "base"),
  );
  const rotate = (state: typeof board, rotation: 0 | 90) =>
    reduceRiftboundClientMatchStateV1(state, {
      type: "rotate",
      actorId: "a",
      actionId: "rotate" + rotation,
      at: 2,
      cardId: "unit",
      rotation,
    });
  const spent = rotate(board, 90),
    ready = rotate(spent, 0);
  expect(manualFeedback(board, spent)).toEqual(["card.exhaust"]);
  expect(manualFeedback(spent, ready)).toEqual(["card.ready"]);
  const attached = reduceRiftboundClientMatchStateV1(ready, {
    type: "attach_card",
    actorId: "a",
    at: 3,
    actionId: "attach",
    cardId: "gear",
    hostId: "unit",
  });
  expect(manualFeedback(ready, attached)).toEqual(["relation.change"]);
  const end = reduceRiftboundClientMatchStateV1(attached, {
    type: "end_game",
    actorId: "a",
    at: 4,
    actionId: "end",
    winnerId: "b",
    reason: "concession",
  });
  expect(manualFeedback(attached, end, "a")).toEqual(["game.loss"]);
  expect(manualFeedback(attached, end, "b")).toEqual(["game.win"]);
  expect(manualFeedback(end, end, "b")).toEqual([]);
});
