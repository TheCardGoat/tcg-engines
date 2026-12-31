import { renderToString } from "react-dom/server";
import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { RiftboundTabletopProps } from "./RiftboundTabletop";
import type { DecisionRequest, DecisionResponse } from "../../simulator/bot/decision-worker";
import { RIFTBOUND_EXPERT, type GameState } from "@tcg/riftbound-engine";
import { decideRiftboundBot } from "./practice";
import { decideReviewBot, type ReviewDecision } from "./review-decision";

vi.mock("./review-decision", async (importOriginal) => {
  const { REVIEW_POLICY, REVIEW_SEARCH } =
    await importOriginal<typeof import("./review-decision")>();
  const decide = (state: GameState): ReviewDecision => ({
    action: decideRiftboundBot(state),
    decision: {
      score: 0,
      nodes: 1,
      opponentNodes: 0,
      depth: 1,
      exhausted: false,
      informationPolicy: "oracle",
      enginePolicy: RIFTBOUND_EXPERT.id,
      profile: REVIEW_POLICY,
      limits: REVIEW_SEARCH,
      durationMs: 10,
    },
  });
  return { REVIEW_POLICY, decideReviewBot: decide, createReviewBot: () => decide };
});
import { RiftboundBotMatchPage } from "./BotMatch.page";

vi.mock("./RiftboundTabletop", () => ({
  RiftboundTabletop: (props: RiftboundTabletopProps) => (
    <div data-testid="board" data-readonly={props.readOnly} data-viewer={props.viewerId}>
      <div data-testid="legends">
        {Object.values(props.state.cards)
          .filter((card) => card.zone === "legend")
          .map((card) => `${card.ownerId}:${card.cardId}`)
          .join(",")}
      </div>
      {props.sidebarExtra}
    </div>
  ),
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Worker", undefined);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.history.replaceState({}, "", "/");
});
const open = () =>
  render(
    <MantineProvider env="test">
      <RiftboundBotMatchPage />
    </MantineProvider>,
  );
const button = (name: string) => screen.getByRole("button", { name });
async function settle(ms = 0) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

it("starts a fresh match when a URL refers to an archived recording", () => {
  window.history.replaceState({}, "", "/?mode=bots&review=hidden-reveal");
  open();
  expect(screen.getByText("Action 0 of 0 · Seed 17")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Replay fixture action" })).toBeNull();
});

it("starts paused, steps once, and reviews history without generating new bot actions", async () => {
  open();
  expect(screen.getByTestId("board").getAttribute("data-readonly")).toBe("true");
  await settle(2000);
  expect(screen.getByText("Action 0 of 0 · Seed 17")).toBeTruthy();
  fireEvent.click(button("Next action"));
  await settle();
  expect(screen.getByText("Action 1 of 1 · Seed 17")).toBeTruthy();
  expect(button("Previous").hasAttribute("disabled")).toBe(true);
  await settle(250);
  fireEvent.click(button("Previous"));
  expect(screen.getByText("Action 0 of 1 · Seed 17")).toBeTruthy();
  fireEvent.click(button("Next action"));
  await settle();
  expect(screen.getByText("Action 1 of 1 · Seed 17")).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Board view"), { target: { value: "p2" } });
  expect(screen.getByTestId("board").getAttribute("data-viewer")).toBe("p2");
  expect(screen.getByText("Action 1 of 1 · Seed 17")).toBeTruthy();
});

it("pause cancels a queued bot decision and reset returns to a paused opening", async () => {
  open();
  fireEvent.click(button("Run"));
  await settle(750);
  expect(screen.getByText("Action 1 of 1 · Seed 17")).toBeTruthy();
  fireEvent.click(button("Pause"));
  await settle(3000);
  expect(screen.getByText("Action 1 of 1 · Seed 17")).toBeTruthy();
  fireEvent.click(screen.getByText("Decks and new game", { selector: "summary" }));
  fireEvent.change(screen.getByLabelText("Shuffle seed"), { target: { value: "119" } });
  fireEvent.click(button("Start new game"));
  await settle(3000);
  expect(screen.getByText("Action 0 of 0 · Seed 119")).toBeTruthy();
  expect(screen.getByRole("status").textContent).toBe("Paused");
});

it("discards a worker answer from a game that was reset", async () => {
  const workers: ControlledWorker[] = [];
  class ControlledWorker {
    onmessage: ((event: MessageEvent<DecisionResponse<ReviewDecision>>) => void) | null = null;
    onerror = null;
    onmessageerror = null;
    request?: DecisionRequest<GameState, null>;
    constructor() {
      workers.push(this);
    }
    postMessage(request: DecisionRequest<GameState, null>) {
      this.request = request;
    }
    terminate() {}
    answer() {
      const request = this.request!;
      this.onmessage?.(
        new MessageEvent("message", {
          data: { id: request.id, output: decideReviewBot(request.input) },
        }),
      );
    }
  }
  vi.stubGlobal("Worker", ControlledWorker);
  open();
  fireEvent.click(button("Next action"));
  expect(workers).toHaveLength(1);
  fireEvent.click(screen.getByText("Decks and new game", { selector: "summary" }));
  fireEvent.change(screen.getByLabelText("Shuffle seed"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("Bot 2 deck"), { target: { value: "gorica-akali" } });
  fireEvent.click(button("Start new game"));
  await act(async () => {
    workers[0]!.answer();
  });
  await settle();
  expect(screen.getByText("Action 0 of 0 · Seed 1")).toBeTruthy();
  expect(screen.getByTestId("legends").textContent).toContain("p2:ven-189-166");
  fireEvent.click(button("Next action"));
  await act(async () => {
    workers[1]!.answer();
  });
  await settle();
  expect(screen.getByText("Action 1 of 1 · Seed 1")).toBeTruthy();
});

it("applies independently selected decks only when starting a new game", () => {
  open();
  fireEvent.click(screen.getByText("Decks and new game", { selector: "summary" }));
  fireEvent.change(screen.getByLabelText("Bot 1 deck"), { target: { value: "gorica-akali" } });
  fireEvent.change(screen.getByLabelText("Bot 2 deck"), { target: { value: "ekpilot-master-yi" } });
  expect(screen.getByTestId("legends").textContent).toContain("p1:ogs-023-024");
  fireEvent.click(screen.getByRole("button", { name: "Start new game" }));
  expect(screen.getByTestId("legends").textContent).toContain("p1:ven-189-166");
  expect(screen.getByTestId("legends").textContent).toContain("p2:ogs-019-024");
  expect(screen.getByRole("status").textContent).toBe("Paused");
});

it("renders automated practice on the server without browser globals", () => {
  vi.stubGlobal("document", undefined);
  vi.stubGlobal("window", undefined);
  try {
    const html = renderToString(
      <MantineProvider env="test">
        <RiftboundBotMatchPage />
      </MantineProvider>,
    );
    expect(html).toContain("Bot versus bot");
  } finally {
    vi.unstubAllGlobals();
  }
});
