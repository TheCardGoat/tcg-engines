import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  suggestedActions,
  RiftboundTestEngine,
  type Action,
} from "@tcg/riftbound-engine";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import { createRiftboundDemo, riftboundActionLabel } from "./practice";
import { HumanActionControls } from "./HumanActionControls";
import { createDecisionScene } from "./DecisionScenesFixture.page";
afterEach(cleanup);
function started() {
  let state = createRiftboundDemo(17);
  for (const player of ["p1", "p2"] as const) {
    const result = applyAction(state, player, { type: "mulligan", cards: [] });
    if (!result.ok) throw new Error(result.error);
    state = result.state;
  }
  return state;
}
function open(state: ReturnType<typeof started>, action: Action, onAction = vi.fn()) {
  render(
    <MantineProvider env="test">
      <HumanActionControls
        state={state}
        actions={[action]}
        more={false}
        onMore={() => {}}
        onAction={onAction}
      />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: riftboundActionLabel(state, action) }));
  return onAction;
}
it("lets a human change play order before submitting", () => {
  const fallen = "rad-135-167",
    small = "rad-131-167",
    gear = "rad-123-167",
    rune = "ogn-214-298";
  const game = new RiftboundTestEngine(
    {
      p1: {
        hand: [fallen],
        board: Array.from({ length: 16 }, () => ({ cardId: rune })),
        trash: [small, small, gear],
      },
    },
    ["ogn-278-298", "ogn-278-298"],
  );
  const cost = getGameplayCard(fallen).cost;
  game.playerOne.energy(cost.energy).power(rune, cost.power);
  const ids = [...game.ids("p1", small, "trash"), game.id("p1", gear, "trash")];
  game.playerOne.play(fallen, { targets: [ids] });
  game.settle();
  expect(game.state.prompt?.type).toBe("playOrder");
  const before = structuredClone(game.state);
  const submit = open(game.state, { type: "chooseCards", cards: ids });
  fireEvent.click(screen.getAllByRole("button", { name: /later/ })[0]!);
  expect(submit).not.toHaveBeenCalled();
  expect(game.state).toEqual(before);
  fireEvent.click(screen.getByRole("button", { name: "Confirm action" }));
  expect(submit).toHaveBeenCalledWith({ type: "chooseCards", cards: [ids[1], ids[0], ids[2]] });
});
it("allows explicit Power allocation and blocks an invalid payment", () => {
  const state = started();
  state.players.p1.energy = 100;
  state.players.p1.power = {
    fury: 20,
    calm: 20,
    body: 20,
    mind: 20,
    chaos: 20,
    order: 20,
    universal: 20,
  };
  const action = [...suggestedActions(state, "p1")].find(
    (a) => a.type === "play" && (getGameplayCard(state.cards[a.card]!.cardId).cost?.power ?? 0) > 0,
  );
  if (!action) throw new Error("Fixture needs a Power-cost play");
  const submit = open(state, action);
  fireEvent.click(screen.getByText("Resource payment", { selector: "summary" }));
  fireEvent.click(screen.getByLabelText("Choose Power to spend"));
  expect(screen.getByRole("button", { name: "Confirm action" }).hasAttribute("disabled")).toBe(
    true,
  );
  expect(screen.getByRole("alert")).toBeTruthy();
  expect(submit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByLabelText("Choose Power to spend"));
  expect(screen.getByRole("button", { name: "Confirm action" }).hasAttribute("disabled")).toBe(
    false,
  );
});

it("submits a chosen two-unit group when three units are available", () => {
  const game = new RiftboundTestEngine({
    p1: { board: Array.from({ length: 3 }, () => ({ cardId: "ogn-219-298", ready: true })) },
  });
  const ids = game.ids("p1", "ogn-219-298", "board");
  const submit = open(game.state, { type: "endTurn" });
  fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
  fireEvent.click(screen.getByText("Move a group", { selector: "summary" }));
  fireEvent.click(
    screen.getByRole("button", { name: `${getGameplayCard("ogn-219-298").name} · 1` }),
  );
  fireEvent.click(
    screen.getByRole("button", { name: `${getGameplayCard("ogn-219-298").name} · 2` }),
  );
  fireEvent.click(screen.getByRole("button", { name: /Battlefield 1/ }));
  fireEvent.click(screen.getByRole("button", { name: "Review movement" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm action" }));
  expect(submit).toHaveBeenCalledWith({
    type: "move",
    cards: ids.slice(0, 2),
    destination: "battlefield:0",
  });
  expect(game.card(ids[2]!).location).toBe("p1:base");
});

it("requires an explicit private inspection choice before confirmation", () => {
  const state = createDecisionScene("inspect");
  const first = suggestedActions(state, "p1").next().value;
  if (!first) throw new Error("Inspection fixture needs an action");
  const onAction = vi.fn();
  render(
    <MantineProvider env="test">
      <HumanActionControls
        state={state}
        actions={[first]}
        more={false}
        onMore={() => {}}
        onAction={onAction}
      />
    </MantineProvider>,
  );
  const confirm = screen.getByRole("button", { name: "Confirm action" });
  expect(confirm.hasAttribute("disabled")).toBe(true);
  expect(screen.getByText("Recycle the remaining cards.")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Take into hand · Playful Phantom" }));
  expect(confirm.hasAttribute("disabled")).toBe(false);
  expect(onAction).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Take into hand · Watchful Sentry" }));
  fireEvent.click(confirm);
  expect(onAction).toHaveBeenCalledWith({ type: "chooseCards", cards: [state.players.p1.deck[2]] });
});
