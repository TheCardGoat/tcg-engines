import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
  prepareTabletopHelper,
} from "@tcg/riftbound-tabletop";
import {
  RiftboundOpeningGuide,
  prepareOpeningBattlefield,
  prepareOpeningChampion,
} from "./RiftboundOpeningGuide";
afterEach(cleanup);
function fixture() {
  return createRiftboundClientMatchStateV1(
    ["a", "b"],
    {
      cardInstances: {
        f1: "field1",
        f2: "field2",
        f3: "field1",
        champ: "champion",
        other: "unit",
        other2: "unit",
        other3: "unit",
      },
      owners: { a: ["f1", "f2", "f3", "champ", "other", "other2", "other3"], b: [] },
    },
    {
      field1: { name: "First field", cardType: "Battlefield", domains: [] },
      field2: { name: "Second field", cardType: "Battlefield", domains: [] },
      champion: { name: "Chosen champion", cardType: "Unit", domains: [], tags: ["Champion"] },
      unit: { name: "Other unit", cardType: "Unit", domains: [] },
    },
  );
}
it("keeps one battlefield face up and preserves the unused field in its pile", () => {
  const state = fixture();
  const proposal = prepareOpeningBattlefield(state, "a", "f2");
  const next = reduceRiftboundClientMatchStateV1(state, {
    ...proposal.batch,
    actorId: "a",
    actionId: "choose",
    at: 1,
  });
  expect(next.cards.f1).toMatchObject({ zone: "battlefields", face: "down" });
  expect(next.cards.f2).toMatchObject({ zone: "battlefields", face: "up" });
  expect(Object.keys(next.cards)).toHaveLength(7);
  expect(state.cards.f1!.face).toBe("up");
});
it("chooses a champion only after private inspection and closes the inspection", () => {
  const state = fixture();
  expect(() => prepareOpeningChampion(state, "a", "champ")).toThrow(/Inspect/);
  const inspect = prepareTabletopHelper(
    state,
    "a",
    "Inspect",
    [],
    [{ kind: "inspect", id: "peek", zone: "deck", count: 4, edge: "top" }],
  );
  const inspected = reduceRiftboundClientMatchStateV1(state, {
    ...inspect.batch,
    actorId: "a",
    actionId: "inspect",
    at: 1,
  });
  expect(() => prepareOpeningChampion(inspected, "a", "other")).toThrow(/champion/);
  const entropy = vi.fn(() => 0);
  const proposal = prepareOpeningChampion(inspected, "a", "champ", entropy);
  expect(entropy).toHaveBeenCalledTimes(2);
  const next = reduceRiftboundClientMatchStateV1(inspected, {
    ...proposal.batch,
    actorId: "a",
    actionId: "champion",
    at: 2,
  });
  expect(next.cards.champ).toMatchObject({ zone: "champion", face: "up" });
  expect(next.cards.other!.zone).toBe("deck");
  expect(next.manual?.inspections.peek).toBeUndefined();
  expect(next.zoneOrder["a:deck"]).toEqual(["other2", "other3", "other"]);
});
it("does not submit setup until the player reviews and confirms", () => {
  const dispatch = vi.fn();
  const { container } = render(
    <MantineProvider env="test">
      <RiftboundOpeningGuide state={fixture()} viewerId="a" dispatch={dispatch} />
    </MantineProvider>,
  );
  const cards = container.querySelectorAll<HTMLButtonElement>(".card-grid button");
  fireEvent.click(cards[1]!);
  fireEvent.click(screen.getByRole("button", { name: "Review setup step" }));
  expect(dispatch).not.toHaveBeenCalled();
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Confirm setup step" }));
  expect(dispatch).toHaveBeenCalledOnce();
  expect(dispatch.mock.calls[0]![0].operations).toHaveLength(3);
});

it.each(["f1", "f2"])(
  "places chosen battlefield %s on top even when it was first or middle",
  (selected) => {
    const state = fixture();
    const proposal = prepareOpeningBattlefield(state, "a", selected);
    const next = reduceRiftboundClientMatchStateV1(state, {
      ...proposal.batch,
      actorId: "a",
      actionId: "choose",
      at: 1,
    });
    expect(next.zoneOrder["a:battlefields"]?.at(-1)).toBe(selected);
    expect(["f1", "f2", "f3"].filter((id) => next.cards[id]!.face === "up")).toEqual([selected]);
  },
);

function withUsedFields(names: string[]) {
  const state = fixture();
  state.battlefieldSeries = {
    usedNamesByPlayer: { a: names, b: [] },
    selectedNamesByPlayer: {},
  };
  return state;
}

it("excludes every copy of a battlefield used in an earlier completed game", () => {
  const state = withUsedFields(["First field"]);
  expect(() => prepareOpeningBattlefield(state, "a", "f1")).toThrow(/remaining/);
  expect(() => prepareOpeningBattlefield(state, "a", "f3")).toThrow(/remaining/);
  expect(() => prepareOpeningBattlefield(state, "a", "f2")).not.toThrow();
  const { container } = render(
    <MantineProvider env="test">
      <RiftboundOpeningGuide state={state} viewerId="a" dispatch={vi.fn()} />
    </MantineProvider>,
  );
  expect(container.querySelectorAll(".card-grid button")).toHaveLength(1);
  expect(screen.getByText(/1 battlefield available/)).toBeTruthy();
});

it("keeps all battlefields available when the series has no completed battlefield history", () => {
  const { container } = render(
    <MantineProvider env="test">
      <RiftboundOpeningGuide state={withUsedFields([])} viewerId="a" dispatch={vi.fn()} />
    </MantineProvider>,
  );
  expect(container.querySelectorAll(".card-grid button")).toHaveLength(3);
});

it("blocks a reviewed field if a new server snapshot marks it used", () => {
  const dispatch = vi.fn();
  const view = (state: ReturnType<typeof fixture>) => (
    <MantineProvider env="test">
      <RiftboundOpeningGuide state={state} viewerId="a" dispatch={dispatch} />
    </MantineProvider>
  );
  const { container, rerender } = render(view(fixture()));
  fireEvent.click(container.querySelectorAll<HTMLButtonElement>(".card-grid button")[0]!);
  fireEvent.click(screen.getByRole("button", { name: "Review setup step" }));
  rerender(view(withUsedFields(["First field"])));
  const confirm = screen.getByRole<HTMLButtonElement>("button", { name: "Confirm setup step" });
  expect(confirm.disabled).toBe(true);
  fireEvent.click(confirm);
  expect(dispatch).not.toHaveBeenCalled();
});

it("keeps the committed battlefield after a draw or reconnect", () => {
  const state = withUsedFields([]);
  state.battlefieldSeries!.selectedNamesByPlayer.a = "Second field";
  expect(() => prepareOpeningBattlefield(state, "a", "f1")).toThrow(/remaining/);
  expect(() => prepareOpeningBattlefield(state, "a", "f2")).not.toThrow();
  const dispatch = vi.fn();
  const { container } = render(
    <MantineProvider env="test">
      <RiftboundOpeningGuide state={state} viewerId="a" dispatch={dispatch} />
    </MantineProvider>,
  );
  expect(screen.getByText(/Battlefield selected: Second field/)).toBeTruthy();
  expect(container.querySelectorAll(".card-grid button")).toHaveLength(0);
  expect(
    screen.getByRole<HTMLButtonElement>("button", { name: "Review setup step" }).disabled,
  ).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Step already complete" }));
  expect(screen.getByRole("button", { name: "Inspect deck for champion" })).toBeTruthy();
  expect(dispatch).not.toHaveBeenCalled();
});
