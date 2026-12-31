import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { createRiftboundDemo } from "./practice";
import { RiftboundActionSummary } from "./RiftboundActionSummary";
afterEach(cleanup);
it("shows the chosen play card, targets and card costs with its destination", () => {
  const state = createRiftboundDemo(17);
  const [card, target, cost] = state.players.p1.hand;
  render(
    <RiftboundActionSummary
      state={state}
      action={{
        type: "play",
        card: card!,
        targets: [[target!]],
        costs: [[cost!]],
        location: "p1:base",
      }}
    />,
  );
  for (const id of [card!, target!, cost!])
    expect(
      screen.getAllByText(getGameplayCard(state.cards[id]!.cardId).name).length,
    ).toBeGreaterThan(0);
  expect(screen.getByText("Targets 1")).toBeTruthy();
  expect(screen.getByText("Card cost 1")).toBeTruthy();
  expect(screen.getByText("Your base")).toBeTruthy();
});
it("does not reveal an opponent hand card referenced by a draft", () => {
  const state = createRiftboundDemo(17);
  const card = state.players.p2.hand[0]!;
  const { container } = render(
    <RiftboundActionSummary state={state} action={{ type: "play", card }} />,
  );
  expect(screen.getByText("Hidden card")).toBeTruthy();
  expect(container.textContent).not.toContain(getGameplayCard(state.cards[card]!.cardId).name);
  expect(container.querySelector("img")).toBeNull();
});
it("does not reveal an unknown or concealed card through a cost preview", () => {
  const state = createRiftboundDemo(17);
  const id = state.players.p2.hand[1]!;
  render(
    <RiftboundActionSummary
      state={state}
      action={{ type: "chooseTargets", targets: [], costs: [[id, "unknown"]] }}
    />,
  );
  expect(screen.getAllByText("Hidden card")).toHaveLength(2);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("shows cards explicitly revealed to this viewer by deck inspection without adding them to the board", () => {
  const state = createRiftboundDemo(17);
  const id = state.players.p1.deck[0]!;
  state.prompt = {
    type: "inspectDeck",
    player: "p1",
    cards: [id],
    options: [id],
    optional: true,
    max: 1,
    remainder: "bottom",
    reveal: false,
  };
  const before = structuredClone(state);
  const { container } = render(
    <RiftboundActionSummary state={state} action={{ type: "chooseCards", cards: [id] }} />,
  );
  expect(screen.getAllByText(getGameplayCard(state.cards[id]!.cardId).name).length).toBeGreaterThan(
    0,
  );
  expect(screen.queryByText("Hidden card")).toBeNull();
  expect(container.querySelector("img")).not.toBeNull();
  expect(state).toEqual(before);
});
it("keeps an opponent's private deck inspection hidden", () => {
  const state = createRiftboundDemo(17);
  const id = state.players.p2.deck[0]!;
  state.prompt = {
    type: "inspectDeck",
    player: "p2",
    cards: [id],
    options: [id],
    optional: true,
    max: 1,
    remainder: "bottom",
    reveal: false,
  };
  const { container } = render(
    <RiftboundActionSummary state={state} action={{ type: "chooseCards", cards: [id] }} />,
  );
  expect(screen.getByText("Hidden card")).toBeTruthy();
  expect(container.querySelector("img")).toBeNull();
  expect(container.textContent).not.toContain(getGameplayCard(state.cards[id]!.cardId).name);
});
