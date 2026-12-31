import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { createRiftboundDemo } from "./practice";
import {
  RiftboundMulliganScene,
  RiftboundDamageOrderScene,
  RiftboundPriorityScene,
} from "./RiftboundDecisionScenes";
afterEach(cleanup);
it("selects distinct opening cards and limits replacement to two without changing state", () => {
  const state = createRiftboundDemo(17);
  const before = structuredClone(state);
  const onDraft = vi.fn();
  const { container } = render(
    <MantineProvider env="test">
      <RiftboundMulliganScene state={state} onDraft={onDraft} />
    </MantineProvider>,
  );
  const buttons = [
    ...container.querySelectorAll<HTMLButtonElement>(
      '[aria-label="Choose opening cards to replace"] button',
    ),
  ];
  fireEvent.click(buttons[0]!);
  fireEvent.click(buttons[1]!);
  expect(buttons[2]!.disabled).toBe(true);
  expect(onDraft).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Replace 2 cards" }));
  expect(onDraft).toHaveBeenCalledWith({
    type: "mulligan",
    cards: state.players.p1.hand.slice(0, 2),
  });
  expect(state).toEqual(before);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("keeps an opening hand through the same draft path", () => {
  const onDraft = vi.fn();
  render(
    <MantineProvider env="test">
      <RiftboundMulliganScene state={createRiftboundDemo(17)} onDraft={onDraft} />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Keep opening hand" }));
  expect(onDraft).toHaveBeenCalledWith({ type: "mulligan", cards: [] });
});
it("changes combat damage order before submitting the draft", () => {
  const state = createRiftboundDemo(17);
  const targets = state.players.p1.hand.slice(0, 2);
  state.prompt = { type: "damage", player: "p1", amount: 7, targets };
  const onDraft = vi.fn();
  render(
    <MantineProvider env="test">
      <RiftboundDamageOrderScene state={state} onDraft={onDraft} />
    </MantineProvider>,
  );
  fireEvent.click(screen.getAllByRole("button", { name: /later/ })[0]!);
  expect(onDraft).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Review damage order" }));
  expect(onDraft).toHaveBeenCalledWith({ type: "assignDamage", order: [...targets].reverse() });
  expect(state.prompt.targets).toEqual(targets);
});
it("shows showdown priority and drafts only an offered pass action", () => {
  const state = createRiftboundDemo(17);
  state.showdown = {
    location: state.battlefields[0]!.id,
    attacker: "p1",
    defender: "p2",
    focus: "p1",
    passes: 0,
    combat: true,
    assignments: {},
  };
  const onDraft = vi.fn();
  const { rerender } = render(
    <MantineProvider env="test">
      <RiftboundPriorityScene state={state} actions={[{ type: "pass" }]} onDraft={onDraft} />
    </MantineProvider>,
  );
  expect(screen.getByText("Your priority")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Pass focus" }));
  expect(onDraft).toHaveBeenCalledWith({ type: "pass" });
  rerender(
    <MantineProvider env="test">
      <RiftboundPriorityScene state={state} actions={[]} onDraft={onDraft} />
    </MantineProvider>,
  );
  expect(screen.queryByRole("button", { name: "Pass focus" })).toBeNull();
  expect(screen.queryByRole("dialog")).toBeNull();
});

it.each(["damage", "splitDamage"] as const)(
  "shows the prompt owner during %s even when priority belongs to the opponent",
  (type) => {
    const state = createRiftboundDemo(17);
    state.priority = "p2";
    state.prompt = { type, player: "p1", targets: state.players.p1.hand.slice(0, 2), amount: 4 };
    state.showdown = {
      location: state.battlefields[0]!.id,
      attacker: "p1",
      defender: "p2",
      focus: "p2",
      passes: 0,
      combat: true,
      assignments: {},
      closed: true,
    };
    render(
      <MantineProvider env="test">
        <RiftboundPriorityScene state={state} />
      </MantineProvider>,
    );
    expect(screen.getByText("Your decision")).toBeTruthy();
    expect(screen.queryByText("Bot priority")).toBeNull();
  },
);

it("preserves a suggested damage order that omits an immune target", () => {
  const state = createRiftboundDemo(17);
  const targets = state.players.p1.hand.slice(0, 2);
  state.prompt = { type: "damage", player: "p1", amount: 4, targets };
  const onDraft = vi.fn();
  render(
    <MantineProvider env="test">
      <RiftboundDamageOrderScene
        state={state}
        actions={[{ type: "assignDamage", order: targets.slice(1) }]}
        onDraft={onDraft}
      />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Review damage order" }));
  expect(onDraft).toHaveBeenCalledWith({ type: "assignDamage", order: targets.slice(1) });
});
