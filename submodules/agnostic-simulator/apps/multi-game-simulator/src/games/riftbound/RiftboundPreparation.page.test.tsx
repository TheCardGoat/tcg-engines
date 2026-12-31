// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MantineProvider } from "@mantine/core";
import { MatchSessionSchema } from "@tcg/game-page-contract";
import { riftboundCatalog } from "@tcg/riftbound-cards";
import { createRiftboundStandardPregame } from "@tcg/riftbound-server-adapter/standard-preparation";
import {
  standardPoolSchema,
  standardSelectionSchema,
} from "@tcg/riftbound-server-adapter/standard-preparation-contract";
import {
  automatedRiftboundTestDeckEntries,
  testAkaliDeck,
} from "@tcg/riftbound-server-adapter/testing";
import { RiftboundPreparationPage } from "./RiftboundPreparation.page";
const submit = vi.hoisted(() => vi.fn(async () => ({ status: "accepted" })));
vi.mock("../../simulator/MatchSessionProvider", () => ({
  useMatchSession: () => ({ submitPreparation: submit, error: null }),
}));
afterEach(() => {
  cleanup();
  submit.mockClear();
});
const deck = testAkaliDeck;
const adapter = createRiftboundStandardPregame(riftboundCatalog);
const pool = adapter.createPool({
  formatId: "standard",
  declarations: { chosenChampionId: deck.champion },
  mainDeck: automatedRiftboundTestDeckEntries(deck).map((entry) => ({
    cardId: entry.cardId,
    quantity: entry.qty,
    sectionId: entry.sectionId,
  })),
  inventory: [],
});
const selection = adapter.createDefaultSelection(pool);
function session(locked = false) {
  const value = MatchSessionSchema.parse({
    schemaVersion: 2,
    revision: 1,
    phase: "preparation",
    gameId: "g1",
    match: {
      matchId: "m1",
      gameType: "riftbound",
      format: "best_of_3",
      matchType: "casual",
      status: "waiting",
      participants: [],
      gameIds: ["g1"],
    },
    viewer: {
      role: "player",
      actorId: "p1",
      seat: 1,
      userId: "u1",
      permissions: {
        act: true,
        chat: true,
        propose: false,
        useManualControls: false,
        concede: true,
        spectate: false,
        viewReplay: true,
        downloadReplay: true,
        forkReplay: false,
      },
    },
    preparation: {
      object: "game_pregame",
      phase: locked ? "choosing-first-player" : "selecting",
      phaseToken: "phase",
      serverTime: new Date().toISOString(),
      deadlineAt: new Date(Date.now() + 180000).toISOString(),
      selectionOutcome: "pending",
      kind: "riftbound-standard",
      matchId: "m1",
      gameId: "g1",
      status: "waiting",
      playerId: "p1",
      turnOrder: { stage: "choosing", chooserId: "p1" },
      pool,
      selection,
      player: { playerId: "p1", label: "You" },
      opponent: { playerId: "p2", label: "Opponent" },
      locked,
      opponentReady: locked,
    },
  });
  if (value.phase !== "preparation") throw new Error("Invalid fixture");
  return value;
}
it("keeps game-one cards fixed and confirms the selected battlefield", async () => {
  render(
    <MantineProvider>
      <RiftboundPreparationPage session={session()} />
    </MantineProvider>,
  );
  expect(
    screen
      .getAllByRole("button", { name: /^Move .* to sideboard$/ })
      .every((button) => button.hasAttribute("disabled")),
  ).toBe(true);
  fireEvent.change(screen.getByLabelText("Battlefield"), {
    target: { value: deck.battlefields[1] },
  });
  fireEvent.click(screen.getByRole("button", { name: "Confirm deck" }));
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith({
      type: "confirm_preparation",
      selection: expect.objectContaining({ battlefield: deck.battlefields[1] }),
    }),
  );
});
it("offers first-player choice only after locked selections", async () => {
  render(
    <MantineProvider>
      <RiftboundPreparationPage session={session(true)} />
    </MantineProvider>,
  );
  expect(screen.getByRole("button", { name: "Confirm deck" }).hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Play second" }));
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith({
      type: "choose_preparation_first_player",
      firstPlayerId: "p2",
    }),
  );
});

it("allows manual Standard exchanges but blocks confirmation until the deck is valid", async () => {
  const view = session();
  const registered = adapter.createPool({
    formatId: "standard",
    declarations: { chosenChampionId: deck.champion },
    mainDeck: [
      ...automatedRiftboundTestDeckEntries(deck).map((entry) => ({
        cardId: entry.cardId,
        quantity: entry.qty,
        sectionId: entry.sectionId,
      })),
      {
        cardId: deck.main.find((id) => deck.main.filter((other) => other === id).length === 1)!,
        quantity: 1,
        sectionId: "side",
      },
    ],
    inventory: [],
  });
  const later = adapter.nextGamePool!(registered, adapter.createDefaultSelection(registered), {
    drawn: false,
  });
  view.preparation.pool = standardPoolSchema.parse(later);
  view.preparation.selection = standardSelectionSchema.parse(adapter.createDefaultSelection(later));
  render(
    <MantineProvider>
      <RiftboundPreparationPage session={view} />
    </MantineProvider>,
  );
  fireEvent.click(screen.getAllByRole("button", { name: /^Move .* to sideboard$/ })[0]!);
  expect(screen.getByRole("button", { name: "Confirm deck" }).hasAttribute("disabled")).toBe(true);
  expect(screen.getByText("Deck incomplete")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: /^Move .* to main deck$/ })[0]!);
  expect(screen.getByRole("button", { name: "Confirm deck" }).hasAttribute("disabled")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Confirm deck" }));
  await waitFor(() =>
    expect(submit).toHaveBeenCalledWith({
      type: "confirm_preparation",
      selection: expect.any(Object),
    }),
  );
});

it("keeps best-of-one battlefields fixed while allowing card changes", () => {
  const view = session();
  const bo1 = adapter.createPool(
    {
      formatId: "standard",
      declarations: { chosenChampionId: deck.champion },
      mainDeck: automatedRiftboundTestDeckEntries(deck).map((entry) => ({
        cardId: entry.cardId,
        quantity: entry.qty,
        sectionId: entry.sectionId,
      })),
      inventory: [],
    },
    { matchFormat: "best_of_1" },
  );
  view.preparation.pool = standardPoolSchema.parse(bo1);
  view.preparation.selection = standardSelectionSchema.parse(adapter.createDefaultSelection(bo1));
  render(
    <MantineProvider>
      <RiftboundPreparationPage session={view} />
    </MantineProvider>,
  );
  expect(screen.getByLabelText("Battlefield").hasAttribute("disabled")).toBe(true);
  expect(
    screen.getAllByRole("button", { name: /^Move .* to sideboard$/ })[0]!.hasAttribute("disabled"),
  ).toBe(false);
});
