import {
  cleanup,
  fireEvent,
  render,
  screen,
  renderHook,
  act,
  within,
} from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { afterEach, expect, it, vi } from "vitest";
import {
  applyAction,
  combatDamagePlans,
  previewCombatDamage,
  suggestedCombatDamageOrder,
  type CombatDamagePlan,
  type Action,
  type GameState,
} from "@tcg/riftbound-engine";
import { AutomatedSpellFocus } from "./AutomatedSpellFocus";
import { createDecisionScene } from "./DecisionScenesFixture.page";
import { createShowdownFixture } from "./fixtures/showdown-fixtures";
import { RiftboundFieldDamageControls } from "./RiftboundFieldDamageControls";
import { useAutomatedBoard } from "./use-automated-board";
import { changeDamageOutcome, damageBadges, showdownView } from "./showdown-view";
import { RiftboundMoveLog } from "./RiftboundMoveLog";
import { projectRiftboundPractice } from "./practice-projection";
import { RiftboundDamagePreview } from "./RiftboundDamagePreview";
import { usePracticeTakeback } from "./use-practice-takeback";
import {
  createRecordedAutomatedMatch,
  advanceRecordedAutomatedMatch,
  type BotMatch,
} from "./bot-match";

afterEach(cleanup);
afterEach(() => vi.unstubAllGlobals());
function Board({
  state,
  commit,
  preserve = false,
}: {
  state: GameState;
  commit: (action: Action, options?: { automatic?: boolean }) => boolean;
  preserve?: boolean;
}) {
  const board = useAutomatedBoard({
    state,
    disabled: false,
    actions: [],
    more: false,
    onMore: () => {},
    onAction: commit,
    onPayment: () => false,
    preserveDamageChoice: preserve,
    takeback: { disabled: false, run: () => {} },
  });
  return (
    <>
      {board.controls}
      {board.interaction.damageBoardControls && (
        <RiftboundFieldDamageControls controls={board.interaction.damageBoardControls} />
      )}
      <output data-testid="formation">
        {JSON.stringify([...(board.interaction.formationRanks ?? [])])}
      </output>
      {[...(board.interaction.damageBadges ?? [])].map(([id, badge]) => (
        <button
          key={id}
          data-changeable={board.interaction.candidateIds.has(id)}
          data-formation={board.interaction.formationRanks?.get(id)}
          onClick={() => board.interaction.onCard(id)}
        >
          {state.cards[id]!.cardId}: {badge.lethal ? "defeated" : "survives"}: {badge.dealt}
        </button>
      ))}
    </>
  );
}
function show(scene: string, preserve = false) {
  const state = createShowdownFixture(scene),
    commit = vi.fn<(action: Action, options?: { automatic?: boolean }) => boolean>(() => true);
  render(
    <MantineProvider env="test">
      <Board state={state} commit={commit} preserve={preserve} />
    </MantineProvider>,
  );
  return { state, commit };
}
it("changes who survives directly, supports reset and confirms once", () => {
  const { state, commit } = show("damage");
  const before = structuredClone(state);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByRole("group", { name: "Damage assignment lanes" })).toBeNull();
  expect(screen.queryByText(/Drag to reorder/)).toBeNull();
  expect(screen.queryByText("Set damage order")).toBeNull();
  expect(screen.getByRole("button", { name: "Reset suggestion" })).toHaveProperty("disabled", true);
  expect(screen.getByRole("button", { name: "ogn-219-298: defeated: 4" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "ogn-136-298: survives: 1" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "ogn-136-298: survives: 1" }));
  expect(screen.getByRole("button", { name: "ogn-219-298: survives: 3" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "ogn-136-298: defeated: 2" })).toBeTruthy();
  expect(state).toEqual(before);
  expect(commit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Reset suggestion" }));
  expect(screen.getByRole("button", { name: "ogn-219-298: defeated: 4" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Assign damage" }));
  fireEvent.click(screen.getByRole("button", { name: "Assigning…" }));
  expect(commit).toHaveBeenCalledTimes(1);
});

it("can commit a legal defeat selection outside the bounded preview search", async () => {
  const { state, commit } = show("crowded");
  if (state.prompt?.type !== "damage") throw new Error("Expected a damage assignment");
  const targets = state.prompt.targets;
  expect(state.prompt.amount).toBe(4);
  expect(targets).toHaveLength(8);
  const lastFour = targets.slice(4);
  const order = [...lastFour, ...targets.slice(0, 4)];
  const { plans, complete } = combatDamagePlans(state, "p1");
  expect(complete).toBe(false);
  expect(
    plans.some(
      ({ preview }) =>
        preview.status === "ready" &&
        lastFour.every((id) =>
          preview.entries.some((entry) => entry.id === id && entry.defeat === "yes"),
        ),
    ),
  ).toBe(false);

  fireEvent.click(screen.getByRole("button", { name: "Damage details" }));
  fireEvent.click(screen.getByText("Set damage order"));
  const editor = await screen.findByLabelText("Resolution order");
  for (const id of lastFour) {
    const row = editor.querySelector<HTMLElement>(`[data-direct-order-id="${id}"]`);
    if (!row) throw new Error(`Missing order control for ${id}`);
    for (let step = 0; step < 4; step++)
      fireEvent.click(within(row).getByRole("button", { name: /Move .* earlier/ }));
  }
  expect(commit).not.toHaveBeenCalled();
  fireEvent.click(within(editor).getByRole("button", { name: "Resolve order" }));
  expect(commit).not.toHaveBeenCalled();
  fireEvent.click(
    within(screen.getByRole("toolbar", { name: "Combat damage controls" })).getByRole("button", {
      name: "Assign damage",
    }),
  );
  const action = { type: "assignDamage", order } as const;
  expect(commit).toHaveBeenCalledExactlyOnceWith(action);
  const result = applyAction(state, "p1", action);
  expect(result.ok && result.state.showdown?.assignments.p1).toMatchObject(
    Object.fromEntries(lastFour.map((id) => [id, 1])),
  );
});

it.each([
  "damage",
  "grouped",
  "prevention",
  "doubling",
  "marked",
  "stunned",
  "chip",
  "death-choice",
  "single",
  "clear",
  "backline",
])("shows exact damage for every unit and matches resolved damage in %s", (scene) => {
  const state = createShowdownFixture(scene);
  for (const plan of combatDamagePlans(state, "p1").plans) {
    if (plan.preview.status !== "ready") throw new Error("Expected a numeric preview");
    const badges = damageBadges(plan.order, plan.preview);
    const view = render(
      <>
        {[...badges].map(([id, preview]) => (
          <RiftboundDamagePreview key={id} name={id} preview={preview} />
        ))}
      </>,
    );
    const first = applyAction(state, "p1", { type: "assignDamage", order: plan.order });
    if (!first.ok) throw new Error(first.error);
    const second = applyAction(first.state, "p2", {
      type: "assignDamage",
      order: suggestedCombatDamageOrder(first.state, "p2"),
    });
    if (!second.ok) throw new Error(second.error);
    const events = second.state.events.slice(state.events.length);
    for (const entry of plan.preview.entries) {
      const label = view.container.querySelector(`[aria-label^="${entry.id}:"]`)!;
      expect(label.textContent).toContain(`${entry.damage} damage`);
      expect(
        events
          .filter((event) => event.type === "combatDamage" && event.card === entry.id)
          .reduce((sum, event) => sum + Number(event.amount), 0),
      ).toBe(entry.damage);
      if (entry.defeat === "uncertain") {
        expect(label.textContent).toContain("Effect pending");
        expect(label.textContent).not.toContain("Defeated");
      }
      if (entry.input > 0 && entry.damage === 0) expect(label.textContent).toContain("Prevented");
    }
    view.unmount();
  }
});

it("shows pending damage instead of a false zero before a replacement choice", () => {
  const badges = damageBadges(["unit"], { status: "choice", player: "p2", unit: "unit" });
  render(<RiftboundDamagePreview name="Unit" preview={badges.get("unit")!} />);
  expect(screen.getByLabelText("Unit: damage pending, Effect pending").textContent).toBe(
    "? damageEffect pending",
  );
  expect(screen.queryByText("0 damage")).toBeNull();
});

it("lets players switch between a settled preview and an assignment with a replacement choice", () => {
  const settled: CombatDamagePlan = {
    order: ["rookie", "guard"],
    preview: {
      status: "ready",
      entries: [
        { id: "rookie", input: 2, damage: 2, lethal: true, defeat: "yes" },
        { id: "guard", input: 0, damage: 0, lethal: false, defeat: "no" },
      ],
      remaining: 0,
    },
  };
  const pending: CombatDamagePlan = {
    order: ["guard", "rookie"],
    preview: { status: "choice", player: "p2", unit: "guard" },
  };
  const plans = [settled, pending];
  expect(changeDamageOutcome(plans, settled.preview, settled.order, "guard")).toBe(pending);
  expect(changeDamageOutcome(plans, pending.preview, pending.order, "rookie")).toBe(settled);
});
it.each(["single", "clear", "restricted", "backline"])(
  "automatically assigns the forced %s outcome once",
  (scene) => {
    const { state, commit } = show(scene);
    expect(commit).toHaveBeenCalledTimes(1);
    expect(commit.mock.calls[0]).toEqual([
      { type: "assignDamage", order: suggestedCombatDamageOrder(state, "p1") },
      { automatic: true },
    ]);
  },
);
it("keeps a restored damage choice open after takeback", () => {
  const { commit } = show("single", true);
  expect(commit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Assign damage" }));
  expect(commit).toHaveBeenCalledTimes(1);
});
it("lets the player choose partial damage even when neither unit dies", () => {
  const { commit } = show("chip");
  expect(commit).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "ogn-219-298: survives: 1" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "ogn-136-298: survives: 0" }));
  expect(screen.getByRole("button", { name: "ogn-219-298: survives: 0" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "ogn-136-298: survives: 1" })).toBeTruthy();
});
it.each(["damage", "grouped", "prevention", "marked", "stunned", "chip"])(
  "returns executable plans for %s without changing source state",
  (scene) => {
    const state = createShowdownFixture(scene),
      before = structuredClone(state);
    const result = combatDamagePlans(state, "p1");
    expect(result.plans.length).toBeGreaterThan(0);
    for (const plan of result.plans)
      expect(applyAction(state, "p1", { type: "assignDamage", order: plan.order }).ok).toBe(true);
    expect(state).toEqual(before);
  },
);
it("retains Tank-first / Backline-last while changing a seven-unit outcome", () => {
  const state = createShowdownFixture("grouped"),
    { plans } = combatDamagePlans(state, "p1");
  expect(plans).toHaveLength(24);
  const first = plans[0]!;
  const caitlyn = first.order.find((id) => state.cards[id]!.cardId === "ogn-068-298")!;
  const next = changeDamageOutcome(plans, first.preview, first.order, caitlyn)!;
  expect(
    next.order
      .slice(0, 2)
      .map((id) => state.cards[id]!.cardId)
      .sort(),
  ).toEqual(["ogn-067-298", "ogn-087-298"]);
  expect(
    next.order
      .slice(-2)
      .map((id) => state.cards[id]!.cardId)
      .sort(),
  ).toEqual(["ogn-068-298", "unl-043-219"]);
  expect(
    next.preview.status === "ready" &&
      next.preview.entries.find((entry) => entry.id === caitlyn)?.lethal,
  ).toBe(false);
});

it("names the Backline choice and keeps forced units out of the selectable set", () => {
  show("grouped");
  const rookie = screen.getByRole("button", { name: "ogn-136-298: defeated: 2" });
  expect(rookie.getAttribute("data-changeable")).toBe("false");
  expect(rookie.getAttribute("data-formation")).toBe("1");
  const caitlyn = screen.getByRole("button", { name: "ogn-068-298: defeated: 3" });
  expect(caitlyn.getAttribute("data-changeable")).toBe("true");
  expect(caitlyn.getAttribute("data-formation")).toBe("2");
  fireEvent.click(rookie);
  expect(screen.getByRole("button", { name: "ogn-136-298: defeated: 2" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "unl-043-219: survives: 0" }));
  expect(
    screen.getByRole("button", { name: "ogn-068-298: survives: 1" }).getAttribute("data-formation"),
  ).toBe("2");
  expect(
    screen
      .getByRole("button", { name: "unl-043-219: defeated: 2" })
      .getAttribute("data-changeable"),
  ).toBe("true");
});

it("sets the same formation before damage assignment begins", () => {
  show("grouped-focus");
  const before = screen.getByTestId("formation").textContent;
  cleanup();
  show("grouped");
  expect(screen.getByTestId("formation").textContent).toBe(before);
});
it("does not infer automatic assignment from an incomplete search", () => {
  const result = combatDamagePlans(createShowdownFixture("clear"), "p1", 1);
  expect(result.complete).toBe(false);
  expect(result.automatic).toBe(false);
});
it("records actual damage after the chosen outcome and both assignments", async () => {
  const state = createShowdownFixture("damage");
  const { yours, theirs } = showdownView(state);
  expect(state.prompt).toMatchObject({ type: "damage", player: "p1", amount: yours });
  const order = suggestedCombatDamageOrder(state, "p1").reverse();
  const preview = previewCombatDamage(state, "p1", order);
  const first = applyAction(state, "p1", { type: "assignDamage", order });
  if (!first.ok || preview.status !== "ready") throw new Error("Expected a legal assignment");
  expect(first.state.prompt).toMatchObject({ type: "damage", player: "p2", amount: theirs });
  expect(showdownView(first.state)).toMatchObject({ yours, theirs });
  const second = applyAction(first.state, "p2", {
    type: "assignDamage",
    order: suggestedCombatDamageOrder(first.state, "p2"),
  });
  if (!second.ok) throw new Error(second.error);
  for (const entry of preview.entries)
    expect(second.state.events).toContainEqual(
      expect.objectContaining({ type: "combatDamage", card: entry.id, amount: entry.damage }),
    );
  render(
    <MantineProvider env="test">
      <RiftboundMoveLog state={projectRiftboundPractice(second.state)} viewerId="p1" floating />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByText("Log"));
  expect(await screen.findByText(/Vanguard Sergeant: 3 combat damage dealt/)).toBeTruthy();
  expect(screen.getByText(/Pit Rookie: 2 combat damage dealt/)).toBeTruthy();
});
it("keeps replacement choices explicit", () => {
  const { state, commit } = show("replacement");
  expect(showdownView(state)).toMatchObject({
    yours: expect.any(Number),
    theirs: expect.any(Number),
  });
  expect(commit).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: /Ki Barrier.*Prevent/ }));
  expect(commit).toHaveBeenCalledTimes(1);
  expect(applyAction(state, "p1", commit.mock.calls[0]![0]).ok).toBe(true);
});
it("clears projected damage while post-damage showdown effects remain on the chain", () => {
  const state = createDecisionScene("combat-cleanup");
  expect(state.showdown?.closed).toBe(true);
  expect(state.chain.length).toBeGreaterThan(0);
  expect(state.events.some((event) => event.type === "combatDamage")).toBe(true);
  expect(showdownView(state)).toMatchObject({ yours: undefined, theirs: undefined });
});
it("retains distinct Focus and response priority", () => {
  const { state } = show("response");
  expect(showdownView(state)).toMatchObject({ focus: "p2", priority: "p1", yours: 5, theirs: 6 });
  expect(screen.getByRole("button", { name: "Pass to resolve Stupefy" }).textContent).toContain(
    "Your Priority",
  );
});
it("takes back a human decision once and closes after an opponent move", () => {
  const base = createRecordedAutomatedMatch("human-vs-bot", 17);
  const state = createShowdownFixture("damage");
  const before: BotMatch = {
    ...base,
    session: { ...base.session, state },
    frames: [{ state, events: state.events, label: "fixture" }],
  };
  const after = advanceRecordedAutomatedMatch(
    before,
    "human",
    { type: "assignDamage", order: suggestedCombatDamageOrder(state, "p1") },
    0,
  );
  const restore = vi.fn();
  const { result, rerender } = renderHook(
    ({ match }) => usePracticeTakeback(match, false, restore),
    { initialProps: { match: before } },
  );
  act(() => result.current.record(before, after, "human"));
  rerender({ match: after });
  expect(result.current.control.disabled).toBe(false);
  act(() => {
    result.current.control.run();
    result.current.control.run();
  });
  expect(restore).toHaveBeenCalledTimes(1);
  const restored = restore.mock.calls[0]![0];
  expect(restored).toEqual(before);
  expect(restored.session.state).not.toBe(before.session.state);
  rerender({ match: restored });
  expect(result.current.preserveDamageChoice).toBe(true);
  act(() => result.current.record(before, after, "human"));
  const opponent = advanceRecordedAutomatedMatch(
    after,
    "bot",
    { type: "assignDamage", order: suggestedCombatDamageOrder(after.session.state, "p2") },
    after.session.revision,
  );
  act(() => result.current.record(after, opponent, "bot"));
  rerender({ match: opponent });
  expect(result.current.control.disabled).toBe(true);
});

it("allows a manual retry if automatic assignment is rejected", () => {
  const state = createShowdownFixture("single");
  const commit = vi
    .fn<(action: Action) => boolean>()
    .mockReturnValueOnce(false)
    .mockReturnValue(true);
  render(
    <MantineProvider env="test">
      <Board state={state} commit={commit} />
    </MantineProvider>,
  );
  expect(commit).toHaveBeenCalledTimes(1);
  const button = screen.getByRole("button", { name: "Assign damage" });
  expect(button.hasAttribute("disabled")).toBe(false);
  fireEvent.click(button);
  expect(commit).toHaveBeenCalledTimes(2);
});

it("includes automatic assignment in the preceding human takeback", () => {
  const base = createRecordedAutomatedMatch("human-vs-bot", 17);
  const state = createShowdownFixture("last-pass");
  const before: BotMatch = {
    ...base,
    session: { ...base.session, state },
    frames: [{ state, events: state.events, label: "fixture" }],
  };
  const afterPass = advanceRecordedAutomatedMatch(before, "human", { type: "pass" }, 0);
  const afterDamage = advanceRecordedAutomatedMatch(
    afterPass,
    "human",
    { type: "assignDamage", order: suggestedCombatDamageOrder(afterPass.session.state, "p1") },
    afterPass.session.revision,
  );
  const restore = vi.fn();
  const { result, rerender } = renderHook(
    ({ match }) => usePracticeTakeback(match, false, restore),
    { initialProps: { match: before } },
  );
  act(() => result.current.record(before, afterPass, "human"));
  act(() => result.current.record(afterPass, afterDamage, "human", true));
  rerender({ match: afterDamage });
  act(() => result.current.control.run());
  expect(restore).toHaveBeenCalledExactlyOnceWith(before);
});

it("changes consumed prevention even when actual damage to that unit remains zero", () => {
  const { commit } = show("prevention");
  fireEvent.click(screen.getByRole("button", { name: "ogn-219-298: survives: 0" }));
  expect(screen.getByRole("button", { name: "ogn-136-298: survives: 0" })).toBeTruthy();
  expect(commit).not.toHaveBeenCalled();
});

it.each(["load", "error"] as const)(
  "shows the public spell text until artwork loads (%s)",
  (event) => {
    vi.stubGlobal("CSS", { escape: (id: string) => id });
    const state = createShowdownFixture("response");
    render(
      <MantineProvider env="test">
        <AutomatedSpellFocus state={state} board={projectRiftboundPractice(state, "p1")} />
      </MantineProvider>,
    );
    const stack = screen.getByTestId("automated-pending-card-entity");
    const textFace = stack.querySelector(".riftbound-card-text");
    expect(textFace?.textContent).toContain("Stupefy");
    expect(textFace?.textContent).toContain("Give a unit");
    expect(textFace?.textContent).toContain("Draw 1");
    const art = stack.querySelector<HTMLImageElement>("img.sim-card-image")!;
    expect(art.src).toContain("/riftbound/cards/v1/");
    fireEvent[event](art);
    expect(stack.contains(textFace)).toBe(event === "error");
    expect(within(stack).getByRole("button", { name: "Inspect Stupefy" })).toBeTruthy();
  },
);

it("leaves pending spell artwork to the shared stage during a response window", () => {
  const { state } = show("response");
  expect(state.chain.length).toBeGreaterThan(0);
  expect(screen.queryByRole("list", { name: "Effect chain, newest first" })).toBeNull();
  expect(screen.getByRole("button", { name: "Pass to resolve Stupefy" })).toBeTruthy();
});
