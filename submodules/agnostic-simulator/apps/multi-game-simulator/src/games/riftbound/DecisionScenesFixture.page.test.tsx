import { settleFixturePriority } from "./fixtures/fixture-priority";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyAction,
  priorityWindow,
  priorityPreferences,
  suggestedActions,
  paymentActionDrafts,
  planRunePayment,
} from "@tcg/riftbound-engine";
import {
  applyDecisionSceneActions,
  DecisionScenesFixturePage,
  createDecisionScene,
  decisionScenes,
} from "./DecisionScenesFixture.page";
import { riftboundDecider } from "./practice";

describe("decision scene fixtures", () => {
  it.each(decisionScenes)(
    "builds a reproducible $value scene with executable choices",
    ({ value }) => {
      const state = createDecisionScene(value);
      expect(createDecisionScene(value)).toEqual(state);
      if (value === "finished") {
        expect(state.winner).toBe("p1");
        return;
      }
      const player = riftboundDecider(state);
      const opponentDecisions = [
        "counter-chain",
        "equipped-trigger-order",
        "equipped-trigger-chain",
        "combat-cleanup",
      ];
      if (value.startsWith("prompt-"))
        expect(state.prompt?.type).toBe(value.slice(7).split("-")[0]);
      expect(player).toBe(opponentDecisions.includes(value) ? "p2" : "p1");
      const action = suggestedActions(state, player).next().value;
      expect(action).toBeDefined();
      for (const seat of ["p1", "p2"] as const) {
        expect(priorityPreferences(state, seat)).toMatchObject({
          mode:
            value.startsWith("formation-") || value === "caitlyn-copies" ? "full-control" : "auto",
          skipResourceOnly: true,
          holdNext: false,
        });
      }
      let live = settleFixturePriority(state);
      for (let step = 0; step < 8 && !live.winner; step++) {
        const actor = riftboundDecider(live);
        expect(priorityWindow(live, actor).autoPass).toBe(false);
        const choice = suggestedActions(live, actor).next().value;
        if (!choice) throw new Error(`No continuation in ${value} at step ${step}`);
        live = applyDecisionSceneActions(live, actor, [choice]);
        if (!live.prompt && !live.chain.length && !live.showdown) break;
      }
      const prompts: Record<string, string> = {
        damage: "damage",
        split: "splitDamage",
        inspect: "inspectDeck",
        order: "playOrder",
        payment: "payPower",
      };
      if (prompts[value]) expect(state.prompt?.type).toBe(prompts[value]);
      if (value === "showdown") expect(state.showdown).toBeDefined();
      if (value === "chain") expect(state.chain.length).toBeGreaterThan(0);
      if (value === "mulligan") expect(state.phase).toBe("mulligan");
    },
  );
});

it.each([false, true])(
  "resolves Pit Rookie after target selection unless priority is held (hold=%s)",
  (hold) => {
    const state = createDecisionScene("play-trigger");
    if (state.prompt?.type !== "targets") throw new Error("Missing Pit Rookie target choice");
    const target = state.prompt.candidates.flat()[0]!;
    const before = hold
      ? applyDecisionSceneActions(state, "p1", [{ type: "setPriority", holdNext: true }])
      : state;
    const after = applyDecisionSceneActions(before, "p1", [
      { type: "chooseTargets", targets: [[target]] },
    ]);
    expect(after.prompt).toBeUndefined();
    expect(after.chain).toHaveLength(hold ? 1 : 0);
    expect(after.cards[target]?.buff ?? 0).toBe(hold ? 0 : 1);
  },
);

it("keeps an equipped showdown beside a one-sided battlefield", () => {
  const state = createDecisionScene("equipped-showdown");
  expect(state.showdown).toMatchObject({
    location: "battlefield:1",
    attacker: "p1",
    defender: "p2",
    combat: true,
  });
  expect(state.showdown?.closed).not.toBe(true);
  const units = Object.values(state.cards).filter(
    (card) => card.zone === "board" && !card.attachedTo,
  );
  expect(
    new Set(
      units.filter((card) => card.location === "battlefield:1").map((card) => card.controller),
    ),
  ).toEqual(new Set(["p1", "p2"]));
  expect(
    new Set(
      units.filter((card) => card.location === "battlefield:0").map((card) => card.controller),
    ),
  ).toEqual(new Set(["p1"]));
  expect(Object.values(state.cards).filter((card) => card.attachedTo)).toHaveLength(6);
});

it("starts the activation payment scene unfunded and recycles only matching Power", () => {
  const state = createDecisionScene("activation-payment");
  const before = structuredClone(state);
  const action = [...paymentActionDrafts(state, "p1")].find((a) => a.type === "activate");
  if (!action || action.type !== "activate") throw new Error("Missing activation draft");
  expect(applyAction(state, "p1", action).ok).toBe(false);
  const plan = planRunePayment(state, "p1", action);
  expect(plan.status).toBe("ready");
  if (plan.status !== "ready") throw new Error(plan.reason);
  expect(plan.actions).toHaveLength(2);
  const rune = plan.actions[0];
  if (rune.type !== "rune") throw new Error("Expected native rune funding");
  expect(state.cards[rune.card].cardId).toBe("ogn-126-298");
  expect(plan.state.cards[rune.card].zone).toBe("runeDeck");
  expect(state).toEqual(before);
});

it.each(["order-payment", "combat-payment"])(
  "plans %s through native payment and preserves its input",
  (scene) => {
    const state = createDecisionScene(scene),
      before = structuredClone(state);
    const action = [...paymentActionDrafts(state, "p1")].find((a) => a.type === "play");
    if (!action || action.type !== "play") throw new Error("Missing spell draft");
    expect(applyAction(state, "p1", action).ok).toBe(false);
    const plan = planRunePayment(state, "p1", action);
    expect(plan.status).toBe("ready");
    if (plan.status !== "ready") throw new Error(plan.reason);
    expect(plan.actions.filter((a) => a.type === "rune" && a.mode === "power")).toHaveLength(
      scene === "order-payment" ? 2 : 3,
    );
    let replay = state;
    for (const step of plan.actions) {
      const next = applyAction(replay, "p1", step);
      if (!next.ok) throw new Error(next.error);
      replay = next.state;
    }
    expect(replay).toEqual(plan.state);
    expect(state).toEqual(before);
    if (scene === "combat-payment") expect(state.showdown).toBeDefined();
  },
);

import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { RiftboundTabletopProps } from "./RiftboundTabletop";
import { prepareHumanPayment } from "./payment-preview";
import { RiftboundTestEngine } from "@tcg/riftbound-engine";
vi.mock("./RiftboundTabletop", async () => {
  const { RiftboundFieldDamageControls } = await import("./RiftboundFieldDamageControls");
  return {
    RiftboundTabletop: ({
      state,
      viewerId,
      boardControls,
      boardInteraction,
    }: RiftboundTabletopProps) => (
      <>
        {boardControls}
        {boardInteraction?.damageBoardControls && (
          <RiftboundFieldDamageControls controls={boardInteraction.damageBoardControls} />
        )}
        <output aria-label="Projected board">
          {JSON.stringify({
            viewerId,
            cards: Object.values(state.cards)
              .filter((card) => card.zone === "hand")
              .map((card) => ({ id: card.id, face: card.face, owner: card.ownerId })),
          })}
        </output>
      </>
    ),
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
// The page reads scene/seat from the URL at mount; jsdom keeps one location per file.
beforeEach(() => {
  vi.stubGlobal("CSS", { escape: (value: string) => value });
  window.history.replaceState(undefined, "", window.location.pathname);
});

it.each([
  ["", true],
  ["&playback=step", false],
] as const)("sets the fixture opponent playback from the URL (%s)", (query, automatic) => {
  window.history.replaceState(null, "", `?scene=main${query}`);
  render(
    <MantineProvider>
      <DecisionScenesFixturePage />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Show scene setup" }));
  expect(screen.getByLabelText<HTMLSelectElement>("Opponent").value).toBe("expert");
  expect(screen.getByLabelText<HTMLInputElement>("Automatic play").checked).toBe(automatic);
});

it("keeps both opening hands private and completes mulligans on the board", async () => {
  window.history.replaceState(null, "", "?scene=mulligan&bot=manual");
  render(
    <MantineProvider>
      <DecisionScenesFixturePage />
    </MantineProvider>,
  );
  const setup = () => screen.getByRole("complementary", { name: "Scene setup" });
  const keep = () => screen.findByRole("button", { name: "Keep opening hand" }, { timeout: 6000 });
  fireEvent.click(await keep());
  fireEvent.click(screen.getByRole("button", { name: "Show scene setup" }));
  expect(within(setup()).queryByRole("button", { name: /keep|pass|end turn/i })).toBeNull();
  fireEvent.change(within(setup()).getByLabelText("Human seat"), { target: { value: "p2" } });
  fireEvent.click(screen.getByRole("button", { name: "Hide scene setup" }));
  fireEvent.click(await keep());
  await waitFor(() =>
    expect(document.querySelector("[data-accepted-actions]")?.textContent).toContain("Action 2"),
  );
  const projected = JSON.parse(screen.getByLabelText("Projected board").textContent!);
  expect(projected.viewerId).toBe("p2");
  expect(
    projected.cards
      .filter((card: { owner: string }) => card.owner === "p1")
      .every((card: { face: string }) => card.face === "down"),
  ).toBe(true);
}, 15000);

it("keeps Pass visible while the Captain chooses privately", () => {
  window.history.replaceState(null, "", "?scene=captain-inspect&seat=p2");
  render(
    <MantineProvider>
      <DecisionScenesFixturePage />
    </MantineProvider>,
  );
  expect(screen.getByRole("button", { name: "Pass" }).getAttribute("aria-disabled")).toBe("true");
  expect(screen.queryByText("Last Rites")).toBeNull();
  expect(screen.queryByRole("complementary", { name: "Scene setup" })).toBeNull();
});

it("confirms a combat assignment on the board and settles the second seat’s forced assignment", async () => {
  window.history.replaceState(null, "", "?scene=damage&bot=manual");
  render(
    <MantineProvider>
      <DecisionScenesFixturePage />
    </MantineProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Assign damage" }));
  fireEvent.click(screen.getByRole("button", { name: "Show scene setup" }));
  fireEvent.change(screen.getByLabelText("Human seat"), { target: { value: "p2" } });
  fireEvent.click(screen.getByRole("button", { name: "Hide scene setup" }));
  await waitFor(() =>
    expect(
      document.querySelector("[data-accepted-actions]")?.getAttribute("data-accepted-actions"),
    ).toContain("assignDamage"),
  );
  await waitFor(() =>
    expect(document.querySelector("[data-accepted-actions]")?.textContent).toContain("Action 2"),
  );
});

it("rejects an inactive fixture seat without changing state", () => {
  const state = createDecisionScene("mulligan"),
    before = structuredClone(state);
  expect(() => applyDecisionSceneActions(state, "p2", [{ type: "mulligan", cards: [] }])).toThrow(
    "other seat",
  );
  expect(state).toEqual(before);
});

it("payment previews fund the selected player's resources", () => {
  const game = new RiftboundTestEngine({
    p2: {
      hand: ["ogn-219-298"],
      board: Array.from({ length: 6 }, () => ({ cardId: "ogn-214-298" })),
    },
  });
  game.playerOne.endTurn();
  game.settle({ triggerOrder: "listed" });
  const action = [...paymentActionDrafts(game.state, "p2")].find(
    (candidate) => candidate.type === "play",
  );
  if (!action || action.type !== "play") throw new Error("Missing P2 play");
  const before = structuredClone(game.state);
  const plan = prepareHumanPayment({ state: game.state, viewerId: "p2", action });
  expect(plan.status).toBe("ready");
  if (plan.status !== "ready") throw new Error(plan.reason);
  expect(
    plan.actions
      .filter((step) => step.type === "rune")
      .every((step) => step.type === "rune" && game.state.cards[step.card].controller === "p2"),
  ).toBe(true);
  expect(applyDecisionSceneActions(game.state, "p2", plan.actions)).toEqual(plan.state);
  expect(game.state).toEqual(before);
});
