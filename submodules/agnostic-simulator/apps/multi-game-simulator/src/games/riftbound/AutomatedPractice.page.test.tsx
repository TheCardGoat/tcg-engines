import { useState } from "react";
import { MantineProvider } from "@mantine/core";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getGameplayCard } from "@tcg/riftbound-cards/gameplay";
import type { RiftboundTabletopProps } from "./RiftboundTabletop";
import { RiftboundAutomatedPracticePage } from "./AutomatedPractice.page";
import * as practice from "./practice";
import { prepareDuel, seedPractice, settle } from "./automated-practice.test-helpers";
import {
  DEFAULT_PRACTICE_DECKS,
  resolvePracticeDecks,
  selectedPracticeDeck,
} from "./practice-decks";
const [humanDeck, botDeck] = resolvePracticeDecks(DEFAULT_PRACTICE_DECKS);

const presentationState = vi.hoisted(() => ({
  issue: undefined as string | undefined,
  failNext: false,
}));

vi.mock("@tcg/simulator-presentation/canvas", () => ({ SimulatorEffectCanvas: () => null }));

// The real opening hook and native engine run. Only graphics and motion settlement are isolated.
vi.mock("./use-automated-presentation", async () => {
  const { projectRiftboundPractice } = await import("./practice-projection");
  const { botPresentationCues } = await import("./bot-presentation");
  return {
    useAutomatedPresentation: (match: import("./bot-match").BotMatch) => {
      const [, refresh] = useState(0);
      return {
        board: projectRiftboundPractice(match.session.state),
        cues: botPresentationCues(match, match.cursor, "p1"),
        renderOverlay: () =>
          match.session.state.winner ? (
            <div data-testid="game-result-overlay">Game result</div>
          ) : null,
        busy: false,
        visible: true,
        issue: presentationState.issue,
        resultVisible: !!match.session.state.winner,
        captureTransitionRef: { current: null },
        review: { steps: [] },
        begin: () => {
          if (presentationState.failNext) {
            presentationState.failNext = false;
            presentationState.issue = "Presentation did not settle within 8 seconds.";
          }
        },
        reset: () => {
          presentationState.issue = undefined;
          refresh((n) => n + 1);
        },
      };
    },
  };
});
vi.mock("./RiftboundTabletop", () => ({
  RiftboundTabletop: (props: RiftboundTabletopProps) => {
    const [menu, setMenu] = useState(false);
    return (
      <div data-testid="board" data-readonly={props.readOnly}>
        <span data-testid="board-audio-cues">{props.feedbackCues?.join(",")}</span>
        <span data-testid="opponent-hand">
          {Object.values(props.state.cards)
            .filter((card) => card.ownerId === "p2" && card.zone === "hand")
            .map((card) => card.cardId)
            .join(":")}
        </span>
        <span data-testid="battlefields">
          {Object.values(props.state.cards)
            .filter((card) => card.zone === "battlefields")
            .map((card) => card.cardId)
            .join(",")}
        </span>
        <span data-testid="identities">
          {Object.values(props.state.cards)
            .filter((card) => card.zone === "legend" || card.zone === "champion")
            .map((card) => card.cardId)
            .join(",")}
        </span>
        <span data-testid="hand">{props.state.zoneOrder["p1:hand"]?.join(",")}</span>
        {Object.values(props.state.cards)
          .filter((card) => card.ownerId === "p1" && card.zone === "hand")
          .map((card, index) => (
            <button
              key={card.id}
              aria-label={
                props.openingSelection
                  ? `Opening card ${index + 1}`
                  : `Card ${getGameplayCard(card.cardId).name}`
              }
              onClick={() =>
                props.openingSelection
                  ? props.openingSelection.onToggle(card.id)
                  : props.boardInteraction?.onCard(card.id)
              }
              aria-pressed={props.openingSelection?.selectedIds.has(card.id)}
            />
          ))}
        <button onClick={() => setMenu(!menu)}>Expand sidebar</button>
        <div hidden={!menu}>{props.sidebarExtra}</div>
        {props.boardControls}
      </div>
    );
  },
}));
beforeEach(() => {
  presentationState.issue = undefined;
  presentationState.failNext = false;
  vi.useFakeTimers();
  vi.stubGlobal("Worker", undefined);
  vi.stubGlobal("CSS", { escape: (value: string) => value });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
function open(seed = 17) {
  seedPractice(seed);
  return render(
    <MantineProvider env="test">
      <RiftboundAutomatedPracticePage />
    </MantineProvider>,
  );
}
async function deal() {
  expect(screen.queryByRole("button", { name: "Draw opening hand" })).toBeNull();
  await settle(120);
  await settle(1000);
  await settle(550);
  await settle(850);
}
async function startDuel() {
  await prepareDuel();
  await deal();
}
function configure() {
  click("Expand sidebar");
  // jsdom does not implement the native summary toggle.
  screen.getByText("Decks and new game").closest("details")!.open = true;
}
function startSeries() {
  configure();
  fireEvent.click(screen.getByRole("combobox", { name: "Match format" }));
  fireEvent.click(screen.getByRole("option", { name: "Best of three" }));
  click("Start new series");
}
async function keep() {
  click("Keep opening hand");
  await settle(500);
  await settle(650);
}

it("retries a stopped board presentation without changing the committed position", async () => {
  vi.spyOn(practice, "decideRiftboundExpertBot").mockImplementation(practice.decideRiftboundBot);
  const view = open();
  await settle();
  expect(screen.getByTestId("identities").textContent!.split(",")).toHaveLength(2);
  await prepareDuel();
  expect(screen.getByTestId("identities").textContent!.split(",")).toHaveLength(4);
  await deal();
  await settle(1000);
  await keep();
  await settle(2000);
  const handAfterCommit = screen.getByTestId("hand").textContent;
  presentationState.issue = "Presentation did not settle within 8 seconds.";
  view.rerender(
    <MantineProvider env="test">
      <RiftboundAutomatedPracticePage />
    </MantineProvider>,
  );
  expect(screen.getByRole("alert").textContent).toContain("Presentation did not settle");
  click("Retry");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByTestId("hand").textContent).toBe(handAfterCommit);
  expect(presentationState.issue).toBeUndefined();
});

it("confirms battlefields, presents both legends and champions, then deals onto the same board", async () => {
  const decide = vi
    .spyOn(practice, "decideRiftboundExpertBot")
    .mockImplementation(practice.decideRiftboundBot);
  open();
  expect(screen.getByTestId("hand").textContent).toBe("");
  const board = screen.getByTestId("board");
  expect(screen.getByTestId("identities").textContent!.split(",")).toHaveLength(2);
  await prepareDuel();
  expect(decide).not.toHaveBeenCalled();
  expect(screen.getByTestId("identities").textContent!.split(",")).toHaveLength(4);
  expect(screen.getByText("You play first")).toBeTruthy();
  expect(screen.getByTestId("hand").textContent).toBe("");
  expect(screen.getByTestId("battlefields").textContent!.split(",")).toHaveLength(2);
  await deal();
  expect(screen.getByTestId("board")).toBe(board);
  expect(screen.getByTestId("hand").textContent!.split(",")).toHaveLength(4);
  expect(screen.getByTestId("opponent-hand").textContent).toBe(":::");
  await settle(2000);
  expect(decide).not.toHaveBeenCalled();
  await keep();
  expect(screen.getByTestId("board")).toBe(board);
  expect(screen.getByTestId("board").getAttribute("data-readonly")).toBe("true");
  expect(screen.getByText(/Action 2 ·/)).toBeTruthy();
});

it("limits replacement to two native card instances and applies the choice once", async () => {
  vi.spyOn(practice, "decideRiftboundExpertBot").mockImplementation(practice.decideRiftboundBot);
  open();
  await startDuel();
  const original = screen.getByTestId("hand").textContent!.split(",");
  click("Opening card 1");
  click("Opening card 2");
  click("Opening card 3");
  expect(screen.getByRole("button", { name: "Replace 2 cards" })).toBeTruthy();
  click("Replace 2 cards");
  const replaced = screen.getByTestId("hand").textContent!.split(",");
  expect(replaced).not.toContain(original[0]);
  expect(replaced).not.toContain(original[1]);
  expect(replaced).toContain(original[2]);
  expect(replaced).toContain(original[3]);
  expect(replaced[2]).toBe(original[2]);
  expect(replaced[3]).toBe(original[3]);
  expect(screen.queryByRole("button", { name: "Replace 2 cards" })).toBeNull();
  await settle(500);
  await settle(650);
  expect(screen.getByText(/Action 2 ·/)).toBeTruthy();
  expect(screen.getByTestId("hand").textContent!.split(",").slice(0, 4)).toEqual(replaced);
});

it("retries a failed bot mulligan without losing the human opening", async () => {
  vi.spyOn(practice, "decideRiftboundExpertBot")
    .mockImplementationOnce(() => {
      throw new Error("Temporary bot failure");
    })
    .mockImplementation(practice.decideRiftboundBot);
  open();
  await startDuel();
  const hand = screen.getByTestId("hand").textContent;
  click("Keep opening hand");
  await settle(500);
  expect(screen.getByRole("alert").textContent).toBe("Temporary bot failure");
  expect(screen.getByTestId("hand").textContent).toBe(hand);
  click("Retry");
  await settle(500);
  await settle(650);
  expect(screen.queryByText("Temporary bot failure")).toBeNull();
  expect(screen.getByText(/Action 2 ·/)).toBeTruthy();
});

it("pays and plays atomically from one hand click after the opening", async () => {
  vi.spyOn(practice, "decideRiftboundExpertBot").mockImplementation(practice.decideRiftboundBot);
  open();
  await startDuel();
  await keep();
  expect(screen.queryByLabelText("Game decisions")).toBeNull();
  expect(screen.queryByLabelText("Your actions")).toBeNull();
  fireEvent.click(screen.getAllByRole("button", { name: /^Card Scuttle Crab/ })[0]!);
  await settle();
  expect(screen.queryByLabelText("Payment preview")).toBeNull();
  expect(screen.queryByRole("button", { name: "Confirm action" })).toBeNull();
  expect(screen.getByText(/Action 5 ·/)).toBeTruthy();
  expect(screen.getByTestId("board-audio-cues").textContent).toContain("card.play");
});

it("uses native series preparation, lets the bot start, and removes used battlefields", async () => {
  vi.spyOn(practice, "decideRiftboundExpertBot").mockImplementation(practice.decideRiftboundBot);
  open();
  expect(screen.queryByRole("button", { name: "Play best of three" })).toBeNull();
  await startDuel();
  await keep();
  expect(screen.getByTestId("board-audio-cues").textContent).not.toBe("");
  startSeries();
  expect(screen.getByTestId("board-audio-cues").textContent).toBe("");
  await settle(400);
  const field = humanDeck.battlefields[0]!;
  click(`Select ${getGameplayCard(field).name}`);
  click("Confirm battlefield");
  expect(screen.getByTestId("board-audio-cues").textContent).toBe("");
  await settle(1500);
  const choice = screen.queryByRole("button", { name: "Play second" });
  if (choice) fireEvent.click(choice);
  click("Begin opening");
  await deal();
  await settle(500);
  expect(screen.getByRole("button", { name: "Keep opening hand" })).toBeTruthy();
  click("Keep opening hand");
  await settle(650);
  click("Concede");
  await settle(2000);
  expect(screen.getByTestId("game-result-overlay")).toBeTruthy();
  click("Prepare next game");
  expect(screen.queryByTestId("game-result-overlay")).toBeNull();
  await settle(400);
  click("Confirm deck");
  expect(
    screen.queryByRole("button", { name: `Select ${getGameplayCard(field).name}` }),
  ).toBeNull();
  expect(screen.queryByRole("button", { name: "Keep opening hand" })).toBeNull();
  const nextField = humanDeck.battlefields[1]!;
  click(`Select ${getGameplayCard(nextField).name}`);
  click("Confirm battlefield");
  expect(screen.getByRole("button", { name: "Play first" })).toBeTruthy();
  click("Play first");
  click("Begin opening");
  await deal();
  await keep();
  click("Concede");
  await settle(2000);
  expect(screen.getByText("Bot won the series")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Prepare next game" })).toBeNull();
});

it("does not finish the initial deal while the tab is hidden", async () => {
  open();
  await prepareDuel();
  const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await settle(4000);
  expect(screen.getByTestId("hand").textContent).toBe("");
  hidden.mockReturnValue(false);
  act(() => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await deal();
  expect(screen.getByRole("button", { name: "Keep opening hand" })).toBeTruthy();
});

it("finishes a game through human passes, end turns and bot decisions", async () => {
  // Verify UI turn orchestration with a fast legal policy. Full-strength expert
  // games and replay equality are checked by the engine benchmark.
  const expert = vi
    .spyOn(practice, "decideRiftboundExpertBot")
    .mockImplementation(practice.decideRiftboundBot);
  open(26);
  await startDuel();
  await keep();
  const board = screen.getByTestId("board");
  const advances = new Set<string>();
  for (let i = 0; i < 200 && !screen.queryByTestId("game-result-overlay"); i++) {
    const next = board.querySelector<HTMLButtonElement>("button.riftbound-timing-action:enabled");
    if (next) {
      advances.add(next.getAttribute("aria-label") ?? "");
      fireEvent.click(next);
    }
    await settle(500);
  }
  expect(advances.has("End turn")).toBe(true);
  expect([...advances].some((action) => action.startsWith("Pass"))).toBe(true);
  expect(screen.getByTestId("game-result-overlay")).toBeTruthy();
  expect(screen.getByText("Bot won the series")).toBeTruthy();
  expect(screen.queryByLabelText("Your actions")).toBeNull();
  expect(expert).toHaveBeenCalled();
}, 30000);

it("recovers a stalled opening presentation without reloading or repeating the human mulligan", async () => {
  vi.spyOn(practice, "decideRiftboundExpertBot").mockImplementation(practice.decideRiftboundBot);
  open();
  await startDuel();
  presentationState.failNext = true;
  click("Keep opening hand");
  expect(screen.getByRole("alert").textContent).toContain("Presentation did not settle");
  await settle(1000);
  expect(screen.getByText(/Action 1 ·/)).toBeTruthy();
  click("Retry");
  await settle(500);
  await settle(650);
  expect(screen.queryByText("Presentation did not settle within 8 seconds.")).toBeNull();
  expect(screen.getByText(/Action 2 ·/)).toBeTruthy();
});

it("configures independent decks in the match panel and applies them only on start", async () => {
  open();
  await startDuel();
  await keep();
  configure();
  const before = screen.getByTestId("identities").textContent;
  fireEvent.change(screen.getByLabelText("Your deck"), { target: { value: "gorica-akali" } });
  fireEvent.change(screen.getByLabelText("Bot deck"), { target: { value: "ekpilot-master-yi" } });
  expect(screen.getByTestId("identities").textContent).toBe(before);
  click("Start new game");
  expect(screen.queryByRole("dialog", { name: "Decks and new game" })).toBeNull();
  await prepareDuel({ sideboard: false });
  expect(screen.getByTestId("identities").textContent).toContain(
    selectedPracticeDeck("gorica-akali").deck.legend,
  );
  expect(screen.getByTestId("identities").textContent).toContain(
    selectedPracticeDeck("ekpilot-master-yi").deck.legend,
  );
});

it("requires a valid seed before starting a configured match", async () => {
  open();
  await startDuel();
  await keep();
  configure();
  fireEvent.change(screen.getByLabelText("Shuffle seed"), { target: { value: "" } });
  expect(screen.getByRole("button", { name: "Start new game" }).hasAttribute("disabled")).toBe(
    true,
  );
});

it("preserves both registered battlefields across preparation and the deal without a second picker", async () => {
  open();
  await prepareDuel();
  const fields = screen.getByTestId("battlefields").textContent!.split(",");
  expect(humanDeck.battlefields).toContain(fields[0]);
  expect(botDeck.battlefields).toContain(fields[1]);
  await deal();
  expect(screen.queryByRole("button", { name: "Confirm battlefield" })).toBeNull();
  expect(screen.getByTestId("battlefields").textContent).toBe(fields.join(","));
});

it("cancels pending click payment when restarting with the same seed", async () => {
  vi.spyOn(practice, "decideRiftboundExpertBot").mockImplementation(practice.decideRiftboundBot);
  open();
  await startDuel();
  await keep();
  fireEvent.click(screen.getAllByRole("button", { name: "Card Scuttle Crab" })[0]!);
  configure();
  click("Start new game");
  await prepareDuel();
  await settle();
  expect(screen.queryByLabelText("Payment preview")).toBeNull();
  expect(screen.getByText(/Action 0 ·/)).toBeTruthy();
});

it("cancels pending bot work when starting a new series and clears the old field selection", async () => {
  const decide = vi
    .spyOn(practice, "decideRiftboundExpertBot")
    .mockImplementation(practice.decideRiftboundBot);
  const ports: DelayedWorker[] = [];
  class DelayedWorker {
    onmessage: ((event: MessageEvent) => void) | null = null;
    onerror = null;
    onmessageerror = null;
    postMessage = vi.fn<(request: { id: number }) => void>();
    terminate = vi.fn();
    constructor() {
      ports.push(this);
    }
  }
  vi.stubGlobal("Worker", DelayedWorker);
  open();
  await startDuel();
  click("Keep opening hand");
  await settle(500);
  expect(ports).toHaveLength(1);
  const port = ports[0]!;
  const request = port.postMessage.mock.calls[0]![0];
  startSeries();
  expect(port.terminate).toHaveBeenCalledOnce();
  act(() =>
    port.onmessage?.(
      new MessageEvent("message", {
        data: {
          id: request.id,
          output: { action: { type: "mulligan", cards: [] }, durationMs: 1 },
        },
      }),
    ),
  );
  await settle(2000);
  expect(decide).not.toHaveBeenCalled();
  expect(screen.getByText(/Action 1 ·/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "Confirm battlefield" }).hasAttribute("disabled")).toBe(
    true,
  );
});

it("does not deal or start bot work while battlefield selection is pending", async () => {
  const decide = vi.spyOn(practice, "decideRiftboundExpertBot");
  open();
  await startDuel();
  startSeries();
  await settle(400);
  expect(screen.getByRole("button", { name: "Confirm battlefield" }).hasAttribute("disabled")).toBe(
    true,
  );
  expect(screen.getByTestId("hand").textContent).toBe("");
  await settle(15000);
  expect(screen.getByTestId("hand").textContent).toBe("");
  expect(decide).not.toHaveBeenCalled();
  click(`Select ${getGameplayCard(humanDeck.battlefields[1]!).name}`);
  await settle(15000);
  expect(screen.getByTestId("hand").textContent).toBe("");
  expect(decide).not.toHaveBeenCalled();
});
