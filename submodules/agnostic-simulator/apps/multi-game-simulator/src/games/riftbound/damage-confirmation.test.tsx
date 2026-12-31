import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { applyAction, type Action } from "@tcg/riftbound-engine";
import { damageConfirmation } from "./automated-board-interactions";
import { createShowdownFixture } from "./fixtures/showdown-fixtures";
import { useAutomatedBoard } from "./use-automated-board";

afterEach(cleanup);

it("gives an invalid order its rules reason and keeps replacement choices confirmable", () => {
  const input = { local: true, submitting: false, editingDisabled: false };
  expect(
    damageConfirmation({ ...input, preview: { status: "invalid", reason: "Tank must be first" } }),
  ).toEqual({
    confirmationLabel: "Check damage order",
    confirmationHint: "Tank must be first",
    disabled: true,
  });
  expect(
    damageConfirmation({ ...input, preview: { status: "choice", player: "p1", unit: "u" } }),
  ).toEqual({
    confirmationLabel: "Assign damage",
    confirmationHint: "Confirm order, then choose a replacement",
    disabled: false,
  });
});

it("keeps details open until closed or reset and labels each step through the other seat's assignment", async () => {
  const initial = createShowdownFixture("formation-units");
  const commit = vi.fn((_action: Action) => true);
  const { result, rerender } = renderHook(
    ({ state, generation, paused }) =>
      useAutomatedBoard({
        state,
        generation,
        disabled: paused,
        more: false,
        actions: [],
        onMore: vi.fn(),
        onAction: commit,
        onPayment: vi.fn(() => true),
      }),
    { initialProps: { state: initial, generation: 0, paused: false } },
  );
  const controls = () => result.current.interaction.damageBoardControls!;
  expect(controls()).toMatchObject({
    confirmationLabel: "Pick first unit",
    disabled: true,
    detailsOpen: false,
  });
  const choices = [...result.current.interaction.candidateIds];
  act(() => {
    controls().toggleDetails!();
    result.current.interaction.onCard(choices[0]!);
  });
  expect(controls()).toMatchObject({
    confirmationLabel: "Pick next unit",
    disabled: true,
    detailsOpen: true,
  });
  act(() => {
    result.current.interaction.onCard(choices[1]!);
  });
  expect(controls()).toMatchObject({ confirmationLabel: "Assign damage", disabled: false });

  rerender({ state: initial, generation: 0, paused: true });
  expect(controls()).toMatchObject({ confirmationLabel: "Assignment paused", disabled: true });
  act(() => {
    controls().confirm();
  });
  expect(commit).not.toHaveBeenCalled();

  rerender({ state: initial, generation: 0, paused: false });
  act(() => {
    controls().confirm();
  });
  await waitFor(() => expect(commit).toHaveBeenCalledTimes(1));
  expect(controls()).toMatchObject({ confirmationLabel: "Assigning…", disabled: true });
  const response = applyAction(initial, "p1", commit.mock.calls[0]![0]);
  if (!response.ok || response.state.prompt?.type !== "damage")
    throw new Error("Expected defender damage");
  expect(response.state.prompt.player).toBe("p2");
  rerender({ state: response.state, generation: 0, paused: true });
  expect(controls()).toMatchObject({
    confirmationLabel: "Opponent assigning",
    disabled: true,
    detailsOpen: true,
  });
  expect(result.current.interaction.damageBadges).toBeUndefined();
  expect(result.current.interaction.candidateIds.size).toBe(0);
  act(() => {
    controls().toggleDetails!();
  });
  expect(controls().detailsOpen).toBe(false);
  act(() => {
    controls().toggleDetails!();
  });
  expect(controls().detailsOpen).toBe(true);
  // A QA reset can recreate the very same turn, cards and showdown-event sequence.
  rerender({ state: createShowdownFixture("formation-units"), generation: 1, paused: false });
  expect(controls()).toMatchObject({ confirmationLabel: "Pick first unit", detailsOpen: false });
});

it("closes details on leaving damage and restores a submit-ready prompt after a rejected assignment", async () => {
  const initial = createShowdownFixture("single");
  const commit = vi.fn(() => false);
  const { result, rerender } = renderHook(
    ({ state }) =>
      useAutomatedBoard({
        state,
        disabled: false,
        more: false,
        actions: [],
        onMore: vi.fn(),
        onAction: commit,
        preserveDamageChoice: true,
        onPayment: vi.fn(() => true),
      }),
    { initialProps: { state: initial } },
  );
  const controls = () => result.current.interaction.damageBoardControls;
  expect(controls()).toMatchObject({ confirmationLabel: "Assign damage", disabled: false });
  act(() => {
    controls()!.toggleDetails!();
    controls()!.confirm();
  });
  await waitFor(() => expect(commit).toHaveBeenCalledTimes(1));
  expect(controls()).toMatchObject({
    confirmationLabel: "Assign damage",
    disabled: false,
    detailsOpen: true,
  });
  rerender({ state: createShowdownFixture("focus") });
  expect(controls()).toBeUndefined();
  rerender({ state: initial });
  expect(controls()?.detailsOpen).toBe(false);
});
