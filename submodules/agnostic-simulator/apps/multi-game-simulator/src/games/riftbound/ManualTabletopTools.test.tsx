import { useState } from "react";
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  prepareTabletopHelper,
  type RiftboundClientMatchActionInputV1,
} from "@tcg/riftbound-tabletop";
import { ManualTabletopTools } from "./ManualTabletopTools";
import { useManualInteractions } from "./manual-interactions";
vi.mock("../../simulator/audio", () => ({ useSimulatorAudio: () => ({ playCue: vi.fn() }) }));
afterEach(cleanup);
function fixture() {
  const state = createRiftboundClientMatchStateV1(
    ["a", "b"],
    { cardInstances: { rune: "body" }, owners: { a: ["rune"], b: [] } },
    { body: { name: "Body Rune", cardType: "Rune", domains: ["Body"] } },
  );
  return reduceRiftboundClientMatchStateV1(state, {
    type: "channel_runes",
    count: 1,
    actorId: "a",
    actionId: "setup",
    at: 0,
  });
}
function Harness({
  state,
  viewerId,
  dispatch,
}: {
  state: ReturnType<typeof fixture>;
  viewerId: string;
  dispatch: (action: RiftboundClientMatchActionInputV1) => void;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const ui = useManualInteractions({
    state,
    viewerId,
    disabled: false,
    selected,
    setSelected,
    dispatch,
    inspect: () => {},
  });
  return (
    <MantineProvider env="test">
      <button onClick={() => ui.open("payment")}>Open payment tools</button>
      <button onClick={() => ui.open("table")}>Open table tools</button>
      <button onClick={() => ui.setToolsOpen(false)}>Dismiss tools</button>
      <ManualTabletopTools
        state={state}
        viewerId={viewerId}
        selected={selected}
        setSelected={setSelected}
        interactions={ui}
        inspect={() => {}}
        disabled={false}
      />
    </MantineProvider>
  );
}
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const prepare = () => {
  click("Open payment tools");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.getByRole("region", { name: "Tabletop tools" })).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Energy cost"), { target: { value: "1" } });
  click("Auto Pay · preview");
};
it("keeps payment preparation and edits inert and requires Commit payment", () => {
  const state = fixture(),
    before = structuredClone(state),
    dispatch = vi.fn();
  render(<Harness state={state} viewerId="a" dispatch={dispatch} />);
  prepare();
  expect(dispatch).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Energy cost"), { target: { value: "0" } });
  expect(screen.queryByRole("button", { name: "Commit payment" })).toBeNull();
  expect(dispatch).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Energy cost"), { target: { value: "1" } });
  click("Auto Pay · preview");
  click("Commit payment");
  expect(dispatch).toHaveBeenCalledOnce();
  expect(dispatch.mock.calls[0]![0]).toMatchObject({
    type: "tabletop",
    operations: [{ kind: "payment", energy: 1, exhaust: ["rune"] }],
  });
  expect(state).toEqual(before);
});
it.each(["dismiss", "seat", "revision", "branch"])(
  "discards a prepared payment after %s without submitting it",
  (change) => {
    const state = fixture(),
      dispatch = vi.fn();
    const { rerender } = render(<Harness state={state} viewerId="a" dispatch={dispatch} />);
    prepare();
    expect(screen.getByRole("button", { name: "Commit payment" })).toBeTruthy();
    if (change === "dismiss") click("Dismiss tools");
    else {
      const next = structuredClone(state);
      if (change === "revision") next.manual!.revision++;
      if (change === "branch") next.manual!.branchId = "recovery";
      rerender(
        <Harness state={next} viewerId={change === "seat" ? "b" : "a"} dispatch={dispatch} />,
      );
    }
    click("Open payment tools");
    expect(screen.queryByRole("button", { name: "Commit payment" })).toBeNull();
    expect(dispatch).not.toHaveBeenCalled();
  },
);

function focusState() {
  const state = fixture();
  const proposal = prepareTabletopHelper(
    state,
    "a",
    "Focus",
    [],
    [{ kind: "focus", id: "focus", field: "play", command: "open", score: 0, draw: 0 }],
  );
  return reduceRiftboundClientMatchStateV1(state, {
    ...proposal.batch,
    actorId: "a",
    actionId: "focus",
    at: 1,
  });
}
it("disables passing for a non-holder and dismissal or conquest for a non-initiator while optional remains available", () => {
  const dispatch = vi.fn();
  render(<Harness state={focusState()} viewerId="b" dispatch={dispatch} />);
  click("Open table tools");
  for (const name of ["pass", "dismiss", "Conquer", "Conquer + Score", "Conquer + Draw"]) {
    const button = screen.getByRole("button", { name });
    expect(button.hasAttribute("disabled")).toBe(true);
    fireEvent.click(button);
  }
  expect(dispatch).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "optional" }).hasAttribute("disabled")).toBe(false);
  click("optional");
  expect(dispatch).toHaveBeenCalledOnce();
});
it("keeps conquest available to the initiator after passing focus, but blocks it while a chain is pending", () => {
  let state = focusState();
  const pass = prepareTabletopHelper(
    state,
    "a",
    "Pass",
    [],
    [{ kind: "focus", id: "focus", field: "play", command: "pass", score: 0, draw: 0 }],
  );
  state = reduceRiftboundClientMatchStateV1(state, {
    ...pass.batch,
    actorId: "a",
    actionId: "pass",
    at: 2,
  });
  const dispatch = vi.fn();
  const { rerender } = render(<Harness state={state} viewerId="a" dispatch={dispatch} />);
  click("Open table tools");
  expect(screen.getByRole("button", { name: "pass" }).hasAttribute("disabled")).toBe(true);
  expect(screen.getByRole("button", { name: "dismiss" }).hasAttribute("disabled")).toBe(false);
  expect(screen.getByRole("button", { name: "Conquer" }).hasAttribute("disabled")).toBe(false);
  const chain = prepareTabletopHelper(
    state,
    "a",
    "Add",
    [],
    [{ kind: "chain_add", id: "effect", text: "Test effect" }],
  );
  state = reduceRiftboundClientMatchStateV1(state, {
    ...chain.batch,
    actorId: "a",
    actionId: "chain",
    at: 3,
  });
  rerender(<Harness state={state} viewerId="a" dispatch={dispatch} />);
  expect(screen.getByRole("button", { name: "Conquer" }).hasAttribute("disabled")).toBe(true);
});
