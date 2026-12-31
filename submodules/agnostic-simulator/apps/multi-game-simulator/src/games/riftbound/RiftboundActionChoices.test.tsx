import { useState } from "react";
import { MantineProvider } from "@mantine/core";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  applyAction,
  paymentActionDrafts,
  type Action,
  type GameState,
} from "@tcg/riftbound-engine";
import { createDecisionScene } from "./DecisionScenesFixture.page";
import { initialPromptDraft } from "./interaction-inventory";
import { actionChoiceLabel, RiftboundPromptChoice } from "./RiftboundActionChoices";

beforeEach(() =>
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
      unobserve() {}
    },
  ),
);
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
function open(state: GameState, onChoose: (a: Action) => void) {
  const first = paymentActionDrafts(state, "p1").next().value;
  const initial = initialPromptDraft(state, first);
  if (!initial) throw new Error("No native editable prompt");
  function Choice() {
    const [draft, setDraft] = useState(initial!);
    return (
      <RiftboundPromptChoice
        state={state}
        draft={draft}
        boardTargeting={false}
        onChange={setDraft}
        onChoose={onChoose}
      />
    );
  }
  render(
    <MantineProvider env="test">
      <Choice />
    </MantineProvider>,
  );
}

it("reorders a native pending play with the shared numbered row, then submits once", () => {
  const state = createDecisionScene("order");
  expect(state.prompt?.type).toBe("playOrder");
  const choose = vi.fn<(a: Action) => void>();
  open(state, choose);
  const prompt = state.prompt;
  if (prompt?.type !== "playOrder") throw new Error("Expected play order");
  const first = screen.getAllByRole("button", { name: /Move .* later/ })[0]!;
  fireEvent.click(first);
  expect(choose).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Play in this order" }));
  expect(choose).toHaveBeenCalledTimes(1);
  const action = choose.mock.calls[0]![0];
  expect(action).toEqual({
    type: "chooseCards",
    cards: [prompt.cards[1], prompt.cards[0], ...prompt.cards.slice(2)],
  });
  expect(applyAction(state, "p1", action).ok).toBe(true);
});

it("allocates native split damage on card controls and submits the exact allocation once", () => {
  const state = createDecisionScene("split");
  const p = state.prompt;
  if (p?.type !== "splitDamage") throw new Error("Expected native split damage");
  const choose = vi.fn<(a: Action) => void>();
  open(state, choose);
  const finish = screen.getByRole("button", { name: `Deal ${p.amount} damage` });
  const divider = screen.getByRole("slider");
  fireEvent.change(divider, { target: { value: String(p.amount - 1) } });
  expect(choose).not.toHaveBeenCalled();
  fireEvent.click(finish);
  expect(choose).toHaveBeenCalledTimes(1);
  const action = choose.mock.calls[0]![0];
  expect(action).toEqual({
    type: "assignSplitDamage",
    allocations: Object.fromEntries(
      p.targets.map((id, i) => [id, i === 0 ? p.amount - p.targets.length + 1 : 1]),
    ),
  });
  expect(applyAction(state, "p1", action).ok).toBe(true);
});

it("distinguishes identical copies in a target subset", () => {
  const state = createDecisionScene("prompt-targetSubset");
  if (state.prompt?.type !== "targetSubset") throw new Error("Expected a target subset");
  const id = state.prompt.targets[0]![0]!;
  const copy = "duplicate-target";
  state.cards[copy] = { ...state.cards[id]!, id: copy };
  state.prompt.targets = [[id, copy]];

  expect(actionChoiceLabel(state, { type: "chooseTargetSubset", targets: [[id]] })).toMatch(
    /copy 1$/,
  );
  expect(actionChoiceLabel(state, { type: "chooseTargetSubset", targets: [[copy]] })).toMatch(
    /copy 2$/,
  );
});
