import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createRiftboundClientMatchStateV1,
  reduceRiftboundClientMatchStateV1,
} from "@tcg/riftbound-tabletop";
import { AssistedHelpers } from "./AssistedHelpers";

afterEach(cleanup);
function fixture() {
  const state = createRiftboundClientMatchStateV1(
    ["a", "b"],
    {
      cardInstances: { spare: "ogn-211-298", replacement: "ogn-211-298", source: "ogn-211-298" },
      owners: { a: ["spare", "replacement", "source"], b: [] },
    },
    {
      "ogn-211-298": {
        name: "Faithful Manufactor",
        cardType: "Unit",
        domains: [],
        rulesText: "When you play me, play a Recruit here.",
      },
    },
  );
  return reduceRiftboundClientMatchStateV1(state, {
    type: "draw",
    count: 1,
    ownerId: "a",
    actorId: "a",
    actionId: "draw",
    at: 1,
  });
}
describe("assisted helper confirmation", () => {
  it("does not dispatch from a token reminder, preview, edit, or dismissal", () => {
    const dispatch = vi.fn();
    const before = fixture();
    const view = (state: typeof before) => (
      <MantineProvider env="test">
        <AssistedHelpers state={state} viewerId="a" disabled={false} dispatch={dispatch} />
      </MantineProvider>
    );
    const { rerender } = render(view(before));
    const played = reduceRiftboundClientMatchStateV1(before, {
      type: "move_card",
      cardId: "source",
      zone: "base",
      actorId: "a",
      actionId: "play",
      at: 2,
    });
    rerender(view(played));
    expect(screen.getByLabelText("Quantity")).toBeTruthy();
    expect(dispatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Review changes" }));
    expect(dispatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.change(screen.getByLabelText("Quantity"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Review changes" }));
    expect(screen.getByText("Create 2 Recruit token(s)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(dispatch).not.toHaveBeenCalled();
  });
  it("submits exactly the reviewed batch and disables stale previews", () => {
    const dispatch = vi.fn(),
      state = fixture();
    const view = (s: typeof state) => (
      <MantineProvider env="test">
        <AssistedHelpers state={s} viewerId="a" disabled={false} dispatch={dispatch} />
      </MantineProvider>
    );
    const { rerender } = render(view(state));
    fireEvent.click(screen.getByRole("button", { name: "Gameplay helpers" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("region", { name: "Gameplay helpers" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Review changes" }));
    const changed = reduceRiftboundClientMatchStateV1(state, {
      type: "set_score",
      value: 1,
      actorId: "b",
      actionId: "score",
      at: 2,
    });
    rerender(view(changed));
    fireEvent.click(screen.getByRole("button", { name: "Apply confirmed changes" }));
    expect(dispatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Edit" }));
    fireEvent.click(screen.getByRole("button", { name: "Review changes" }));
    fireEvent.click(screen.getByRole("button", { name: "Apply confirmed changes" }));
    expect(dispatch).toHaveBeenCalledOnce();
    expect(dispatch.mock.calls[0]![0]).toMatchObject({
      type: "tabletop",
      expectedRevision: changed.manual!.revision,
      operations: [{ kind: "mulligan", cardIds: [], order: [] }],
    });
  });
});

it.each(["Mulligan", "Tokens", "Damage"])(
  "requires confirmation for %s and never submits on review, edit, or dismiss",
  (kind) => {
    const dispatch = vi.fn();
    let state = fixture();
    if (kind === "Damage")
      state = reduceRiftboundClientMatchStateV1(state, {
        type: "move_card",
        cardId: "source",
        zone: "base",
        actorId: "a",
        actionId: "place",
        at: 2,
      });
    const before = structuredClone(state);
    render(
      <MantineProvider env="test">
        <AssistedHelpers state={state} viewerId="a" disabled={false} dispatch={dispatch} />
      </MantineProvider>,
    );
    const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
    const choose = () => {
      click("Gameplay helpers");
      fireEvent.click(screen.getByRole("tab", { name: kind }));
      if (kind === "Mulligan") {
        fireEvent.click(screen.getByTestId("choice-card:source"));
      }
      if (kind === "Damage") {
        fireEvent.click(
          screen.getByRole("button", { name: "Record damage on Faithful Manufactor" }),
        );
        fireEvent.change(screen.getByLabelText("Faithful Manufactor · Base"), {
          target: { value: "3" },
        });
      }
      click("Review changes");
    };
    choose();
    click("Edit");
    click("Review changes");
    click("Dismiss");
    expect(dispatch).not.toHaveBeenCalled();
    expect(state).toEqual(before);
    choose();
    click("Apply confirmed changes");
    expect(dispatch).toHaveBeenCalledOnce();
    expect(state).toEqual(before);
    const next = reduceRiftboundClientMatchStateV1(state, {
      ...dispatch.mock.calls[0]![0],
      actorId: "a",
      actionId: "confirmed",
      at: 3,
    });
    if (kind === "Mulligan") expect(next.cards.source?.zone).toBe("deck");
    if (kind === "Tokens") expect(Object.values(next.cards).filter((c) => c.token)).toHaveLength(1);
    if (kind === "Damage")
      expect(next.cards.source).toMatchObject({ zone: "base", counters: { damage: 3 } });
  },
);

it.each(["seat", "branch", "terminal", "disabled"])(
  "never submits an open helper after %s changes",
  (change) => {
    const state = fixture(),
      dispatch = vi.fn();
    const view = (s: typeof state, viewerId = "a", disabled = false) => (
      <MantineProvider env="test">
        <AssistedHelpers state={s} viewerId={viewerId} disabled={disabled} dispatch={dispatch} />
      </MantineProvider>
    );
    const { rerender } = render(view(state));
    fireEvent.click(screen.getByRole("button", { name: "Gameplay helpers" }));
    fireEvent.click(screen.getByRole("button", { name: "Review changes" }));
    const next = structuredClone(state);
    if (change === "branch") next.manual!.branchId = "recovered";
    if (change === "terminal") next.terminal = { winnerId: "a", reason: "agreed", endedAt: 3 };
    rerender(view(next, change === "seat" ? "b" : "a", change === "disabled"));
    const apply = screen.queryByRole("button", { name: "Apply confirmed changes" });
    if (apply) {
      expect(apply.hasAttribute("disabled")).toBe(true);
      fireEvent.click(apply);
    }
    expect(dispatch).not.toHaveBeenCalled();
  },
);

it("distinguishes identical units in the editor and review and changes only the chosen copy", () => {
  let state = fixture();
  for (const id of ["replacement", "source"]) {
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "move_card",
      cardId: id,
      zone: "play",
      actorId: "a",
      actionId: `move:${id}`,
      at: 2,
    });
    state = reduceRiftboundClientMatchStateV1(state, {
      type: "set_face",
      cardId: id,
      face: "up",
      actorId: "a",
      actionId: `face:${id}`,
      at: 3,
    });
  }
  const dispatch = vi.fn();
  render(
    <MantineProvider env="test">
      <AssistedHelpers state={state} viewerId="a" disabled={false} dispatch={dispatch} />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Gameplay helpers" }));
  fireEvent.click(screen.getByRole("tab", { name: "Damage" }));
  expect(
    screen.getByRole("button", { name: "Record damage on Faithful Manufactor · copy 1" }),
  ).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Record damage on Faithful Manufactor · copy 2" }),
  );
  fireEvent.change(screen.getByLabelText("Faithful Manufactor · copy 2 · Battlefield 1"), {
    target: { value: "4" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review changes" }));
  expect(
    screen.getByText("Faithful Manufactor · copy 2 · Battlefield 1: 4 total damage"),
  ).toBeTruthy();
  expect(dispatch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Apply confirmed changes" }));
  const action = dispatch.mock.calls[0]![0];
  const next = reduceRiftboundClientMatchStateV1(state, {
    ...action,
    actorId: "a",
    actionId: "damage",
    at: 4,
  });
  expect(next.cards.source!.counters.damage).toBe(4);
  expect(next.cards.replacement!.counters.damage ?? 0).toBe(0);
});
