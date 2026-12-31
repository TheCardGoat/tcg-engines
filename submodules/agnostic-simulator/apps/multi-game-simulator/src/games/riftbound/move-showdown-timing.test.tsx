import { RiftboundShowdownHud } from "./RiftboundShowdownHud";
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { applyAction, type Action, type GameState } from "@tcg/riftbound-engine";
import { createDecisionScene } from "./DecisionScenesFixture.page";
import { createShowdownFixture } from "./fixtures/showdown-fixtures";
import { moveShowdownTiming } from "./move-showdown-timing";
import { RiftboundTimingIndicator } from "./RiftboundTimingIndicator";

afterEach(cleanup);
function step(state: GameState, action: Action) {
  const result = applyAction(state, state.prompt?.player ?? state.priority, action);
  if (!result.ok) throw new Error(result.error);
  return result.state;
}

it("separates a private move preview from a submitted move and an actual rules window", () => {
  const state = createDecisionScene("equipped-group-move");
  expect(moveShowdownTiming(state)).toBeUndefined();
  expect(moveShowdownTiming(state, { count: 3 })).toMatchObject({
    phase: "move",
    window: "preview",
    actor: "p1",
  });
  expect(moveShowdownTiming(state, { count: 3 })?.next).toContain("no response window");
  expect(moveShowdownTiming(state, { count: 3, submitted: true })).toMatchObject({
    window: "automatic",
    actor: undefined,
  });
});

it("shows the defender's trigger order without claiming they have a response window", () => {
  const state = createDecisionScene("equipped-trigger-order");
  expect(state.prompt?.type).toBe("orderTriggers");
  expect(moveShowdownTiming(state)).toMatchObject({
    phase: "showdown",
    window: "choice",
    label: "Order triggers",
    actor: "p2",
    focus: "p1",
  });
  expect(moveShowdownTiming(state)?.priority).toBeUndefined();
  expect(moveShowdownTiming(state)?.detail).toContain("3 pending");
});

it("tracks Priority independently of Focus through the opening trigger chain", () => {
  let state = createDecisionScene("equipped-trigger-chain");
  expect(moveShowdownTiming(state)).toMatchObject({
    window: "reaction",
    priority: "p2",
    focus: "p1",
  });
  expect(moveShowdownTiming(state)?.afterChain).toContain("You keep Focus");
  state = step(state, { type: "pass" });
  expect(moveShowdownTiming(state)).toMatchObject({ priority: "p1", focus: "p1" });
  expect(moveShowdownTiming(state)?.next).toContain("top item");
  const before = state.chain.length;
  state = step(state, { type: "pass" });
  expect(state.chain.length).toBe(before - 1);
  while (state.chain.length) state = step(state, { type: "pass" });
  expect(moveShowdownTiming(state)).toMatchObject({ window: "focus", focus: "p1", priority: "p1" });
});

it("explains that an action chain hands off Focus after its last item", () => {
  const state = createShowdownFixture("response");
  expect(moveShowdownTiming(state)).toMatchObject({
    window: "reaction",
    priority: "p1",
    focus: "p2",
  });
  expect(moveShowdownTiming(state)?.afterChain).toContain("Focus passes to You");
});

it("shows the last Focus pass, then both damage assignments with no intervening response window", () => {
  const lastPass = createShowdownFixture("last-pass");
  expect(moveShowdownTiming(lastPass)?.next).toContain("closes the showdown");
  let state = createShowdownFixture("damage");
  expect(moveShowdownTiming(state)).toMatchObject({
    phase: "damage",
    label: "Attacker assigns",
    window: "choice",
    actor: "p1",
  });
  expect(moveShowdownTiming(state)?.priority).toBeUndefined();
  expect(moveShowdownTiming(state)?.focus).toBeUndefined();
  if (state.prompt?.type !== "damage") throw new Error("Expected assignment");
  state = step(state, { type: "assignDamage", order: state.prompt.targets });
  expect(moveShowdownTiming(state)).toMatchObject({
    phase: "damage",
    label: "Defender assigns",
    actor: "p2",
  });
  expect(moveShowdownTiming(state)?.next).toContain("No response window");
});

it("distinguishes replacement choices from a Reaction window", () => {
  const state = createShowdownFixture("replacement");
  expect(moveShowdownTiming(state)).toMatchObject({
    phase: "damage",
    label: "Damage replacement",
    window: "choice",
  });
  expect(moveShowdownTiming(state)?.priority).toBeUndefined();
});

it("skips the damage step for a non-combat showdown", () => {
  let state = createShowdownFixture("unopposed");
  state = step(state, { type: "pass" });
  expect(moveShowdownTiming(state)).toMatchObject({ window: "focus", combat: false });
  expect(moveShowdownTiming(state)?.next).toContain("no combat damage step");
  state = step(state, { type: "pass" });
  expect(moveShowdownTiming(state)?.phase).toBe("complete");
});

it.each([
  ["equipped-group-move", "neutral-plate", 0],
  ["chain", "neutral-plate", 0],
  ["showdown", "pass-plate", 3],
  ["discipline-chain", "pass-plate", 3],
] as const)("uses the correct plate and engravings in %s", (scene, plate, marks) => {
  const state = createDecisionScene(scene);
  const { container } = render(
    <MantineProvider env="test">
      <RiftboundTimingIndicator
        timing={moveShowdownTiming(state)}
        viewerId="p1"
        label=""
        fallbackStatus=""
      />
    </MantineProvider>,
  );
  expect(container.querySelector(".riftbound-pass-plate-art")?.getAttribute("src")).toContain(
    `/${plate}.webp`,
  );
  expect(container.querySelectorAll(".riftbound-phase-engraving")).toHaveLength(marks);
});

it("keeps the showdown engraving active as priority passes and the chain empties", () => {
  let state = createDecisionScene("discipline-chain");
  const view = () => (
    <MantineProvider env="test">
      <RiftboundTimingIndicator
        timing={moveShowdownTiming(state)}
        viewerId="p1"
        label={state.chain.length ? "Pass to resolve Discipline" : "Pass focus"}
        fallbackStatus=""
        advance={{
          disabled: false,
          run: () => {
            state = step(state, { type: "pass" });
          },
        }}
      />
    </MantineProvider>
  );
  const ui = render(view());
  const medallion = screen.getByRole("button", { name: /Timing help/i });
  const active = medallion.querySelector('[aria-current="step"]');
  expect(active?.getAttribute("data-step")).toBe("Showdown");
  const pass = screen.getByRole("button", { name: "Pass to resolve Discipline" });
  expect(within(pass).getByRole("status").textContent).toBe("Your Priority");
  fireEvent.click(pass);
  ui.rerender(view());
  expect(medallion.querySelector('[aria-current="step"]')).toBe(active);
  expect(
    within(screen.getByRole("button", { name: "Pass focus" })).getByRole("status").textContent,
  ).toBe("Your Focus");
});

it("opens timing help from the medallion independently of Pass and skips damage in unopposed showdowns", async () => {
  const state = createShowdownFixture("unopposed");
  render(
    <MantineProvider env="test">
      <RiftboundTimingIndicator
        timing={moveShowdownTiming(state)}
        viewerId="p1"
        label="Pass focus"
        fallbackStatus=""
        advance={{
          disabled: false,
          run: () => {
            throw new Error("Timing help passed Focus");
          },
        }}
      />
    </MantineProvider>,
  );
  const medallion = screen.getByRole("button", { name: /Timing help/i });
  expect(medallion.querySelector('[data-step="Damage"]')).toBeNull();
  fireEvent.click(medallion);
  const sequence = await screen.findByRole("list", { name: "Move and showdown sequence" });
  expect(
    within(sequence)
      .getAllByRole("listitem")
      .map((item) => item.textContent),
  ).toEqual(["Showdown", "Control"]);
  expect(screen.getByRole("link", { name: /Core rules/i })).toBeTruthy();
});

it("keeps damage/death, win, and conquer effects in separate resolution steps", () => {
  let state = createDecisionScene("combat-cleanup");
  expect(moveShowdownTiming(state)).toMatchObject({
    phase: "resolution",
    window: "reaction",
    step: "Combat · Step 3: Cleanup and damage effects",
  });
  expect(moveShowdownTiming(state)?.focus).toBeUndefined();
  expect(moveShowdownTiming(state)?.afterChain).toContain("Determine the combat result");
  state = step(step(state, { type: "pass" }), { type: "pass" });
  expect(moveShowdownTiming(state)).toMatchObject({
    phase: "resolution",
    window: "reaction",
    step: "Combat · Step 3: Result and win effects",
  });
  expect(moveShowdownTiming(state)?.afterChain).toContain("Establish control");
  state = step(step(state, { type: "pass" }), { type: "pass" });
  expect(moveShowdownTiming(state)).toMatchObject({
    phase: "resolution",
    window: "choice",
    step: "Combat · Step 3: Control and conquer effects",
  });
  expect(moveShowdownTiming(state)?.next).toContain("End combat after conquer effects");
});

it("labels an opponent response as waiting, not resolving", () => {
  const state = createDecisionScene("equipped-trigger-chain");
  render(
    <MantineProvider env="test">
      <RiftboundShowdownHud
        state={state}
        timing={moveShowdownTiming(state)}
        showCombatControls
        busy
        priorityControl={null}
        onConfirmDamage={() => {}}
        onResetDamage={() => {}}
        onReplacement={() => {}}
      />
    </MantineProvider>,
  );
  const waiting = screen.getByRole("button", { name: "Waiting" });
  expect(waiting.getAttribute("aria-disabled")).toBe("true");
  expect(within(waiting).getByRole("status").textContent).toBe("Opponent’s Priority");
  expect(screen.queryByText("Resolving…")).toBeNull();
});
