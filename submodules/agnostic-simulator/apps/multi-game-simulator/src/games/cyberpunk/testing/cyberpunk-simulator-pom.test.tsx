import { describe, expect, test, vi } from "vite-plus/test";

vi.mock("../animation", async () => {
  const actual = await vi.importActual<typeof import("../animation")>("../animation");
  return { ...actual, SoundPlayer: () => null };
});

import {
  createTestingLibraryCyberpunkSimulatorPom,
  renderCyberpunkSimulatorScenario,
} from "./render-cyberpunk-simulator";

describe("CyberpunkSimulatorPom jsdom driver", () => {
  test("renders shared animation anchors on real board zones and visible cards", async () => {
    const view = renderCyberpunkSimulatorScenario({ scenarioId: "gameStart" });
    try {
      const pom = createTestingLibraryCyberpunkSimulatorPom(view.container);

      await pom.waitForReady();

      const zones = [
        "p-deck",
        "p-hand",
        "p-field",
        "p-trash",
        "p-legendArea",
        "opp-legendArea",
        "p-gigArea",
        "opp-gigArea",
      ] as const;
      for (const zoneId of zones) {
        expect(
          view.container.querySelector(`[data-zone-id="${zoneId}"]`),
          `expected zone ${zoneId} to be rendered`,
        ).not.toBeNull();
      }
      expect(
        view.container.querySelector('[data-zone-id="p-hand"] [data-entity-id]'),
      ).not.toBeNull();
      expect(
        view.container.querySelector('[data-testid="card"][data-face="hidden"][data-entity-id]'),
      ).not.toBeNull();
      expect(
        view.container.querySelector(
          '[data-zone-id="p-legendArea"] [data-testid="legend-slot"][data-occupied="true"] [data-sim-entity-id]',
        ),
        "expected occupied legend slots to register animation entities",
      ).not.toBeNull();
      const presentation = view.container.querySelector("[data-cyberpunk-input-ready]");
      expect(presentation).not.toBeNull();
      expect(presentation?.hasAttribute("inert")).toBe(false);
    } finally {
      view.unmount();
    }
  });

  test.each(["desktop", "mobile"] as const)(
    "replaces the %s seat without retaining units or the previous hand",
    async (layout) => {
      const view = renderCyberpunkSimulatorScenario({
        scenarioId: "progLiveWithTheAftermathRetail",
        layout,
      });
      const pom = createTestingLibraryCyberpunkSimulatorPom(view.container);
      const units = () => view.container.querySelectorAll('[data-testid="field-unit"]');
      const knownCards = () =>
        view.container.querySelectorAll('[data-testid="hand-card"][data-definition-id]');

      // Inspect every render during the handoff. Exit animations can keep an old
      // card selectable for one frame even when the settled board looks correct.
      let maxUnits = 0;
      let staleHand = false;
      const observer = new MutationObserver(() => {
        maxUnits = Math.max(maxUnits, units().length);
        if (view.container.querySelector('[data-testid="hand-card"][data-face-down="true"]')) {
          staleHand ||= knownCards().length > 0;
        }
      });
      try {
        await pom.harness.waitForReady();
        expect(units()).toHaveLength(2);
        expect(knownCards()).toHaveLength(1);
        observer.observe(view.container, { childList: true, subtree: true, attributes: true });
        await pom.harness.setHumanSide("opponent");
        expect(
          view.container.querySelectorAll('[data-testid="hand-card"][data-face-down="true"]'),
        ).toHaveLength(1);
        expect(knownCards()).toHaveLength(0);
        expect(units()).toHaveLength(2);
        expect({ maxUnits, staleHand }).toEqual({ maxUnits: 2, staleHand: false });
      } finally {
        observer.disconnect();
        view.unmount();
      }
    },
  );

  test("does not expose definition metadata for hidden cards", async () => {
    const view = renderCyberpunkSimulatorScenario({ scenarioId: "gameStart" });
    try {
      const pom = createTestingLibraryCyberpunkSimulatorPom(view.container);

      await pom.waitForReady();

      const hiddenCards = Array.from(
        view.container.querySelectorAll(
          '[data-testid="card"][data-face="hidden"], [data-testid="hand-card"][data-face-down="true"]',
        ),
      );
      expect(hiddenCards.length).toBeGreaterThan(0);

      for (const card of hiddenCards) {
        if (card.getAttribute("data-entity-id")) {
          expect(card.getAttribute("data-instance-id")).toBeTruthy();
        }
        expect(card.getAttribute("data-definition-id")).toBeNull();
        expect(card.getAttribute("data-card-name")).toBeNull();
      }
    } finally {
      view.unmount();
    }
  });

  test("renders shared animation anchors on real board gig dice", async () => {
    const view = renderCyberpunkSimulatorScenario({ scenarioId: "stealGigTest" });
    try {
      const pom = createTestingLibraryCyberpunkSimulatorPom(view.container);

      await pom.waitForReady();

      expect(
        view.container.querySelector(
          '[data-zone-id="p-gigArea"] [data-testid="card"][data-card-kind="die"][data-entity-id]',
        ),
      ).not.toBeNull();
      expect(
        view.container.querySelector(
          '[data-zone-id="opp-gigArea"] [data-testid="card"][data-card-kind="die"][data-entity-id]',
        ),
      ).not.toBeNull();
      expect(
        view.container.querySelector(
          '[data-zone-id="p-fixer"] [data-testid="card"][data-card-kind="die"][data-entity-id]',
        ),
      ).not.toBeNull();
      expect(
        view.container.querySelector(
          '[data-zone-id="opp-fixer"] [data-testid="card"][data-card-kind="die"][data-entity-id]',
        ),
      ).not.toBeNull();
    } finally {
      view.unmount();
    }
  });

  test("drives mulligan decisions through the same POM without Playwright", async () => {
    const view = renderCyberpunkSimulatorScenario({ scenarioId: "gameStart" });
    try {
      const pom = createTestingLibraryCyberpunkSimulatorPom(view.container);

      await pom.waitForReady();
      const first = await pom.getActivePlayerId();
      const second = await pom.getOpponentOf(first);

      expect(await pom.getPhase()).toBe("setup");
      await pom.expectHandSize(first, 6);
      await pom.expectHandSize(second, 6);

      await pom.clearDispatchLog();
      await pom.mulligan(first);
      await pom.expectLastDispatch({ type: "mulligan", as: first });

      await pom.mulligan(second);
      await pom.expectLastDispatch({ type: "mulligan", as: second });

      expect(await pom.getPhase()).toBe("start");
      await pom.expectHandSize(first, 7);
    } finally {
      view.unmount();
    }
  });
});
