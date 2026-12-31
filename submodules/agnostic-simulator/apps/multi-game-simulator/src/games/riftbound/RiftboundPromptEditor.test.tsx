import { useState } from "react";
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { Action, GameState } from "@tcg/riftbound-engine";
import { createRiftboundDemo } from "./practice";
import { RiftboundPromptEditor } from "./RiftboundPromptEditor";
afterEach(cleanup);
function show(state: GameState, initial: Action) {
  const change = vi.fn();
  function Editor() {
    const [draft, setDraft] = useState(initial);
    return (
      <RiftboundPromptEditor
        state={state}
        draft={draft}
        onChange={(next) => {
          change(next);
          setDraft(next);
        }}
      />
    );
  }
  render(
    <MantineProvider env="test">
      <Editor />
    </MantineProvider>,
  );
  return change;
}
it("edits card choices without changing the game state", () => {
  const state = createRiftboundDemo(17);
  const ids = state.players.p1.hand.slice(0, 3);
  state.prompt = {
    type: "selectCards",
    player: "p1",
    key: "choice",
    options: ids,
    min: 0,
    max: 2,
    public: false,
  };
  const before = structuredClone(state);
  const change = show(state, { type: "chooseCards", cards: [ids[0]!] });
  fireEvent.click(screen.getByTestId(`choice-card:${ids[1]}`));
  expect(change).toHaveBeenLastCalledWith({ type: "chooseCards", cards: [ids[0], ids[1]] });
  fireEvent.click(screen.getByTestId(`choice-card:${ids[0]}`));
  expect(change).toHaveBeenLastCalledWith({ type: "chooseCards", cards: [ids[1]] });
  expect(state).toEqual(before);
});
it("keeps a complete remainder order when inspection selections change", () => {
  const state = createRiftboundDemo(17);
  const ids = state.players.p1.hand.slice(0, 3);
  state.prompt = {
    type: "inspectDeck",
    player: "p1",
    cards: ids,
    options: ids,
    optional: true,
    max: 2,
    reveal: false,
    remainder: "bottom",
    orderRemainder: true,
  };
  const change = show(state, { type: "chooseCards", cards: [ids[0]!], order: [ids[2]!, ids[1]!] });
  fireEvent.click(screen.getByTestId(`choice-card:${ids[1]}`));
  expect(change).toHaveBeenLastCalledWith({
    type: "chooseCards",
    cards: [ids[0], ids[1]],
    order: [ids[2]],
  });
  fireEvent.click(screen.getByTestId(`choice-card:${ids[0]}`));
  expect(change).toHaveBeenLastCalledWith({
    type: "chooseCards",
    cards: [ids[1]],
    order: [ids[2], ids[0]],
  });
});
it("updates only the selected target group", () => {
  const state = createRiftboundDemo(17);
  const ids = state.players.p1.hand.slice(0, 3);
  state.prompt = { type: "targetSubset", player: "p1", targets: [[ids[0]!, ids[1]!], [ids[2]!]] };
  const change = show(state, { type: "chooseTargetSubset", targets: [[ids[0]!], [ids[2]!]] });
  fireEvent.click(screen.getByTestId(`choice-card:${ids[1]}`));
  expect(change).toHaveBeenLastCalledWith({
    type: "chooseTargetSubset",
    targets: [[ids[0], ids[1]], [ids[2]]],
  });
});
it("shows the exact damage total and edits allocations without submitting", () => {
  const state = createRiftboundDemo(17);
  const ids = state.players.p1.hand.slice(0, 2);
  state.prompt = { type: "splitDamage", player: "p1", targets: ids, amount: 5 };
  const change = show(state, { type: "assignSplitDamage", allocations: { [ids[0]!]: 5 } });
  const inputs = screen.getAllByRole("textbox");
  fireEvent.change(inputs[0]!, { target: { value: "3" } });
  expect(change).toHaveBeenLastCalledWith({
    type: "assignSplitDamage",
    allocations: { [ids[0]!]: 3 },
  });
  expect(screen.getByRole("status").textContent).toContain("3 / 5");
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("does not expose another player's private prompt", () => {
  const state = createRiftboundDemo(17);
  state.prompt = {
    type: "cards",
    player: "p2",
    reason: "discard",
    options: state.players.p2.hand,
    min: 1,
    max: 1,
  };
  show(state, { type: "chooseCards", cards: [] });
  expect(screen.queryByRole("group")).toBeNull();
});

it("edits grouped trigger targets while preserving cost and mode choices", () => {
  const state = createRiftboundDemo(17);
  const ids = state.players.p1.hand.slice(0, 3);
  const card = state.cards[ids[0]!]!;
  state.prompt = {
    type: "targets",
    player: "p1",
    candidates: [[ids[0]!, ids[1]!], [ids[2]!]],
    trigger: {
      id: "trigger",
      order: 0,
      controller: "p1",
      source: { id: card.id, cardId: card.cardId, version: card.version },
      ability: { effects: [] },
    },
  };
  const change = show(state, {
    type: "chooseTargets",
    targets: [[ids[0]!], [ids[2]!]],
    modes: [1],
    payCost: true,
  });
  fireEvent.click(screen.getByTestId(`choice-card:${ids[1]}`));
  expect(change).toHaveBeenLastCalledWith({
    type: "chooseTargets",
    targets: [[ids[0], ids[1]], [ids[2]]],
    modes: [1],
    payCost: true,
  });
});

it("selects named effect options", () => {
  const state = createRiftboundDemo(17);
  state.prompt = {
    type: "choice",
    player: "p1",
    options: [
      { label: "Draw", effects: [] },
      { label: "Move", effects: [] },
    ],
  };
  const change = show(state, { type: "chooseOption", option: 0 });
  fireEvent.click(screen.getByRole("button", { name: "Move" }));
  expect(change).toHaveBeenLastCalledWith({ type: "chooseOption", option: 1 });
});

it("selects a token destination from prompt locations", () => {
  const state = createRiftboundDemo(17);
  state.prompt = {
    type: "token",
    player: "p1",
    cardId: "token",
    locations: ["p1:base", "battlefield:0"],
  };
  const change = show(state, { type: "chooseLocation", location: "battlefield:0" });
  fireEvent.click(screen.getByRole("button", { name: "Your base" }));
  expect(change).toHaveBeenLastCalledWith({ type: "chooseLocation", location: "p1:base" });
});

it("edits an optional resource amount and preserves its payment choices", () => {
  const state = createRiftboundDemo(17);
  state.players.p1.power = { fury: 3 };
  state.prompt = { type: "payPower", player: "p1", key: "extra" };
  const change = show(state, { type: "payPower", amount: 0, power: ["fury"] });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "2" } });
  expect(change).toHaveBeenLastCalledWith({ type: "payPower", amount: 2, power: ["fury"] });
  expect(screen.getByText("3 available")).toBeTruthy();
});

it("shows a positive over-budget message for split damage", () => {
  const state = createRiftboundDemo(17);
  const ids = state.players.p1.hand.slice(0, 2);
  state.prompt = { type: "splitDamage", player: "p1", targets: ids, amount: 5 };
  show(state, { type: "assignSplitDamage", allocations: { [ids[0]!]: 3, [ids[1]!]: 3 } });
  expect(screen.getByText("1 damage over the total.")).toBeTruthy();
});

it("shows authorized inspected deck cards as selectable card art", () => {
  const state = createRiftboundDemo(17);
  const ids = state.players.p1.deck.slice(0, 2);
  state.prompt = {
    type: "inspectDeck",
    player: "p1",
    cards: ids,
    options: ids,
    optional: false,
    max: 1,
    reveal: false,
    remainder: "bottom",
  };
  const change = show(state, { type: "chooseCards", cards: [] });
  const card = screen.getByTestId(`choice-card:${ids[0]}`);
  expect(card.querySelector("img")).toBeTruthy();
  fireEvent.click(card);
  expect(change).toHaveBeenLastCalledWith({ type: "chooseCards", cards: [ids[0]] });
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("edits an inspection replacement without applying it", () => {
  const state = createRiftboundDemo(17);
  const ids = state.players.p1.deck.slice(0, 2);
  state.prompt = { type: "inspectReplacement", player: "p1", cards: ids };
  const change = show(state, { type: "inspectReplacement", card: ids[0]!, decision: "keep" });
  fireEvent.click(screen.getByTestId(`choice-card:${ids[1]}`));
  fireEvent.click(screen.getByRole("button", { name: "Banish" }));
  expect(change).toHaveBeenLastCalledWith({
    type: "inspectReplacement",
    card: ids[1],
    decision: "banish",
  });
});
