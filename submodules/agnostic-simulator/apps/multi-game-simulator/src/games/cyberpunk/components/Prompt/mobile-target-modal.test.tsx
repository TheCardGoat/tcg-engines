// @vitest-environment jsdom

import { fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, test } from "vite-plus/test";
import {
  embracingPowerRetailStarterDeckMinotaur,
  welcomeToNightCityRetailLaLloronaGhostOfThePast,
  welcomeToNightCityRetailSketchyRipper,
} from "@tcg/cyberpunk-cards";
import { CYBERPUNK_P1, CYBERPUNK_P2 } from "../../testing/cyberpunk-simulator-pom";
import { expectEqual } from "../../testing/fixture-behaviors/cyberpunk-fixture-behavior";
import { ensureJsdomAnimationSupport } from "../../testing/fixture-behaviors/run-cyberpunk-fixture-behavior-jsdom";
import { renderCyberpunkSimulatorScenario } from "../../testing/render-cyberpunk-simulator";
import { WindowCyberpunkHarnessClient } from "../../testing/window-cyberpunk-harness-client";
import { resetChoiceModalStateForTests } from "./choiceModalState";

describe("mobile target prompt", () => {
  afterEach(() => {
    resetChoiceModalStateForTests();
  });

  test("keeps Mox Inciters as a spatial target prompt", async () => {
    ensureJsdomAnimationSupport();
    installResizeObserverStub();

    const view = renderCyberpunkSimulatorScenario({
      scenarioId: "legendQaPromosAndV",
      layout: "mobile",
    });
    try {
      const harness = new WindowCyberpunkHarnessClient();
      await harness.waitForReady();
      await waitFor(() =>
        requiredElement<HTMLElement>(view.container, '[data-testid="mobile-cyberpunk-board"]'),
      );

      await playMobileHandCard(view.container, "Mox Inciters");
      await expectSpatialTargetPrompt(view.container, "Mox Inciters");

      fireEvent.click(
        requiredElement<HTMLButtonElement>(
          view.container,
          '[data-testid="prompt-target-modal-open"]',
        ),
      );
      const sheet = await waitForTargetSheet("Choose target");
      fireEvent.click(
        requiredElement<HTMLButtonElement>(sheet, '[data-testid="choice-modal-minimize"]'),
      );
      await waitFor(() => {
        expectEqual(
          "Minimized target drawer is hidden",
          getComputedStyle(sheet.parentElement!).display,
          "none",
        );
        requiredElement<HTMLButtonElement>(view.container, '[data-testid="choice-modal-restore"]');
      });
      fireEvent.click(
        requiredElement<HTMLButtonElement>(view.container, '[data-testid="choice-modal-restore"]'),
      );
      await waitFor(() =>
        expectEqual(
          "Restored target drawer is visible",
          getComputedStyle(sheet.parentElement!).display !== "none",
          true,
        ),
      );
    } finally {
      view.unmount();
    }
  });

  test("keeps Floor It as a spatial target prompt", async () => {
    ensureJsdomAnimationSupport();
    installResizeObserverStub();

    const view = renderCyberpunkSimulatorScenario({
      scenarioId: "legendQaPromosAndV",
      layout: "mobile",
    });
    try {
      const harness = new WindowCyberpunkHarnessClient();
      await harness.waitForReady();
      await waitFor(() =>
        requiredElement<HTMLElement>(view.container, '[data-testid="mobile-cyberpunk-board"]'),
      );

      await playMobileHandCard(view.container, "Floor It");
      await expectSpatialTargetPrompt(view.container, "Floor It");
    } finally {
      view.unmount();
    }
  });

  test("opens drawer for non-visible deck search choices", async () => {
    ensureJsdomAnimationSupport();
    installResizeObserverStub();

    const view = renderCyberpunkSimulatorScenario({
      scenarioId: "unitSketchyRipperRetail",
      layout: "mobile",
    });
    try {
      const harness = new WindowCyberpunkHarnessClient();
      await harness.waitForReady();
      await waitFor(() =>
        requiredElement<HTMLElement>(view.container, '[data-testid="mobile-cyberpunk-board"]'),
      );

      const sketchyRipperId = await harness.evalEngine((engine, definitionId) => {
        const view = engine.getFilteredView(CYBERPUNK_P1);
        const field = view.players[CYBERPUNK_P1]?.zones.field;
        if (!Array.isArray(field)) {
          return null;
        }
        return field.find((card) => card.definitionId === definitionId)?.instanceId ?? null;
      }, welcomeToNightCityRetailSketchyRipper.id);
      if (!sketchyRipperId) {
        throw new Error("Missing Sketchy Ripper in the mobile fixture.");
      }
      await harness.dispatchEngine(
        (engine, payload) => engine.attackRival(payload.attackerId, { as: payload.as }),
        { attackerId: sketchyRipperId, as: CYBERPUNK_P1 },
      );
      const pendingChoice = await harness.evalEngine(
        (engine, playerId) => engine.getPrompt(playerId).choice?.type ?? null,
        CYBERPUNK_P1,
      );
      expectEqual("Mobile search pending choice", pendingChoice, "scry");

      const sheet = await waitForTargetSheet("Deck search");
      expectEqual("Mobile search drawer surface", sheet.getAttribute("data-surface"), "mobile");
      expectEqual("Mobile search drawer placement", sheet.getAttribute("data-placement"), "bottom");
      requiredElement<HTMLButtonElement>(sheet, '[data-testid="choice-modal-toggle-placement"]');
      expectEqual(
        "Mobile search drawer exposes deck cards",
        document.body.querySelectorAll('[data-testid="search-deck-card"]').length > 0,
        true,
      );
    } finally {
      view.unmount();
    }
  });

  test("opens Lizzy Wizzy Program choices from hand and trash as a drawer", async () => {
    ensureJsdomAnimationSupport();
    installResizeObserverStub();

    const view = renderCyberpunkSimulatorScenario({
      scenarioId: "unitLizzyWizzyDelicateWeaponRetail",
      layout: "mobile",
    });
    try {
      const harness = new WindowCyberpunkHarnessClient();
      await harness.waitForReady();
      const board = await waitFor(() =>
        requiredElement<HTMLElement>(view.container, '[data-testid="mobile-cyberpunk-board"]'),
      );
      expectEqual("Lizzy mobile active side", board.dataset.activeSide, "player");
      expectEqual("Lizzy mobile active field balance", board.dataset.fieldBalance, "player");

      await playMobileHandCard(view.container, "Lizzy Wizzy: Delicate Weapon");

      const sheet = await waitForTargetSheet("Choose target");
      expectEqual("Lizzy target drawer surface", sheet.getAttribute("data-surface"), "mobile");
      const header = requiredElement<HTMLElement>(sheet, '[data-testid="choice-modal-header"]');
      const requirement = requiredElement<HTMLElement>(
        header,
        '[data-testid="choice-modal-requirement"]',
      );
      expectEqual(
        "Lizzy header names its source",
        header.textContent?.includes("Lizzy Wizzy"),
        true,
      );
      expectEqual(
        "Lizzy optional icon explains the choice",
        requirement.getAttribute("aria-label"),
        "Optional effect — you may choose no target.",
      );
      expectEqual("Lizzy icon has no native tooltip", requirement.hasAttribute("title"), false);
      expectEqual(
        "Lizzy instruction omits repeated status",
        sheet.textContent?.includes("Optional ·"),
        false,
      );
      const printedText = requiredElement<HTMLElement>(
        sheet,
        '[data-testid="target-modal-source-rules"]',
      );
      expectEqual(
        "Lizzy printed text keeps its effect",
        printedText.textContent?.includes("You may play a Program"),
        true,
      );
      expectEqual(
        "Lizzy printed text replaces raw markers",
        printedText.textContent?.includes("{Play}"),
        false,
      );
      expectEqual(
        "Lizzy printed text renders Play icon",
        printedText.querySelector('img[alt="PLAY"]')?.getAttribute("src")?.endsWith("/play.svg"),
        true,
      );
      expectEqual(
        "Lizzy printed text renders Blocker icon",
        printedText
          .querySelector('img[alt="BLOCKER"]')
          ?.getAttribute("src")
          ?.endsWith("/blocker.svg"),
        true,
      );
      expectEqual(
        "Lizzy target drawer includes hand group",
        Array.from(
          document.body.querySelectorAll('[data-testid="target-modal-zone-heading"]'),
        ).some((heading) => heading.textContent?.trim() === "Hand"),
        true,
      );
      expectEqual(
        "Lizzy target drawer includes trash group",
        Array.from(
          document.body.querySelectorAll('[data-testid="target-modal-zone-heading"]'),
        ).some((heading) => heading.textContent?.trim() === "Trash"),
        true,
      );
      expectEqual(
        "Lizzy target drawer exposes Program choices",
        document.body.querySelectorAll('[data-testid="target-modal-card"]').length,
        2,
      );

      const firstChoice = requiredElement<HTMLButtonElement>(
        sheet,
        '[data-testid="target-modal-card"]',
      );
      const selectedCardId = firstChoice.dataset.cardId;
      if (!selectedCardId) {
        throw new Error("Missing card id on the first Lizzy target choice.");
      }
      const inspectButton = requiredElement<HTMLButtonElement>(
        firstChoice.parentElement ?? sheet,
        '[data-testid="choice-card-inspect"]',
      );
      fireEvent.click(inspectButton);
      requiredElement<HTMLElement>(document.body, '[data-testid="card-inspect-modal"]');
      expectEqual(
        "Inspecting a choice does not submit it",
        Boolean(
          document.body.querySelector(
            `[data-testid="target-modal-card"][data-card-id="${selectedCardId}"]`,
          ),
        ),
        true,
      );

      fireEvent.click(
        requiredElement<HTMLButtonElement>(document.body, '[aria-label="Close inspect"]'),
      );
      fireEvent.click(requiredElement<HTMLImageElement>(firstChoice, "img"));
      await waitFor(() => {
        expectEqual(
          "Tapping the card image submits the choice",
          document.body.querySelector(
            `[data-testid="target-modal-card"][data-card-id="${selectedCardId}"]`,
          ),
          null,
        );
        expectEqual(
          "Selecting the card does not open inspect",
          document.body.querySelector('[data-testid="card-inspect-modal"]'),
          null,
        );
      });
    } finally {
      view.unmount();
    }
  });

  test("names the resolving card above The Heist Gear choice", async () => {
    ensureJsdomAnimationSupport();
    installResizeObserverStub();

    const view = renderCyberpunkSimulatorScenario({
      scenarioId: "progTheHeistFreePlay",
      layout: "mobile",
    });
    try {
      const harness = new WindowCyberpunkHarnessClient();
      await harness.waitForReady();
      await waitFor(() =>
        requiredElement<HTMLElement>(view.container, '[data-testid="mobile-cyberpunk-board"]'),
      );

      await playMobileHandCard(view.container, "The Heist");
      const sheet = await waitForTargetSheet("Choose target");
      expectEqual(
        "The Heist choice identifies its source card",
        sheet.textContent?.includes("The Heist"),
        true,
      );
      expectEqual(
        "The Heist choice explains the required selection",
        sheet.textContent?.includes("Pick the Gear to play from trash."),
        true,
      );
    } finally {
      view.unmount();
    }
  });

  test("renders die target prompts as Gig choices instead of raw JSON", async () => {
    ensureJsdomAnimationSupport();
    installResizeObserverStub();

    const view = renderCyberpunkSimulatorScenario({
      scenarioId: "unitLaLloronaGhostOfThePastRetail",
      layout: "mobile",
    });
    try {
      const harness = new WindowCyberpunkHarnessClient();
      await harness.waitForReady();
      await waitFor(() =>
        requiredElement<HTMLElement>(view.container, '[data-testid="mobile-cyberpunk-board"]'),
      );

      const ids = await harness.evalEngine(
        (engine, definitions) => {
          const state = engine.getState();
          const findFieldCard = (playerId: string, definitionId: string) =>
            state.G.players[playerId]?.zones.field.find((cardId) => {
              const card = state.G.cardIndex[cardId];
              return card?.definitionId === definitionId;
            }) ?? null;
          return {
            blockerId: findFieldCard(definitions.playerId, definitions.blockerDefinitionId),
            attackerId: findFieldCard(definitions.rivalId, definitions.attackerDefinitionId),
          };
        },
        {
          playerId: CYBERPUNK_P1,
          rivalId: CYBERPUNK_P2,
          blockerDefinitionId: welcomeToNightCityRetailLaLloronaGhostOfThePast.id,
          attackerDefinitionId: embracingPowerRetailStarterDeckMinotaur.id,
        },
      );
      if (!ids.blockerId || !ids.attackerId) {
        throw new Error("Missing La Llorona blocker fixture cards.");
      }

      await harness.dispatchEngine(
        (engine, payload) => {
          engine.completeTurn({ as: payload.playerId });
          const choice = engine.getState().G.turnMetadata.pendingChoice;
          if (choice?.type === "gainGig") {
            const dieId = choice.payload.allowedDieIds[0];
            if (!dieId) throw new Error("Expected a rival Gig choice.");
            engine.gainGig(dieId, { as: payload.rivalId });
          }
        },
        { playerId: CYBERPUNK_P1, rivalId: CYBERPUNK_P2 },
      );
      const gigIds = await harness.evalEngine((engine) =>
        Object.values(engine.getState().G.players).flatMap((player) => player.gigArea),
      );
      // Let the gained Gig reach the rendered board before starting another action.
      await waitFor(() => {
        for (const dieId of gigIds) {
          requiredElement(view.container, `[data-die-id="${dieId}"]`);
        }
      });
      await harness.dispatchEngine(
        (engine, payload) => {
          engine.attackRival(payload.attackerId, { as: payload.rivalId });
          engine.useBlocker(payload.blockerId, { as: payload.playerId });
        },
        {
          attackerId: ids.attackerId,
          blockerId: ids.blockerId,
          playerId: CYBERPUNK_P1,
          rivalId: CYBERPUNK_P2,
        },
      );

      await expectSpatialTargetPrompt(view.container, "La Llorona");
      const banner = requiredElement<HTMLElement>(view.container, '[data-testid="prompt-banner"]');
      expectEqual(
        "La Llorona inline target controls hide raw JSON",
        banner.textContent?.includes('"requestId"'),
        false,
      );
      expectEqual(
        "La Llorona prompt exposes visible Gigs inline",
        banner.querySelectorAll('[data-testid="prompt-gig-target-option"]').length,
        gigIds.length,
      );
    } finally {
      view.unmount();
    }
  });

  test("resolves Gig target and value entirely from the mobile prompt banner", async () => {
    ensureJsdomAnimationSupport();
    installResizeObserverStub();

    const view = renderCyberpunkSimulatorScenario({
      scenarioId: "progAfterpartyAtLizzies",
      layout: "mobile",
    });
    try {
      const harness = new WindowCyberpunkHarnessClient();
      await harness.waitForReady();
      await waitFor(() =>
        requiredElement<HTMLElement>(view.container, '[data-testid="mobile-cyberpunk-board"]'),
      );
      const rivalD6Id = await harness.evalEngine((engine, playerId) => {
        const state = engine.getState();
        const rivalGigArea = state.G.players[playerId]?.gigArea ?? [];
        return rivalGigArea.find((dieId) => state.G.gigDice[dieId]?.dieType === "d6") ?? null;
      }, CYBERPUNK_P2);
      if (!rivalD6Id) {
        throw new Error("Missing rival d6 in Afterparty mobile fixture.");
      }

      await playMobileHandCard(view.container, "Afterparty at Lizzie's");
      await expectSpatialTargetPrompt(view.container, "Afterparty at Lizzie's");
      const targetBanner = requiredElement<HTMLElement>(
        view.container,
        '[data-testid="prompt-banner"]',
      );
      expectEqual(
        "Afterparty mobile prompt uses compact card treatment",
        targetBanner.getAttribute("data-card-prompt"),
        "true",
      );
      expectEqual(
        "Afterparty card rules start collapsed",
        targetBanner.querySelector('[data-testid="prompt-banner-effect"]'),
        null,
      );
      const cardTextToggle = requiredElement<HTMLButtonElement>(
        targetBanner,
        '[data-testid="prompt-card-text-toggle"]',
      );
      expectEqual(
        "Afterparty card text toggle starts collapsed",
        cardTextToggle.ariaExpanded,
        "false",
      );
      fireEvent.click(cardTextToggle);
      requiredElement<HTMLElement>(targetBanner, '[data-testid="prompt-banner-effect"]');
      expectEqual("Afterparty card text toggle expands", cardTextToggle.ariaExpanded, "true");
      fireEvent.click(cardTextToggle);
      expectEqual(
        "Afterparty card rules collapse again",
        targetBanner.querySelector('[data-testid="prompt-banner-effect"]'),
        null,
      );
      expectEqual(
        "Afterparty prompt exposes Gig choices inline",
        Array.from(
          targetBanner.querySelectorAll<HTMLButtonElement>(
            '[data-testid="prompt-gig-target-option"]',
          ),
          (option) => option.textContent,
        ).join("|"),
        "Your D6: 4|Your D4: 2|Rival D6: 4|Rival D12: 10",
      );
      fireEvent.click(
        requiredElement<HTMLButtonElement>(
          targetBanner,
          `[data-testid="prompt-gig-target-option"][data-die-id="${rivalD6Id}"]`,
        ),
      );

      const stagedState = await harness.evalEngine((engine, dieId) => {
        const pending = engine.getState().G.turnMetadata.pendingChoice;
        return {
          pendingType: pending?.type,
          pendingPayloadType: pending?.type === "chooseTarget" ? pending.payload.type : undefined,
          faceValue: engine.getState().G.gigDice[dieId]?.faceValue,
        };
      }, rivalD6Id);
      expectEqual("staged Gig keeps the pending choice", stagedState.pendingType, "chooseTarget");
      expectEqual(
        "staged Gig keeps the target/value choice atomic",
        stagedState.pendingPayloadType,
        "effectTarget",
      );
      expectEqual("staged Gig does not change its value", stagedState.faceValue, 4);

      const valueBanner = await waitFor(() => {
        const banner = requiredElement<HTMLElement>(
          view.container,
          '[data-testid="prompt-banner"]',
        );
        requiredElement<HTMLButtonElement>(
          banner,
          '[data-testid="prompt-adjust-gig-option"][data-value="5"]',
        );
        return banner;
      });
      expectEqual(
        "Afterparty direct prompt path keeps the target sheet closed",
        document.body.querySelector('[data-testid="choice-modal-sheet"]'),
        null,
      );
      fireEvent.click(
        requiredElement<HTMLButtonElement>(
          valueBanner,
          '[data-testid="prompt-adjust-gig-option"][data-value="5"]',
        ),
      );
      await waitFor(async () => {
        const faceValue = await harness.evalEngine(
          (engine, dieId) => engine.getState().G.gigDice[dieId]?.faceValue,
          rivalD6Id,
        );
        expectEqual("Afterparty prompt-only path adjusts the selected Gig", faceValue, 5);
      });
    } finally {
      view.unmount();
    }
  });

  test("keeps native Gig targets inline without a target dialog", async () => {
    ensureJsdomAnimationSupport();
    installResizeObserverStub();

    const view = renderCyberpunkSimulatorScenario({
      scenarioId: "progAfterpartyAtLizzies",
      layout: "mobile",
    });
    try {
      const harness = new WindowCyberpunkHarnessClient();
      await harness.waitForReady();
      await waitFor(() =>
        requiredElement<HTMLElement>(view.container, '[data-testid="mobile-cyberpunk-board"]'),
      );
      const rivalD6Id = await harness.evalEngine((engine, playerId) => {
        const state = engine.getState();
        const rivalGigArea = state.G.players[playerId]?.gigArea ?? [];
        return rivalGigArea.find((dieId) => state.G.gigDice[dieId]?.dieType === "d6") ?? null;
      }, CYBERPUNK_P2);
      if (!rivalD6Id) {
        throw new Error("Missing rival d6 in Afterparty mobile fixture.");
      }

      await playMobileHandCard(view.container, "Afterparty at Lizzie's");
      await expectSpatialTargetPrompt(view.container, "Afterparty at Lizzie's");
      const banner = requiredElement<HTMLElement>(view.container, '[data-testid="prompt-banner"]');
      expectEqual(
        "Afterparty inline target controls hide raw JSON",
        banner.textContent?.includes('"requestId"'),
        false,
      );
      expectEqual(
        "Afterparty prompt exposes Gigs inline",
        banner.querySelectorAll('[data-testid="prompt-gig-target-option"]').length > 0,
        true,
      );
      expectEqual(
        "Afterparty target dialog remains absent",
        document.body.querySelector('[data-testid="choice-modal-sheet"]'),
        null,
      );
      expectEqual("Afterparty fixture exposes the rival d6", Boolean(rivalD6Id), true);
    } finally {
      view.unmount();
    }
  });
});

function installResizeObserverStub() {
  globalThis.ResizeObserver ??= class ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
}

async function playMobileHandCard(container: HTMLElement, cardName: string) {
  const handCard = await waitFor(() =>
    requiredElement<HTMLElement>(
      container,
      `[data-testid="hand-card"][data-card-name="${cardName}"]`,
    ),
  );
  fireEvent.click(requiredElement<HTMLElement>(handCard, '[data-testid="card"]'));
  const menu = await waitFor(() =>
    requiredElement<HTMLElement>(document.body, "[data-card-context-menu]"),
  );
  expectEqual(
    `${cardName} mobile hand command tray removed`,
    container.querySelector('[data-testid="hand-command-tray"]'),
    null,
  );
  fireEvent.click(requiredElement<HTMLButtonElement>(menu, '[data-action-id^="playCard:"]'));
}

async function expectSpatialTargetPrompt(container: HTMLElement, sourceName: string) {
  await waitFor(() => {
    const banner = requiredElement<HTMLElement>(container, '[data-testid="prompt-banner"]');
    expectEqual(`${sourceName} prompt state`, banner.getAttribute("data-state"), "select-target");
    expectEqual(`${sourceName} prompt copy`, banner.textContent?.includes(sourceName), true);
    requiredElement<HTMLButtonElement>(
      container,
      '[data-testid="prompt-banner-toggle-board-placement"]',
    );
    expectEqual(
      `${sourceName} drawer sheet absent`,
      document.body.querySelector('[data-testid="choice-modal-sheet"]'),
      null,
    );
    expectEqual(
      `${sourceName} target modal button present`,
      Boolean(container.querySelector('[data-testid="prompt-target-modal-open"]')),
      true,
    );
  });
}

async function waitForTargetSheet(accessibleName: string) {
  const sheet = await waitFor(() =>
    requiredElement<HTMLElement>(document.body, '[data-testid="choice-modal-sheet"]'),
  );
  expectEqual(
    `${accessibleName} target sheet is open`,
    sheet.closest('[role="dialog"]')?.getAttribute("aria-label"),
    accessibleName,
  );
  return sheet;
}

function requiredElement<T extends Element>(container: ParentNode, selector: string): T {
  const element = container.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }
  return element;
}
