// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import {
  applyCommand,
  createMatch,
  createSt01MirrorPracticeConfig,
} from "@tcg/op-engine/practice-st01";

import { OnePieceSimulatorProviders } from "../App.tsx";
import { OnePieceSimulatorShell } from "../components/OnePieceSimulatorShell.tsx";
import {
  buildDefaultOnePieceBoard,
  buildOnePieceBoardFromState,
  buildOnePieceBoardFromFixture,
} from "../data/projectVisualFixture.ts";
import { getOnePieceVisualFixture, type OnePieceVisualFixtureId } from "../data/visualFixtures.ts";
import { visibleBoardCardIds } from "../data/staticBoard.ts";
import { OnePieceFixtureIndexPage, OnePieceFixturePage } from "../pages/FixtureRoutes.page.tsx";
import { OnePiecePracticePage } from "../pages/Practice.page.tsx";
import { installBrowserShims } from "../../../testing/browser-shims.ts";

describe("One Piece simulator board prototype", () => {
  beforeEach(() => {
    installBrowserShims();
    window.history.pushState({}, "", "/");
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: 1440,
    });
  });

  afterEach(() => {
    cleanup();
    window.history.pushState({}, "", "/");
  });

  it("renders the simulator index page at /one-piece/simulator", async () => {
    renderOnePieceRoutes("/one-piece/simulator");

    expect(await screen.findByTestId("one-piece-shell")).not.toBeNull();
    expect(screen.getByTestId("one-piece-tabletop-board")).not.toBeNull();
    expect(screen.getByTestId("one-piece-phase-ribbon").textContent).toContain("Setup");
    expect(screen.getByTestId("player-life").getAttribute("data-count")).toBe("0");
    expect(screen.getByTestId("player-deck-stack").getAttribute("data-count")).toBe("50");
    expect(screen.getByTestId("player-don-area").textContent).toContain("0/10");
    expect(screen.getByTestId("player-don-area").textContent).toContain("Deck 10");
    expect(screen.getByTestId("player-character-area").textContent).not.toContain("No characters");
    expect(screen.getByTestId("player-trash-stack").textContent).toContain("0");
    expect(screen.getByTestId("one-piece-jo-ken-po-modal")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Rock" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Paper" })).not.toBeNull();
    expect(screen.getByRole("button", { name: "Scissors" })).not.toBeNull();
  });

  it("mounts the dev fixture index and fixture route", async () => {
    renderOnePieceRoutes("/one-piece/simulator/tests");

    expect(await screen.findByTestId("one-piece-fixture-index")).not.toBeNull();
    expect(screen.getByText("Main phase reference")).not.toBeNull();
    const fixturePath = screen.getByText("/one-piece/simulator/tests/main-phase-reference");
    expect(fixturePath).not.toBeNull();
    expect(fixturePath.closest("a")?.getAttribute("href")).toBe(
      "/one-piece/simulator/tests/main-phase-reference",
    );

    cleanup();
    renderOnePieceRoutes("/one-piece/simulator/tests/main-phase-reference");

    expect(await screen.findByTestId("one-piece-shell")).not.toBeNull();
    expect(screen.getByTestId("one-piece-tabletop-board")).not.toBeNull();
  });

  it("renders a 404 for an unknown visual fixture id", async () => {
    renderOnePieceRoutes("/one-piece/simulator/tests/nope");

    expect(await screen.findByTestId("one-piece-fixture-not-found")).not.toBeNull();
    expect(screen.getByText("Fixture not found.")).not.toBeNull();
  });

  it("renders both player halves and the required tabletop zones", () => {
    const { container } = renderShell();

    expect(screen.getByTestId("one-piece-tabletop-board")).not.toBeNull();
    expect(screen.getByTestId("one-piece-phase-ribbon").textContent).toContain("Main Phase");
    expect(
      screen.getByTestId("one-piece-phase-ribbon").getAttribute("data-turn-indicator-variant"),
    ).toBe("ribbon");

    expect(screen.getByTestId("opponent-hand")).not.toBeNull();
    expect(screen.getByTestId("player-hand")).not.toBeNull();
    expect(container.querySelector(".compact-hand-zone")).toBeNull();
    expect(screen.getByTestId("opponent-character-area")).not.toBeNull();
    expect(screen.getByTestId("player-character-area")).not.toBeNull();
    expect(container.querySelector("[data-zone-layout='row']")).not.toBeNull();
    expect(screen.getByTestId("opponent-life").textContent).toContain("5");
    expect(screen.getByTestId("player-life").textContent).toContain("5");
    expect(screen.getByTestId("opponent-command-rail")).not.toBeNull();
    expect(screen.getByTestId("player-command-rail")).not.toBeNull();
    expect(screen.getByTestId("opponent-leader-command")).not.toBeNull();
    expect(screen.getByTestId("player-leader-command")).not.toBeNull();
    expect(screen.getByTestId("opponent-don-area").textContent).toContain("1/10");
    expect(screen.getByTestId("player-don-area").textContent).toContain("2/10");
    expect(screen.getByTestId("player-don-area").textContent).toContain("Active DON!! 1");
    expect(screen.getByTestId("player-don-area").textContent).toContain("Rested DON!! 1");
    const donArea = screen.getByTestId("player-don-area");
    expect(donArea.querySelector('[aria-label="Active DON!!: 1"]')).not.toBeNull();
    expect(donArea.querySelector('[aria-label="Rested DON!!: 1"]')).not.toBeNull();
    expect(donArea.querySelectorAll('[data-state="active"]')).toHaveLength(1);
    expect(donArea.querySelectorAll('[data-state="rested"]')).toHaveLength(1);

    expect(container.querySelector("[data-zone-id='opponent-leader']")).not.toBeNull();
    expect(container.querySelector("[data-zone-id='player-leader']")).not.toBeNull();
    expect(container.querySelector("[data-zone-id='opponent-stage']")).not.toBeNull();
    expect(container.querySelector("[data-zone-id='player-stage']")).not.toBeNull();
    expect(container.querySelector("[data-zone-layout='single-card']")).not.toBeNull();
    expect(container.querySelector("[data-zone-id='player-leader'] .card-grid")).toBeNull();
    expect(screen.getByTestId("opponent-deck-stack")).not.toBeNull();
    expect(screen.getByTestId("opponent-deck-stack").className).toContain("deck-stack-zone");
    expect(screen.getByTestId("opponent-deck-stack").getAttribute("data-zone-layout")).toBe(
      "deck-stack",
    );
    expect(screen.getByTestId("player-deck-stack")).not.toBeNull();
    expect(screen.getByTestId("opponent-trash-stack")).not.toBeNull();
    expect(screen.getByTestId("opponent-trash-stack").className).toContain("discard-pile-zone");
    expect(screen.getByTestId("opponent-trash-stack").getAttribute("data-zone-layout")).toBe(
      "discard-pile",
    );
    expect(screen.getByTestId("player-trash-stack")).not.toBeNull();
  });

  it("renders OP18 and EB05 beside supplied art without publisher image requests", () => {
    const { container } = renderShell("op18-eb05-release");
    for (const name of [
      "Karoo",
      "Kung Fu Jugon",
      "Jewelry Bonney",
      "Luffy, Now's Your Chance",
      "Nami",
    ]) {
      expect(
        screen.getAllByRole("button", { name: new RegExp("^" + name + ",") }).length,
      ).toBeGreaterThan(0);
    }
    const images = Array.from(container.querySelectorAll("img"), (img) => img.src);
    expect(images.some((src) => src.includes("/one-piece/cards/OP04/OP04-011.webp"))).toBe(true);
    expect(images.some((src) => /onepiece-cardgame|optcgapi/.test(src))).toBe(false);
  });

  it("does not render private opponent hand titles", () => {
    renderShell();

    expect(screen.getAllByLabelText("Hidden card").length).toBeGreaterThan(0);
  });

  it("shows printed text while the hovered card loads and then its artwork", async () => {
    renderShell();

    const nami = screen.getAllByLabelText("Nami, character, player")[0];
    fireEvent.mouseOver(nami);

    const preview = screen.getByTestId("one-piece-hover-preview");
    expect(preview.textContent).toContain("Nami");
    expect(preview.textContent).toContain("[When Attacking]");
    expect(preview.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.tcg.online/public/one-piece/cards/OP04/OP04-011.webp?artwork-cors=1",
    );
    expect(preview.querySelector("img")?.getAttribute("alt")).toBe("Nami");
    fireEvent.load(preview.querySelector("img")!);
    expect(preview.textContent).toBe("");
    expect(screen.queryByTestId("one-piece-selection")).toBeNull();

    fireEvent.mouseOut(nami);

    await waitFor(() => {
      expect(screen.queryByTestId("one-piece-hover-preview")).toBeNull();
    });
  });

  it("renders the shared collapsible shell with participant actions in the sidebar", async () => {
    renderShell();

    expect(screen.getByTestId("one-piece-sidebar")).not.toBeNull();
    expect(screen.getByLabelText("Collapse sidebar")).not.toBeNull();
    expect(screen.getByTestId("event-log")).not.toBeNull();
    expect(screen.getByText("Loaded visual fixture: Main phase reference.")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Open your player actions" }));
    expect(screen.getByRole("menuitem", { name: "Settings" })).not.toBeNull();
    expect(screen.getByRole("menuitem", { name: "Report bug" })).not.toBeNull();

    // The three legacy menu items collapsed into one tabbed settings dialog.
    fireEvent.click(screen.getByRole("menuitem", { name: "Settings" }));
    const settingsDialog = within(screen.getByRole("dialog", { name: "Settings" }));
    expect(settingsDialog.getAllByRole("tab").map((tab) => tab.textContent)).toEqual([
      "Simulator",
      "Game",
      "Account",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Close settings" }));

    fireEvent.click(screen.getByLabelText("Collapse sidebar"));

    await waitFor(() => {
      expect(screen.queryByTestId("one-piece-sidebar")).toBeNull();
    });
    expect(screen.getByLabelText("Expand sidebar")).not.toBeNull();
  });

  it("opens a bug report from More with the current One Piece evidence context", () => {
    const fixture = getOnePieceVisualFixture("main-phase-reference");
    const board = buildOnePieceBoardFromFixture(fixture!);
    render(
      <OnePieceSimulatorProviders>
        <OnePieceSimulatorShell
          board={board}
          bugReportContext={{
            gameSlug: "one-piece",
            turn: board.table.status.turn,
            stateVersion: board.table.status.stateVersion,
            playerCount: 2,
          }}
        />
      </OnePieceSimulatorProviders>,
    );

    fireEvent.click(screen.getByRole("tab", { name: "More" }));
    fireEvent.click(screen.getByRole("button", { name: "Report a bug from this turn" }));
    expect(screen.getByRole("dialog", { name: "Report a One Piece bug" })).not.toBeNull();
  });

  it("keeps universal match actions in the shared dock", () => {
    const fixture = getOnePieceVisualFixture("main-phase-reference");
    const board = buildOnePieceBoardFromFixture(fixture!);
    const onAction = vi.fn();
    const passTurn = { type: "endTurn" as const, seat: "south" as const, label: "End turn" };
    const concede = {
      type: "concede" as const,
      seat: "south" as const,
      label: "Concede the game",
    };

    render(
      <OnePieceSimulatorProviders>
        <OnePieceSimulatorShell board={board} actions={[concede, passTurn]} onAction={onAction} />
      </OnePieceSimulatorProviders>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Pass turn" }));
    expect(onAction).toHaveBeenCalledWith(passTurn);
    expect(
      (
        screen.getByRole("button", {
          name: "No undoable move available",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Concede" }));
    const dialog = screen.getByRole("dialog", { name: "Concede match?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Concede" }));
    expect(onAction).toHaveBeenCalledWith(concede);
  });

  it("projects relevant setup history into categorized event log entries", () => {
    let state = createMatch(createSt01MirrorPracticeConfig({ firstPlayer: "south" }));
    for (const command of [
      { type: "chooseJoKenPo", seat: "south", choice: "rock" },
      { type: "chooseJoKenPo", seat: "north", choice: "scissors" },
      { type: "chooseFirstPlayer", seat: "south", firstPlayer: "south" },
    ] as const) {
      const result = applyCommand(state, command);
      expect(result.accepted, result.reason ?? "setup command rejected").toBe(true);
      state = result.state;
    }
    const board = buildOnePieceBoardFromState(
      state as Parameters<typeof buildOnePieceBoardFromState>[0],
      {
        id: "setup-history",
        label: "Setup history",
        description: "Setup history projection test.",
      },
    );

    expect(board.eventLog.length).toBeGreaterThan(5);
    expect(board.eventLog.some((entry) => entry.message.includes("Cards drawn"))).toBe(true);
    expect(board.eventLog.some((entry) => entry.tags.includes("move"))).toBe(true);
    expect(board.eventLog.some((entry) => entry.tags.includes("system"))).toBe(true);
  });

  it("keeps the board-only shell on narrow landscape widths", () => {
    Object.defineProperty(window, "innerWidth", {
      configurable: true,
      writable: true,
      value: 720,
    });

    renderShell();

    expect(screen.getByTestId("one-piece-tabletop-board")).not.toBeNull();
    expect(screen.queryByTestId("one-piece-sidebar")).toBeNull();
    expect(screen.queryByLabelText("Expand sidebar")).toBeNull();
  });

  it("projects fixture state into normalized board zones and counts", () => {
    const fixture = getOnePieceVisualFixture("main-phase-reference");
    expect(fixture).toBeDefined();

    const board = buildOnePieceBoardFromFixture(fixture!);
    const zone = (id: string) => board.table.zones.find((candidate) => candidate.id === id);

    expect(zone("player-hand")?.count).toBe(5);
    expect(zone("opponent-hand")?.count).toBe(5);
    expect(zone("player-hand")?.layoutHint).toBe("fan");
    expect(zone("player-characters")?.layoutHint).toBe("row");
    expect(zone("player-deck")?.layoutHint).toBe("stack");
    expect(zone("player-stage")?.entityIds.length).toBe(1);
    expect(zone("opponent-stage")?.entityIds.length).toBe(0);
    expect(
      board.entities.find((entity) => entity.id === zone("player-trash")?.entityIds[0])
        ?.dataAttributes?.["data-card-printing-id"],
    ).toBe("OP04-016");
    expect(
      board.entities.find((entity) => entity.id === zone("opponent-trash")?.entityIds[0])
        ?.dataAttributes?.["data-card-printing-id"],
    ).toBe("OP04-074");
    expect(zone("player-don-area")?.count).toBe(2);
    expect(zone("opponent-don-deck")?.count).toBe(8);
    expect(board.donTokens.player.map((token) => token.value).join("/")).toBe("1/1/7");
    expect(
      board.donTokens.player.reduce((total, token) => total + Number(token.value), 0) +
        board.entities.filter(
          (entity) => entity.ownerId === "player" && entity.states.includes("attached"),
        ).length,
    ).toBe(10);
    expect(
      board.donTokens.opponent.reduce((total, token) => total + Number(token.value), 0) +
        board.entities.filter(
          (entity) => entity.ownerId === "opponent" && entity.states.includes("attached"),
        ).length,
    ).toBe(10);

    const zoro = board.entities.find(
      (entity) => entity.dataAttributes?.["data-card-printing-id"] === "OP04-015",
    );
    expect(zoro?.imageUrl).toBe("https://cdn.tcg.online/public/one-piece/cards/OP04/OP04-015.webp");
  });

  it("offers direct targets only for public cards with a visible face on the mat", () => {
    const board = buildOnePieceBoardFromFixture(getOnePieceVisualFixture("main-phase-reference")!);
    const entities = new Map(board.entities.map((entity) => [entity.id, entity]));
    const ids = (id: string) => board.table.zones.find((zone) => zone.id === id)!.entityIds;
    const disclosed = [...ids("player-deck"), ...ids("player-life")];
    expect(disclosed).toHaveLength(2);
    for (const id of disclosed) {
      entities.set(id, { ...entities.get(id)!, face: "public" });
    }
    const visible = visibleBoardCardIds(board.table, entities);
    for (const zone of ["player-hand", "player-characters", "player-trash", "opponent-leader"]) {
      expect(ids(zone).length).toBeGreaterThan(0);
      for (const id of ids(zone)) expect(visible.has(id)).toBe(true);
    }
    for (const id of [...disclosed, ...ids("opponent-hand"), ...ids("player-don-area")]) {
      expect(visible.has(id)).toBe(false);
    }
  });

  it("projects the default board as a fresh One Piece game setup", () => {
    const board = buildDefaultOnePieceBoard();
    const zone = (id: string) => board.table.zones.find((candidate) => candidate.id === id);
    const playerLeader = board.entities.find(
      (entity) => entity.id === zone("player-leader")?.entityIds[0],
    );

    expect(board.table.status.phase).toBe("Setup");
    expect(zone("player-stage")?.count).toBe(0);
    expect(zone("player-trash")?.count).toBe(0);
    expect(zone("player-characters")?.count).toBe(0);
    expect(zone("player-hand")?.count).toBe(5);
    expect(zone("player-life")?.count).toBe(0);
    expect(zone("player-deck")?.count).toBe(45);
    expect(zone("player-don-area")?.count).toBe(0);
    expect(zone("player-don-deck")?.count).toBe(10);
    expect(playerLeader?.face).toBe("public");
    expect(playerLeader?.states).toContain("ready");
    expect(playerLeader?.states).not.toContain("attached");
    expect(playerLeader?.imageUrl).toBe(
      "https://cdn.tcg.online/public/one-piece/cards/ST01/ST01-001.webp",
    );
    expect(board.donTokens.player.map((token) => token.value).join("/")).toBe("0/0/10");
  });

  it("shows a mulligan modal with accept and deny actions during setup", () => {
    const board = buildDefaultOnePieceBoard();
    const onAction = vi.fn();
    const takeMulligan = {
      type: "mulligan" as const,
      seat: "south" as const,
      label: "Take a mulligan",
    };
    const keepHand = {
      type: "keepHand" as const,
      seat: "south" as const,
      label: "Keep opening hand",
    };

    render(
      <OnePieceSimulatorProviders>
        <OnePieceSimulatorShell
          board={board}
          actions={[takeMulligan, keepHand]}
          onAction={onAction}
        />
      </OnePieceSimulatorProviders>,
    );

    expect(screen.getByRole("dialog", { name: "Opening Hand" })).not.toBeNull();
    expect(screen.getByText("First to play")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Take Mulligan" }));
    expect(onAction).toHaveBeenCalledWith(takeMulligan);

    fireEvent.click(screen.getByRole("button", { name: "Keep Hand" }));
    expect(onAction).toHaveBeenCalledWith(keepHand);
  });

  it("shows a Jo Ken Po modal with hidden opponent choice during setup", () => {
    const board = buildDefaultOnePieceBoard();
    const onAction = vi.fn();
    const rock = {
      type: "chooseJoKenPo" as const,
      seat: "south" as const,
      label: "Choose rock",
      options: [{ id: "rock", label: "rock", value: "rock" }],
    };
    const paper = {
      type: "chooseJoKenPo" as const,
      seat: "south" as const,
      label: "Choose paper",
      options: [{ id: "paper", label: "paper", value: "paper" }],
    };
    const scissors = {
      type: "chooseJoKenPo" as const,
      seat: "south" as const,
      label: "Choose scissors",
      options: [{ id: "scissors", label: "scissors", value: "scissors" }],
    };

    render(
      <OnePieceSimulatorProviders>
        <OnePieceSimulatorShell
          board={board}
          actions={[rock, paper, scissors]}
          onAction={onAction}
        />
      </OnePieceSimulatorProviders>,
    );

    expect(screen.getByRole("dialog", { name: "Jo Ken Po" })).not.toBeNull();
    expect(screen.getByText("30s remaining")).not.toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Paper" }));
    expect(onAction).toHaveBeenCalledWith(paper);
  });

  it("dispatches Jo Ken Po timeout at most once per modal round", () => {
    vi.useFakeTimers();
    const board = buildDefaultOnePieceBoard();
    const onJoKenPoTimeout = vi.fn();
    const actions = [
      {
        type: "chooseJoKenPo" as const,
        seat: "south" as const,
        label: "Choose rock",
        options: [{ id: "rock", label: "rock", value: "rock" }],
      },
    ];

    try {
      const { rerender } = render(
        <OnePieceSimulatorProviders>
          <OnePieceSimulatorShell
            board={board}
            actions={actions}
            onJoKenPoTimeout={onJoKenPoTimeout}
          />
        </OnePieceSimulatorProviders>,
      );

      act(() => {
        vi.advanceTimersByTime(31_000);
      });
      rerender(
        <OnePieceSimulatorProviders>
          <OnePieceSimulatorShell
            board={board}
            actions={actions}
            onJoKenPoTimeout={onJoKenPoTimeout}
          />
        </OnePieceSimulatorProviders>,
      );

      expect(onJoKenPoTimeout).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("resets the Jo Ken Po timer when a drawn round exposes a new state version", () => {
    vi.useFakeTimers();
    const board = buildDefaultOnePieceBoard();
    const onJoKenPoTimeout = vi.fn();
    const actions = [
      {
        type: "chooseJoKenPo" as const,
        seat: "south" as const,
        label: "Choose rock",
        options: [{ id: "rock", label: "rock", value: "rock" }],
      },
    ];

    try {
      const { rerender } = render(
        <OnePieceSimulatorProviders>
          <OnePieceSimulatorShell
            board={board}
            actions={actions}
            onJoKenPoTimeout={onJoKenPoTimeout}
          />
        </OnePieceSimulatorProviders>,
      );

      act(() => {
        vi.advanceTimersByTime(29_000);
      });

      rerender(
        <OnePieceSimulatorProviders>
          <OnePieceSimulatorShell
            board={{
              ...board,
              table: {
                ...board.table,
                status: {
                  ...board.table.status,
                  stateVersion: board.table.status.stateVersion + 1,
                },
              },
            }}
            actions={actions}
            onJoKenPoTimeout={onJoKenPoTimeout}
          />
        </OnePieceSimulatorProviders>,
      );

      expect(screen.getByText("30s remaining")).not.toBeNull();
      act(() => {
        vi.advanceTimersByTime(1_000);
      });
      expect(screen.getByText("29s remaining")).not.toBeNull();
      expect(onJoKenPoTimeout).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  it("shows a first-player choice modal after winning Jo Ken Po", () => {
    const board = buildDefaultOnePieceBoard();
    const onAction = vi.fn();
    const takeFirst = {
      type: "chooseFirstPlayer" as const,
      seat: "south" as const,
      label: "Take the first turn",
      targetIds: ["south"],
    };
    const letBotStart = {
      type: "chooseFirstPlayer" as const,
      seat: "south" as const,
      label: "Let Practice Bot take the first turn",
      targetIds: ["north"],
    };

    render(
      <OnePieceSimulatorProviders>
        <OnePieceSimulatorShell
          board={board}
          actions={[takeFirst, letBotStart]}
          onAction={onAction}
        />
      </OnePieceSimulatorProviders>,
    );

    expect(screen.getByRole("dialog", { name: "Choose First Turn" })).not.toBeNull();

    fireEvent.click(
      screen.getAllByRole("button", { name: "Let Practice Bot take the first turn" }).at(-1)!,
    );
    expect(onAction).toHaveBeenCalledWith(letBotStart);
  });

  it("redacts private opponent fixture cards before rendering data", () => {
    const fixture = getOnePieceVisualFixture("privacy-hidden-zones");
    expect(fixture).toBeDefined();

    const board = buildOnePieceBoardFromFixture(fixture!);
    const renderedText = board.entities
      .map((entity) => [entity.title, entity.subtitle, ...entity.traits].join(" "))
      .join(" ");
    const opponentHidden = board.entities.filter(
      (entity) => entity.ownerId === "opponent" && entity.face === "hidden",
    );

    expect(renderedText).not.toContain("Kaido");
    expect(renderedText).not.toContain("Dragon Twister");
    expect(opponentHidden.length).toBeGreaterThan(0);
    expect(opponentHidden.every((entity) => entity.stats.length === 0)).toBe(true);
    expect(opponentHidden.every((entity) => entity.imageUrl === undefined)).toBe(true);
    expect(
      board.entities.some((entity) => entity.title === "Nami" && entity.ownerId === "player"),
    ).toBe(true);
  });
});

function renderOnePieceRoutes(initialEntry: string) {
  return render(
    <OnePieceSimulatorProviders>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/one-piece/simulator" element={<OnePiecePracticePage />} />
          <Route path="/one-piece/simulator/tests" element={<OnePieceFixtureIndexPage />} />
          <Route path="/one-piece/simulator/tests/:fixtureId" element={<OnePieceFixturePage />} />
        </Routes>
      </MemoryRouter>
    </OnePieceSimulatorProviders>,
  );
}

function renderShell(id: OnePieceVisualFixtureId = "main-phase-reference") {
  const fixture = getOnePieceVisualFixture(id);
  const board = buildOnePieceBoardFromFixture(fixture!);
  return render(
    <OnePieceSimulatorProviders>
      <OnePieceSimulatorShell board={board} />
    </OnePieceSimulatorProviders>,
  );
}
