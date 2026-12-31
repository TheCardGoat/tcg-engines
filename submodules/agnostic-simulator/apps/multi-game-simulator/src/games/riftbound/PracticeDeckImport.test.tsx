import { MantineProvider } from "@mantine/core";
import { createColorSchemeStorage } from "../../simulator/settings/color-scheme-storage";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import type { RiftboundTabletopProps } from "./RiftboundTabletop";
import { RiftboundAutomatedPracticePage } from "./AutomatedPractice.page";
import { RiftboundBotMatchPage } from "./BotMatch.page";
import { DEFAULT_PRACTICE_DECKS, selectedPracticeDeck } from "./practice-decks";

import { RIFTBOUND_DEMO_DECK } from "./practice";
import { importedPracticeDeck, readPracticeDeck, practiceDeckTemplate } from "./deck-import";
import { savePracticeDeck, SAVED_PRACTICE_DECKS_KEY } from "./saved-practice-decks";

function initialLegend(human: boolean) {
  return human
    ? selectedPracticeDeck(DEFAULT_PRACTICE_DECKS[0]).deck.legend
    : RIFTBOUND_DEMO_DECK.legend;
}
const existing = selectedPracticeDeck("manila-evelynn").deck;
const firstDeck = selectedPracticeDeck("manila-kennen").deck;
const secondDeck = selectedPracticeDeck("manila-riven").deck;
const importedLegends = `p1:${firstDeck.legend},p2:${secondDeck.legend}`;

vi.mock("./RiftboundTabletop", () => ({
  RiftboundTabletop: (props: RiftboundTabletopProps) => (
    <>
      <div data-testid="legends">
        {Object.values(props.state.cards)
          .filter((card) => card.zone === "legend")
          .map((card) => `${card.ownerId}:${card.cardId}`)
          .join(",")}
      </div>
      {props.sidebarExtra}
    </>
  ),
}));
// These tests own deck persistence. Opening rules and hand presentation have separate coverage.
vi.mock("./RiftboundPracticePreparation", async () => {
  const { useEffect } = await import("react");
  type Props = Parameters<
    typeof import("./RiftboundPracticePreparation").RiftboundPracticePreparation
  >[0];
  return {
    RiftboundPracticePreparation: ({ series, onPrepare }: Props) => {
      useEffect(() => {
        if (series.phase === "prepareGame" && !series.firstPlayer)
          onPrepare({ type: "chooseFirstPlayer", player: "p1" });
        else onPrepare({ type: "confirmPreparation" });
      }, [series]);
      return null;
    },
  };
});

vi.mock("./RiftboundMatchOpening", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./RiftboundMatchOpening")>();
  return {
    ...actual,
    useRiftboundOpening: ({ board }: Parameters<typeof actual.useRiftboundOpening>[0]) => ({
      board,
      selection: undefined,
      overlay: null,
      stage: undefined,
      botReady: false,
    }),
  };
});

const storageDescriptor = Object.getOwnPropertyDescriptor(window, "localStorage");
const storedValues = new Map<string, string>();
beforeAll(() =>
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storedValues.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storedValues.set(key, value);
      },
      removeItem: (key: string) => {
        storedValues.delete(key);
      },
    },
  }),
);
afterAll(() => {
  if (storageDescriptor) Object.defineProperty(window, "localStorage", storageDescriptor);
  else Reflect.deleteProperty(window, "localStorage");
});
const fontsDescriptor = Object.getOwnPropertyDescriptor(document, "fonts");
beforeAll(() =>
  Object.defineProperty(document, "fonts", { configurable: true, value: new EventTarget() }),
);
afterAll(() => {
  if (fontsDescriptor) Object.defineProperty(document, "fonts", fontsDescriptor);
  else Reflect.deleteProperty(document, "fonts");
});
beforeEach(() => window.localStorage.removeItem(SAVED_PRACTICE_DECKS_KEY));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.localStorage.removeItem(SAVED_PRACTICE_DECKS_KEY);
});
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it.each([true, false])(
  "preserves a selected deck when storage is revoked and refreshes after access returns (human=%s)",
  (human) => {
    const saved = savePracticeDeck({
      kind: "custom",
      label: "Selected deck",
      deck: firstDeck,
    });
    const original = storedValues.get(SAVED_PRACTICE_DECKS_KEY);
    render(
      <MantineProvider env="test" colorSchemeManager={createColorSchemeStorage()}>
        {human ? <RiftboundAutomatedPracticePage /> : <RiftboundBotMatchPage />}
      </MantineProvider>,
    );
    fireEvent.click(screen.getByText("Decks and new game", { selector: "summary" }));
    const label = human ? "Your deck" : "Bot 1 deck";
    fireEvent.change(screen.getByLabelText(label), { target: { value: saved.savedId } });
    const active = screen.getByTestId("legends").textContent;
    const descriptor = Object.getOwnPropertyDescriptor(window, "localStorage");
    if (!descriptor) throw new Error("Expected storage descriptor");
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Access revoked", "SecurityError");
      },
    });
    try {
      fireEvent(window, new StorageEvent("storage", { key: SAVED_PRACTICE_DECKS_KEY }));
      expect(screen.getByText(/local deck library could not be read/)).toBeTruthy();
      expect(screen.getByTestId("legends").textContent).toBe(active);
      expect(screen.getByDisplayValue("Saved · Selected deck")).toBe(screen.getByLabelText(label));
      click("Start new game");
      expect(screen.getByTestId("legends").textContent).toContain(`p1:${firstDeck.legend}`);
      expect(storedValues.get(SAVED_PRACTICE_DECKS_KEY)).toBe(original);
    } finally {
      Object.defineProperty(window, "localStorage", descriptor);
    }
    savePracticeDeck({ kind: "custom", label: "Other tab deck", deck: secondDeck });
    fireEvent(window, new StorageEvent("storage", { key: SAVED_PRACTICE_DECKS_KEY }));
    expect(screen.queryByText(/local deck library could not be read/)).toBeNull();
    expect(
      within(screen.getByLabelText(label)).getByRole("option", { name: "Saved · Other tab deck" }),
    ).toBeTruthy();
    expect(screen.getByTestId("legends").textContent).toContain(`p1:${firstDeck.legend}`);
    const library = JSON.parse(storedValues.get(SAVED_PRACTICE_DECKS_KEY)!);
    expect(library.decks[0]).toEqual(saved);
    expect(library.decks).toHaveLength(2);
  },
);

it.each([true, false])(
  "imports both seats without altering the active game (human=%s)",
  (human) => {
    render(
      <MantineProvider env="test" colorSchemeManager={createColorSchemeStorage()}>
        {human ? <RiftboundAutomatedPracticePage /> : <RiftboundBotMatchPage />}
      </MantineProvider>,
    );
    fireEvent.click(screen.getByText("Decks and new game", { selector: "summary" }));
    const labels = human ? ["your deck", "bot deck"] : ["bot 1 deck", "bot 2 deck"];
    for (const [index, label] of labels.entries()) {
      click(`Import ${label}`);
      fireEvent.change(screen.getByLabelText("Deck list"), {
        target: {
          value: practiceDeckTemplate(index === 0 ? firstDeck : secondDeck).replace(
            "My practice deck",
            `My list ${index + 1}`,
          ),
        },
      });
      click("Read deck");
      expect(screen.getByText(/Valid deck:/)).toBeTruthy();
      click("Use imported deck");
    }
    expect(screen.getByTestId("legends").textContent).toContain(`p1:${initialLegend(human)}`);
    click("Start new game");
    expect(screen.getByTestId("legends").textContent).toBe(importedLegends);
    // Editing or canceling a second import must not replace the accepted selection.
    click(`Import ${labels[0]}`);
    click("Use current deck as template");
    click("Read deck");
    fireEvent.change(screen.getByLabelText("Deck list"), {
      target: { value: "[Main Deck]\n1 Missing card" },
    });
    expect(screen.getByRole("button", { name: "Use imported deck" }).hasAttribute("disabled")).toBe(
      true,
    );
    click("Read deck");
    expect(within(screen.getByRole("alert")).getByText(/unknown card/)).toBeTruthy();
    click("Cancel");
    click("Start new game");
    expect(screen.getByTestId("legends").textContent).toBe(importedLegends);
    // Unmount all component state, then open the other mode and reuse the saved library.
    cleanup();
    render(
      <MantineProvider env="test" colorSchemeManager={createColorSchemeStorage()}>
        {human ? <RiftboundBotMatchPage /> : <RiftboundAutomatedPracticePage />}
      </MantineProvider>,
    );
    fireEvent.click(screen.getByText("Decks and new game", { selector: "summary" }));
    for (const [index, label] of (human
      ? ["Bot 1 deck", "Bot 2 deck"]
      : ["Your deck", "Bot deck"]
    ).entries()) {
      const select = screen.getByLabelText(label);
      const savedId = within(select)
        .getByRole("option", { name: `Saved · My list ${index + 1}` })
        .getAttribute("value");
      fireEvent.change(select, { target: { value: savedId } });
    }
    click("Start new game");
    expect(screen.getByTestId("legends").textContent).toBe(importedLegends);
  },
);

it.each([true, false])(
  "preserves saved decks and recovers after a failed save (human=%s)",
  (human) => {
    savePracticeDeck({ kind: "custom", label: "Existing deck", deck: existing });
    const original = window.localStorage.getItem(SAVED_PRACTICE_DECKS_KEY);
    render(
      <MantineProvider env="test" colorSchemeManager={createColorSchemeStorage()}>
        {human ? <RiftboundAutomatedPracticePage /> : <RiftboundBotMatchPage />}
      </MantineProvider>,
    );
    const failure = vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new DOMException("Quota exceeded", "QuotaExceededError");
    });
    fireEvent.click(screen.getByText("Decks and new game", { selector: "summary" }));
    const importLabel = human ? "Import your deck" : "Import bot 1 deck";
    click(importLabel);
    fireEvent.change(screen.getByLabelText("Deck list"), {
      target: { value: practiceDeckTemplate(firstDeck) },
    });
    click("Read deck");
    click("Use imported deck");
    expect(screen.getByText(/could not be saved locally/)).toBeTruthy();
    expect(window.localStorage.getItem(SAVED_PRACTICE_DECKS_KEY)).toBe(original);
    expect(screen.getByTestId("legends").textContent).toContain(`p1:${initialLegend(human)}`);
    click("Start new game");
    expect(screen.getByTestId("legends").textContent).toContain(`p1:${firstDeck.legend}`);
    failure.mockRestore();
    click(importLabel);
    click("Use current deck as template");
    click("Read deck");
    click("Use imported deck");
    expect(screen.queryByText(/could not be saved locally/)).toBeNull();
    const library = JSON.parse(window.localStorage.getItem(SAVED_PRACTICE_DECKS_KEY)!);
    expect(library.decks).toHaveLength(2);
    expect(library.decks[0]).toEqual(JSON.parse(original!).decks[0]);
    const parsed = readPracticeDeck(practiceDeckTemplate(firstDeck));
    expect(library.decks[1].deck).toEqual(
      importedPracticeDeck(parsed.document, firstDeck.champion),
    );
  },
);

it.each([true, false])(
  "loads and imports for this session when the storage getter is denied (human=%s)",
  (human) => {
    savePracticeDeck({ kind: "custom", label: "Existing deck", deck: existing });
    const original = storedValues.get(SAVED_PRACTICE_DECKS_KEY);
    const descriptor = Object.getOwnPropertyDescriptor(window, "localStorage");
    if (!descriptor) throw new Error("Expected test storage descriptor");
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Access denied", "SecurityError");
      },
    });
    try {
      render(
        <MantineProvider env="test" colorSchemeManager={createColorSchemeStorage()}>
          {human ? <RiftboundAutomatedPracticePage /> : <RiftboundBotMatchPage />}
        </MantineProvider>,
      );
      fireEvent.click(screen.getByText("Decks and new game", { selector: "summary" }));
      expect(screen.getByText(/local deck library could not be read/)).toBeTruthy();
      click(human ? "Import your deck" : "Import bot 1 deck");
      fireEvent.change(screen.getByLabelText("Deck list"), {
        target: { value: practiceDeckTemplate(firstDeck) },
      });
      click("Read deck");
      click("Use imported deck");
      expect(screen.getByText(/could not be saved locally/)).toBeTruthy();
      expect(screen.getByTestId("legends").textContent).toContain(`p1:${initialLegend(human)}`);
      click("Start new game");
      expect(screen.getByTestId("legends").textContent).toContain(`p1:${firstDeck.legend}`);
      expect(storedValues.get(SAVED_PRACTICE_DECKS_KEY)).toBe(original);
    } finally {
      Object.defineProperty(window, "localStorage", descriptor);
    }
    // Recovery reuses the selected session deck and preserves the old library entry.
    click(human ? "Import your deck" : "Import bot 1 deck");
    click("Use current deck as template");
    click("Read deck");
    click("Use imported deck");
    expect(screen.queryByText(/could not be saved locally/)).toBeNull();
    const library = JSON.parse(window.localStorage.getItem(SAVED_PRACTICE_DECKS_KEY)!);
    expect(library.decks).toHaveLength(2);
    expect(library.decks[0]).toEqual(JSON.parse(original!).decks[0]);
  },
);
