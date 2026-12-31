import { MantineProvider } from "@mantine/core";
import { act, fireEvent, screen } from "@testing-library/react";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { beforeAll, afterAll, expect, it, vi } from "vitest";
import { prepareDuel, seedPractice } from "./automated-practice.test-helpers";
import { RiftboundAutomatedPracticePage } from "./AutomatedPractice.page";
import { RiftboundBotMatchPage } from "./BotMatch.page";
import { selectedPracticeDeck } from "./practice-decks";
import { savePracticeDeck, SAVED_PRACTICE_DECKS_KEY } from "./saved-practice-decks";

// Node's experimental global storage is absent in this runner. Supply browser
// storage explicitly, as in the import/persistence component tests.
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

it.each(
  [
    { name: "bot versus bot", Page: RiftboundBotMatchPage },
    { name: "human versus bot", Page: RiftboundAutomatedPracticePage },
  ].flatMap((mode) => ["empty", "saved", "corrupt"].map((library) => ({ ...mode, library }))),
)(
  "hydrates $name with $library library without replacing server markup",
  async ({ Page, library }) => {
    const storage = window.localStorage;
    const original = storage.getItem(SAVED_PRACTICE_DECKS_KEY);
    storage.removeItem(SAVED_PRACTICE_DECKS_KEY);
    if (library === "saved")
      savePracticeDeck(
        {
          kind: "custom",
          label: "Hydration test Akali",
          deck: selectedPracticeDeck("manila-akali").deck,
        },
        storage,
      );
    if (library === "corrupt") storage.setItem(SAVED_PRACTICE_DECKS_KEY, "{unreadable-library");
    const stored = storage.getItem(SAVED_PRACTICE_DECKS_KEY);
    const view = (
      <MantineProvider env="test">
        <Page />
      </MantineProvider>
    );
    let html: string;
    vi.stubGlobal("window", undefined);
    vi.stubGlobal("document", undefined);
    try {
      html = renderToString(view);
    } finally {
      vi.unstubAllGlobals();
    }
    const container = document.createElement("div");
    container.innerHTML = html;
    document.body.append(container);
    const errors: string[] = [];
    let root: ReturnType<typeof hydrateRoot> | undefined;
    if (Page === RiftboundAutomatedPracticePage) {
      vi.useFakeTimers();
      seedPractice();
    }
    try {
      await act(async () => {
        root = hydrateRoot(container, view, {
          onRecoverableError: (error) => errors.push(String(error)),
        });
      });
      expect(errors).toEqual([]);
      if (Page === RiftboundAutomatedPracticePage) {
        await prepareDuel();
        fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
      }
      if (library === "saved") {
        const savedOptions = [...document.querySelectorAll("option")].filter(
          (option) => option.textContent === "Saved · Hydration test Akali",
        );
        expect(savedOptions).toHaveLength(2);
        expect(savedOptions.every((option) => !option.disabled)).toBe(true);
      }
      expect(document.body.textContent).toContain("Action 0");
      if (library === "corrupt") expect(document.body.textContent).toContain("could not be read");
      expect(storage.getItem(SAVED_PRACTICE_DECKS_KEY)).toBe(stored);
      expect(errors).toEqual([]);
      expect(document.querySelector(".riftbound-card-flight-layer")).not.toBeNull();
      expect(document.querySelectorAll(".riftbound-rune-flights")).toHaveLength(2);
    } finally {
      await act(async () => root?.unmount());
      container.remove();
      vi.restoreAllMocks();
      vi.useRealTimers();
      if (original === null) storage.removeItem(SAVED_PRACTICE_DECKS_KEY);
      else storage.setItem(SAVED_PRACTICE_DECKS_KEY, original);
    }
  },
);
